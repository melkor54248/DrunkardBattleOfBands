"""Prepare reviewed guest sheets using the shared sprite matte/baseline pipeline."""
import argparse
import hashlib
import importlib.util
import json
from pathlib import Path

from PIL import Image

spec = importlib.util.spec_from_file_location("guest_sprite_processing", Path(__file__).with_name("process-sprites.py"))
if spec is None or spec.loader is None:
    raise ImportError("Cannot load shared sprite-processing tool.")
processing = importlib.util.module_from_spec(spec)
spec.loader.exec_module(processing)

# Preserve native request names for provenance; runtime identities are fictional.
GUESTS = {
    "riffstorm": ("metallica", "v1"), "bastion": ("maiden", "v1"),
    "revenants": ("priest", "v2"), "redline": ("motorhead", "v1"), "requiem": ("slayer", "v1"),
}
GUEST_FRAMES = (
    "ready", "run-pass-left", "run-pass-right", "run-contact-left",
    "run-contact-right", "arrive", "windup", "jab-contact",
    "combo-contact", "uppercut-contact", "slam-windup", "slam-contact",
    "leap", "spin-contact", "dash-contact", "exit",
)


def compact_guest(atlas: Image.Image) -> tuple[Image.Image, dict]:
    if atlas.size != (1280, 1280):
        raise ValueError(f"Expected a normalized 4x4 atlas, got {atlas.size}.")
    output = atlas.resize((1024, 1024), Image.Resampling.LANCZOS)
    output.putalpha(output.getchannel("A").point(lambda value: 0 if value < 8 else value))
    frames = []
    for index, name in enumerate(GUEST_FRAMES):
        x, y = index % 4 * 256, index // 4 * 256
        box = processing.bounds(output.crop((x, y, x + 256, y + 256)))
        if box is None or min(box[0], box[1], 256 - box[2], 256 - box[3]) < 6:
            raise ValueError(f"{name}: compact guest clips its cell: {box}")
        if abs(box[3] - 240) > 3:
            raise ValueError(f"{name}: inconsistent guest ground baseline.")
        frames.append({"name": name, "index": index, "contentBox": list(box)})
    return output, {"cell": 256, "columns": 4, "rows": 4, "pivot": [128, 240], "frames": frames}


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--source-dir", type=Path, required=True)
    parser.add_argument("--project", type=Path, required=True)
    args = parser.parse_args()
    root = args.project.resolve()
    output_dir = root / "public" / "assets" / "generated"
    source_dir = output_dir / "sources"
    source_dir.mkdir(parents=True, exist_ok=True)
    records = []
    runtime = {}
    for guest, (source_id, version) in GUESTS.items():
        name = f"ally-{guest}"
        source_name = f"ally-{source_id}"
        source = args.source_dir / f"{source_name}-atlas-{version}.png"
        receipt = source.with_suffix(".provenance.json")
        provenance = json.loads(receipt.read_text(encoding="utf-8"))
        if provenance.get("provider") != "fal" or not provenance.get("requestId"):
            raise ValueError(f"{name}: missing generation provenance.")
        normalized, _ = processing.process_sheet(source)
        overrides = {}
        additional = []
        if guest == "riffstorm":
            base = normalized.copy()
            repair = args.source_dir / f"{source_name}-atlas-v2.png"
            repaired, _ = processing.process_sheet(repair)
            for destination, source_index, sheet, filename in (
                (7, 14, base, source.name), (8, 13, base, source.name),
                (10, 10, repaired, repair.name), (11, 11, repaired, repair.name),
                (15, 2, base, source.name),
            ):
                x, y = source_index % 4 * 320, source_index // 4 * 320
                normalized.paste(sheet.crop((x, y, x + 320, y + 320)), (destination % 4 * 320, destination // 4 * 320))
                overrides[str(destination)] = {"sourceFile": filename, "sourceIndex": source_index}
            additional.append({
                "file": repair.name, "sha256": hashlib.sha256(repair.read_bytes()).hexdigest(),
                "provenance": json.loads(repair.with_suffix(".provenance.json").read_text(encoding="utf-8")),
            })
        atlas, data = compact_guest(normalized)
        for retained in args.source_dir.glob(f"{source_name}-atlas-*.png"):
            processing.preserve_source(retained, source_dir / retained.name)
            processing.preserve_source(retained.with_suffix(".provenance.json"), source_dir / retained.with_suffix(".provenance.json").name)
        path = output_dir / f"{name}-sprites.png"
        atlas.save(path, optimize=True, compress_level=9)
        derived = {
            **provenance, "files": [path.name],
            "sourceFile": f"sources/{source.name}",
            "sourceSha256": hashlib.sha256(source.read_bytes()).hexdigest(),
            "sha256": hashlib.sha256(path.read_bytes()).hexdigest(),
            "frameSourceOverrides": overrides, "additionalSources": additional,
            "transformations": [
                "Shared magenta matte/spill removal, grid cleanup, padded-cell extraction and baseline normalization.",
                "Uniformly downsample normalized 320px cells to 256px; clear near-transparent alpha; no new anatomy painted.",
                "Keep all sixteen custom guest poses, ground pivot128,240; renderer scales1.25 independently of simulation.",
            ],
            "sprite": data,
        }
        processing.write_json(path.with_suffix(".provenance.json"), derived)
        processing.write_json(path.with_suffix(".json"), data)
        records.append({
            "id": f"{name}-sprites", "family": "ally", "path": path.relative_to(root).as_posix(),
            "background_policy": "transparent", "corner_alpha_policy": "all-zero",
            "provenance": path.with_suffix(".provenance.json").relative_to(root).as_posix(),
            "source_size": {"width": 1024, "height": 1024},
            "integration": {
                "display_size": {"width": 320, "height": 320}, "physics_role": "decorative",
                "anchor": {"x": 128, "y": 240},
                "notes": "Original fictional guest, not a real band member. Simulation owns target/phase/contact damage; sprite drawn at1.25 scale.",
            },
            "sprite": data,
        })
        runtime[name] = {"url": f"./{path.relative_to(root).as_posix()}", **data}
        print(f"PASS {name}: sixteen RGBA poses, 256px cells, baseline240")
    manifest_path = root / "generated-assets.json"
    manifest = json.loads(manifest_path.read_text(encoding="utf-8"))
    manifest["assets"] = [asset for asset in manifest["assets"] if asset.get("family") != "ally"] + records
    processing.write_json(manifest_path, manifest)
    (root / "src" / "assist-data.js").write_text(
        "// Generated by tools/process-assists.py; edit source art or the processor instead.\n"
        + "export const ASSIST_DATA = " + json.dumps(runtime, indent=2) + ";\n", encoding="utf-8"
    )


if __name__ == "__main__":
    main()
