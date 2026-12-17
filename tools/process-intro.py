"""Prepare reviewed comic PNGs for runtime without cropping or baked dialogue."""
import argparse
import hashlib
import json
import shutil
from pathlib import Path

from PIL import Image, __version__ as pillow_version


INTRO_SOURCES = (
    ("01-silence", "v3"),
    ("02-not-trending", "v3"),
    ("03-last-straw", "v3"),
    ("04-the-plan", "v3"),
    ("05-their-home-turf", "v4"),
    ("06-first-stage", "v3"),
)
ENCORE_SOURCES = (
    ("disco-live", "v2"), ("disco-to-synth", "v2"),
    ("synth-live", "v2"), ("synth-to-edm", "v2"),
    ("edm-live", "v2"), ("edm-to-greek", "v3"),
    ("greek-live", "v2"), ("final-encore", "v3"),
)


def prepare_panel(image: Image.Image) -> Image.Image:
    if image.width < 960 or abs(image.width / image.height - 16 / 9) > 0.02:
        raise ValueError(f"Expected a landscape comic panel, got {image.size}.")
    if image.mode == "RGBA" and image.getchannel("A").getextrema() != (255, 255):
        raise ValueError("Comic art must be opaque.")
    height = round(image.height * 1024 / image.width)
    return image.convert("RGB").resize((1024, height), Image.Resampling.LANCZOS)


def process_intro(source_dir: Path, project: Path, encores: bool = False) -> None:
    family = "encore" if encores else "intro"
    folder = "encores" if encores else "intro"
    selected_sources = ENCORE_SOURCES if encores else INTRO_SOURCES
    manifest_path = project / "generated-assets.json"
    manifest = json.loads(manifest_path.read_text(encoding="utf-8"))
    assets = [asset for asset in manifest["assets"] if asset.get("family") != family]
    target = project / "public" / "assets" / "generated" / folder
    originals = project / "public" / "assets" / "generated" / "sources" / folder
    target.mkdir(parents=True, exist_ok=True)
    originals.mkdir(parents=True, exist_ok=True)
    for identifier, version in selected_sources:
        for retained_version in dict.fromkeys(("v1", version)):
            retained = source_dir / f"{family}-{identifier}-{retained_version}.png"
            if retained.resolve() != (originals / retained.name).resolve():
                shutil.copy2(retained, originals / retained.name)
                shutil.copy2(retained.with_suffix(".provenance.json"), originals / retained.with_suffix(".provenance.json").name)
        source_name = f"{family}-{identifier}-{version}.png"
        source = source_dir / source_name
        receipt = source.with_suffix(".provenance.json")
        provider = json.loads(receipt.read_text(encoding="utf-8"))
        if not provider.get("requestId"):
            raise ValueError(f"Missing provider request provenance: {receipt}")
        design = {}
        design_path = project / "public" / "assets" / "generated" / "john-design.json"
        if design_path.exists():
            contract = json.loads(design_path.read_text(encoding="utf-8"))
            if contract["approvedConceptUrl"] not in provider.get("input", {}).get("image_urls", []):
                raise ValueError(f"{source_name}: current comics must reference John's approved design.")
            design = {"characterDesign": {"id": contract["designId"], "conceptSha256": contract["conceptSha256"]}}
        with Image.open(source) as image:
            prepared = prepare_panel(image)
        name = f"{family}-{identifier}-v1.png"
        output = target / name
        prepared.save(output, optimize=True)
        digest = hashlib.sha256(output.read_bytes()).hexdigest()
        provenance = {
            **provider,
            **design,
            "files": [name],
            "sourceFile": f"../sources/{folder}/{source_name}",
            "sourceSha256": hashlib.sha256(source.read_bytes()).hexdigest(),
            "sha256": digest,
            "processing": {
                "tool": "tools/process-intro.py",
                "pillow": pillow_version,
                "steps": ["convert to opaque RGB", "Lanczos resize to width 1024 preserving aspect", "PNG optimize"],
                "crop": None,
                "dialogue": "None baked into processing; editable HTML owns all story dialogue.",
            },
        }
        output.with_suffix(".provenance.json").write_text(json.dumps(provenance, indent=2) + "\n", encoding="utf-8")
        notes = "Four distinct bandmates, connected anatomy, scene continuity and complete uncropped composition reviewed."
        if design:
            notes += " John uses the user-approved fuller torso/waist design; source photograph is unchanged."
        if identifier == "02-not-trending":
            notes += " Accepted exception: generic POP/DANCE environmental posters remain; no story dialogue or real artist branding."
        assets.append({
            "id": f"{family}-{identifier if encores else identifier[3:]}",
            "family": family,
            **design,
            "path": output.relative_to(project).as_posix(),
            "provenance": output.with_suffix(".provenance.json").relative_to(project).as_posix(),
            "background_policy": "full-bleed",
            "source_size": {"width": prepared.width, "height": prepared.height},
            "sha256": digest,
            "integration": {
                "display_size": {"width": 1280, "height": 720},
                "physics_role": "decorative",
                "notes": "Comic-only; contain the entire picture in its viewport. No hitboxes, cropping, baked dialogue or runtime provider calls.",
            },
            "review": {"status": "accepted", "notes": notes},
        })
        print(f"{name}: {prepared.width}x{prepared.height}, {output.stat().st_size} bytes")
    manifest["assets"] = assets
    manifest_path.write_text(json.dumps(manifest, indent=2) + "\n", encoding="utf-8")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--source-dir", type=Path, required=True)
    parser.add_argument("--project", type=Path, default=Path(__file__).resolve().parents[1])
    parser.add_argument("--encores", action="store_true", help="Process the eight venue victory/travel panels instead of the opening.")
    arguments = parser.parse_args()
    process_intro(arguments.source_dir.resolve(), arguments.project.resolve(), arguments.encores)
