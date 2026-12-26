"""Import the reviewed Abusive guitarist through the shared guest art pipeline."""
import argparse
import hashlib
import importlib.util
import json
from pathlib import Path

from PIL import Image


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--source", type=Path, required=True)
    parser.add_argument("--concept", type=Path, required=True)
    parser.add_argument("--root", type=Path, required=True)
    args = parser.parse_args()
    spec = importlib.util.spec_from_file_location("abusive_guest_processing", Path(__file__).with_name("process-assists.py"))
    if spec is None or spec.loader is None:
        raise ImportError("Cannot load shared guest art processing.")
    guest_tool = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(guest_tool)
    normalized, _ = guest_tool.processing.process_sheet(args.source)
    atlas, data = guest_tool.compact_guest(normalized)
    names = ["ready", "run-pass-left", "run-pass-right", "run-contact-left",
             "run-contact-right", "greeting", "guitar-windup", "guitar-rise-first",
             "guitar-rise-second", "guitar-strike-contact", "high-guard", "guard-reset",
             "enter-stride", "guitar-recovery", "farewell", "exit-stride"]
    for frame, name in zip(data["frames"], names):
        frame["name"] = name
    output = args.root / "public" / "assets" / "generated"
    path = output / "ally-abusive-sprites.png"
    atlas.save(path, optimize=True, compress_level=9)
    webp = path.with_suffix(".webp")
    atlas.save(webp, format="WEBP", lossless=True, exact=True, method=6)
    if Image.open(webp).convert("RGBA").tobytes() != atlas.tobytes():
        raise ValueError("Lossless Abusive pixel mismatch.")
    source = output / "sources" / "abusive-atlas-source.png"
    source.write_bytes(args.source.read_bytes())
    receipt = json.loads(args.source.with_suffix(".provenance.json").read_text())
    if receipt.get("provider") != "fal" or not receipt.get("requestId"):
        raise ValueError("Missing generated atlas provenance.")
    receipt["input"]["image_urls"] = ["Approved generated Abusive concept; reference URLs retained in private staging."]
    receipt.update({"sourceFile": "sources/" + source.name,
                    "sourceSha256": hashlib.sha256(args.source.read_bytes()).hexdigest(),
                    "sha256": hashlib.sha256(path.read_bytes()).hexdigest(),
                    "embeddedSha256": hashlib.sha256(webp.read_bytes()).hexdigest(),
                    "additionalSources": [], "sprite": data,
                    "transformations": ["Shared magenta matte/grid cleanup, whole-pose baseline normalization and uniform compact_guest scaling; no anatomy stitching."]})
    path.with_suffix(".provenance.json").write_text(json.dumps(receipt, indent=2) + "\n")
    source_receipt = json.loads(args.source.with_suffix(".provenance.json").read_text())
    source_receipt["input"]["image_urls"] = receipt["input"]["image_urls"]
    source.with_suffix(".provenance.json").write_text(json.dumps(source_receipt, indent=2) + "\n")
    path.with_suffix(".json").write_text(json.dumps(data, indent=2) + "\n")
    registry_path = args.root / "src" / "assist-data.js"
    registry = json.loads(registry_path.read_text().split("export const ASSIST_DATA = ", 1)[1].rsplit(";", 1)[0])
    registry = {("ally-abusive" if key == "ally-bastion" else key):
                ({"url": "./public/assets/generated/" + path.name, **data} if key in ("ally-bastion", "ally-abusive") else value)
                for key, value in registry.items()}
    if "ally-abusive" not in registry:
        raise ValueError("Missing second guest slot for Abusive import.")
    registry_path.write_text("// Generated guest registry; see tools/process-assists.py, tools/process-crystal-tears.py and tools/process-abusive.py.\n"
                             "export const ASSIST_DATA = " + json.dumps(registry, indent=2) + ";\n")
    manifest_path = args.root / "generated-assets.json"
    manifest = json.loads(manifest_path.read_text())
    record = {"id": "ally-abusive-sprites", "family": "ally",
              "path": "public/assets/generated/" + path.name,
              "embedded_path": "public/assets/generated/" + webp.name,
              "background_policy": "transparent", "corner_alpha_policy": "all-zero",
              "provenance": "public/assets/generated/" + path.with_suffix(".provenance.json").name,
              "source_size": {"width": 1024, "height": 1024},
              "integration": {"display_size": {"width": 320, "height": 320}, "physics_role": "decorative",
                              "anchor": {"x": 128, "y": 240},
                              "notes": "Owner-approved Abusive guitarist; unchanged second-slot simulation owns shield and30-damage guitar contact."},
              "sprite": data}
    manifest["assets"] = [record if asset["id"] in ("ally-bastion-sprites", "ally-abusive-sprites") else asset
                          for asset in manifest["assets"]]
    manifest_path.write_text(json.dumps(manifest, indent=2) + "\n")
    concept = output / "concepts" / "abusive-concept.png"
    concept.write_bytes(args.concept.read_bytes())
    concept_receipt = json.loads(args.concept.with_suffix(".provenance.json").read_text())
    concept_receipt["input"]["image_urls"] = ["Private approved musician-only photograph/generated concept; URLs retained in private staging."]
    concept_receipt["referencePolicy"] = "User-authorized masked head crop; no photographs or photographic CDN URLs committed."
    concept.with_suffix(".provenance.json").write_text(json.dumps(concept_receipt, indent=2) + "\n")
    print(json.dumps({"pngBytes": path.stat().st_size, "webpBytes": webp.stat().st_size,
                      "decodedBytes": 1024 * 1024 * 4, "poses": len(data["frames"])}))


if __name__ == "__main__":
    main()
