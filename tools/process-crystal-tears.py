import argparse
import hashlib
import importlib.util
import json
from pathlib import Path

from PIL import Image


def load_tool(name, filename):
    spec = importlib.util.spec_from_file_location(name, Path(__file__).with_name(filename))
    if spec is None or spec.loader is None:
        raise ImportError(f"Cannot load art tool: {filename}")
    module = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(module)
    return module


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--source", type=Path, required=True)
    parser.add_argument("--concept", type=Path, required=True)
    parser.add_argument("--root", type=Path, required=True)
    args = parser.parse_args()
    root = args.root
    sprite_tool = load_tool("crystal_sprite_processing", "process-sprites.py")
    guest_tool = load_tool("crystal_guest_processing", "process-assists.py")
    normalized, _ = sprite_tool.process_sheet(args.source)
    atlas, data = guest_tool.compact_guest(normalized)
    names = ["ready", "run-pass-left", "run-pass-right", "run-contact-left", "run-contact-right",
             "salute", "thunder-windup", "thunder-cast-first", "thunder-cast-cross",
             "cast-reset", "double-thunder-windup", "double-thunder-cast",
             "enter-stride", "recovery", "farewell", "exit-stride"]
    for frame, name in zip(data["frames"], names):
        frame["name"] = name
    data["thunderTips"] = {"7": [[218, 101]], "8": [[196, 111]], "11": [[190, 95], [209, 105]]}
    path = root / "public/assets/generated/ally-crystal-tears-sprites.png"
    atlas.save(path, optimize=True, compress_level=9)
    webp = path.with_suffix(".webp")
    atlas.save(webp, format="WEBP", lossless=True, exact=True, method=6)
    if Image.open(webp).convert("RGBA").tobytes() != atlas.tobytes():
        raise ValueError("Lossless Crystal Tears pixel mismatch")
    source_path = root / "public/assets/generated/sources/crystal-tears-atlas-source.png"
    source_path.parent.mkdir(exist_ok=True)
    source_path.write_bytes(args.source.read_bytes())
    receipt = json.loads(args.source.with_suffix(".provenance.json").read_text())
    receipt.update({"sourceFile": "sources/" + source_path.name,
                    "sourceSha256": hashlib.sha256(args.source.read_bytes()).hexdigest(),
                    "sha256": hashlib.sha256(path.read_bytes()).hexdigest(),
                    "embeddedSha256": hashlib.sha256(webp.read_bytes()).hexdigest(),
                    "additionalSources": [], "sprite": data,
                    "transformations": ["Shared matte/whole-pose baseline normalization and uniform compact guest scaling; no limb stitching."]})
    path.with_suffix(".provenance.json").write_text(json.dumps(receipt, indent=2) + "\n")
    source_path.with_suffix(".provenance.json").write_text(args.source.with_suffix(".provenance.json").read_text())
    path.with_suffix(".json").write_text(json.dumps(data, indent=2) + "\n")
    registry_path = root / "src/assist-data.js"
    registry = json.loads(registry_path.read_text().split("export const ASSIST_DATA = ", 1)[1].rsplit(";", 1)[0])
    registry.pop("ally-riffstorm", None)
    registry.pop("ally-crystal-tears", None)
    registry = {"ally-crystal-tears": {"url": "./public/assets/generated/" + path.name, **data}, **registry}
    registry_path.write_text("// Generated guest registry; see tools/process-assists.py and tools/process-crystal-tears.py.\n"
                             "export const ASSIST_DATA = " + json.dumps(registry, indent=2) + ";\n")
    manifest_path = root / "generated-assets.json"
    manifest = json.loads(manifest_path.read_text())
    manifest["assets"] = [asset for asset in manifest["assets"] if asset["id"] not in
                          ("ally-riffstorm-sprites", "ally-crystal-tears-sprites")]
    manifest["assets"].append({"id": "ally-crystal-tears-sprites", "family": "ally",
                              "path": "public/assets/generated/" + path.name,
                              "embedded_path": "public/assets/generated/" + webp.name,
                              "background_policy": "transparent", "corner_alpha_policy": "all-zero",
                              "provenance": "public/assets/generated/" + path.with_suffix(".provenance.json").name,
                              "source_size": {"width": 1024, "height": 1024},
                              "integration": {"display_size": {"width": 320, "height": 320}, "physics_role": "decorative",
                                              "anchor": {"x": 128, "y": 240},
                                              "notes": "User-approved Crystal Tears drummer; simulation owns ranged thunder contacts."},
                              "sprite": data})
    manifest_path.write_text(json.dumps(manifest, indent=2) + "\n")
    concept = root / "public/assets/generated/concepts/crystal-tears-concept.png"
    concept.write_bytes(args.concept.read_bytes())
    concept_receipt = json.loads(args.concept.with_suffix(".provenance.json").read_text())
    concept_receipt["input"]["image_urls"] = ["Private approved photographic/generated references; URLs retained in private staging."]
    concept_receipt["referencePolicy"] = "User-authorized drummer-only crops; no photographs or photo CDN URLs committed."
    concept.with_suffix(".provenance.json").write_text(json.dumps(concept_receipt, indent=2) + "\n")
    print(json.dumps({"pngBytes": path.stat().st_size, "webpBytes": webp.stat().st_size,
                      "decodedBytes": 1024 * 1024 * 4, "poses": len(data["frames"])}))


if __name__ == "__main__":
    main()
