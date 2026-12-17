import argparse
import hashlib
import json
import runpy
import statistics
from pathlib import Path

from PIL import Image


ROOT = Path(__file__).resolve().parents[1]
HELPERS = runpy.run_path(str(Path(__file__).with_name("process-sprites.py")))
VERSIONS = {"denim": "v4", "plaid": "v1", "beard": "v2", "bandana": "v2"}
CELL_WIDTH, CELL_HEIGHT = 128, 160
PIVOT = (64, 150)


def process_drink(source: Path, split: int = 512, sip_source: Path | None = None) -> tuple[Image.Image, dict]:
    with Image.open(source) as image:
        if image.size != (1024, 1024):
            raise ValueError(f"{source.name}: expected a1024px square")
        rgba = HELPERS["remove_matte"](image)
    if sip_source is not None:
        with Image.open(sip_source) as image:
            if image.size != (1024, 1024):
                raise ValueError(f"{sip_source.name}: expected a1024px square")
            tiles = [rgba, HELPERS["remove_matte"](image)]
    else:
        tiles = [rgba.crop(box) for box in ((0, 0, split, 1024), (split, 0, 1024, 1024))]
    boxes = []
    feet_centers = []
    for tile in tiles:
        HELPERS["isolate_cell"](tile, campaign=True)
        tile.putalpha(tile.getchannel("A").point(lambda value: value if value >= 12 else 0))
        box = HELPERS["bounds"](tile)
        if box is None or min(box[0], box[1], tile.width - box[2], tile.height - box[3]) < 2:
            raise ValueError(f"{source.name}: missing or cropped pose")
        boxes.append(box)
        figure = tile.crop(box)
        alpha = figure.getchannel("A")
        feet = [x for y in range(max(0, figure.height - 18), figure.height)
                for x in range(figure.width) if alpha.getpixel((x, y)) > 64]
        if not feet:
            raise ValueError(f"{source.name}: missing grounded feet")
        feet_centers.append(statistics.median(feet))
    left = max(feet_centers)
    right = max(box[2] - box[0] - foot for box, foot in zip(boxes, feet_centers))
    pivot_x = round(4 + 120 * left / (left + right))
    scale = min(140 / max(box[3] - box[1] for box in boxes),
                (pivot_x - 4) / left, (CELL_WIDTH - 4 - pivot_x) / right)
    atlas = Image.new("RGBA", (CELL_WIDTH * 2, CELL_HEIGHT))
    frames = []
    for index, (tile, box) in enumerate(zip(tiles, boxes)):
        figure = tile.crop(box)
        foot_x = feet_centers[index]
        figure = figure.resize((round(figure.width * scale), round(figure.height * scale)), Image.Resampling.LANCZOS)
        figure.putalpha(figure.getchannel("A").point(lambda value: value if value >= 12 else 0))
        x = pivot_x - round(foot_x * scale)
        y = PIVOT[1] - figure.height
        if x < 4 or x + figure.width > CELL_WIDTH - 4:
            raise ValueError(f"{source.name}: pose does not fit its foot-anchored cell")
        atlas.alpha_composite(figure, (index * CELL_WIDTH + x, y))
        frames.append({"name": ("bottle-raised", "retsina-sip")[index], "index": index,
                       "contentBox": list(HELPERS["bounds"](atlas.crop((index * CELL_WIDTH, 0, (index + 1) * CELL_WIDTH, CELL_HEIGHT))))})
    height = max(box[3] - box[1] for box in boxes) * scale
    metadata = {"cell": CELL_HEIGHT, "cellWidth": CELL_WIDTH, "columns": 2, "rows": 1,
                "pivot": [pivot_x, PIVOT[1]], "standingHeight": height, "drawScale": 220 / height, "frames": frames}
    return atlas, metadata


def main() -> None:
    parser = argparse.ArgumentParser()
    parser.add_argument("--source", required=True, type=Path)
    args = parser.parse_args()
    output = ROOT / "public" / "assets" / "generated"
    sources = output / "sources"
    sources.mkdir(exist_ok=True)
    manifest_path = ROOT / "generated-assets.json"
    manifest = json.loads(manifest_path.read_text(encoding="utf-8"))
    registry = {}
    attempts = []
    for receipt in sorted(args.source.glob("*-attempt.json")):
        attempts.append(json.loads(receipt.read_text(encoding="utf-8-sig")))
    if not attempts:
        ledger_path = output / "signature-generation.json"
        if not ledger_path.exists():
            raise ValueError("Provide staging receipts or the preserved signature-generation.json ledger")
        attempts = json.loads(ledger_path.read_text(encoding="utf-8"))["attempts"]
    if not attempts or sum(attempt["reservedUsd"] for attempt in attempts) > 1:
        raise ValueError("Missing or over-budget generation ledger")
    for hero, version in VERSIONS.items():
        source = args.source / f"{hero}-drink-{version}.png"
        provenance_file = source.with_suffix(".provenance.json")
        provenance = json.loads(provenance_file.read_text(encoding="utf-8"))
        if not provenance.get("requestId") or provenance.get("provider") != "fal":
            raise ValueError(f"{hero}: missing provider receipt")
        sip_source = args.source / "denim-drink-v5.png" if hero == "denim" else None
        atlas, metadata = process_drink(source, split=548 if hero == "beard" else 512, sip_source=sip_source)
        filename = f"{hero}-drink.png"
        path = output / filename
        atlas.save(path, optimize=True, compress_level=9)
        HELPERS["preserve_source"](source, sources / source.name)
        HELPERS["preserve_source"](provenance_file, sources / provenance_file.name)
        derived = {**provenance, "sourceFile": f"sources/{source.name}",
                   "sourceSha256": hashlib.sha256(source.read_bytes()).hexdigest(),
                   "sha256": hashlib.sha256(path.read_bytes()).hexdigest(), "drinking": metadata}
        if sip_source is not None:
            HELPERS["preserve_source"](sip_source, sources / sip_source.name)
            HELPERS["preserve_source"](sip_source.with_suffix(".provenance.json"), sources / sip_source.with_suffix(".provenance.json").name)
            derived["additionalSources"] = [{"sourceFile": f"sources/{sip_source.name}",
                                             "sourceSha256": hashlib.sha256(sip_source.read_bytes()).hexdigest(),
                                             "provenanceFile": f"sources/{sip_source.with_suffix('.provenance.json').name}"}]
        (output / f"{hero}-drink.provenance.json").write_text(json.dumps(derived, indent=2) + "\n", encoding="utf-8")
        registry[hero] = {"url": f"./public/assets/generated/{filename}", **metadata}
        asset = {"id": f"{hero}-drink", "family": "drink", "path": f"public/assets/generated/{filename}",
                 "background_policy": "transparent", "corner_alpha_policy": "all-zero",
                 "provenance": f"public/assets/generated/{hero}-drink.provenance.json",
                 "source_size": {"width": atlas.width, "height": atlas.height}, "drinking": metadata,
                 "integration": {"display_size": {"width": CELL_WIDTH, "height": CELL_HEIGHT},
                                 "physics_role": "decorative", "anchor": {"x": metadata["pivot"][0], "y": PIVOT[1]},
                                 "notes": "Drink-first signature animation only; simulation owns timing, cost and hit geometry."}}
        manifest["assets"] = [old for old in manifest["assets"] if old["id"] != asset["id"]]
        manifest["assets"].append(asset)
    (ROOT / "src" / "drink-data.js").write_text(
        "// Generated by tools/process-drinks.py; edit source art or the processor instead.\nexport const DRINK_DATA = " +
        json.dumps(registry, indent=2) + ";\n", encoding="utf-8")
    manifest_path.write_text(json.dumps(manifest, indent=2) + "\n", encoding="utf-8")
    ledger = {"budgetUsd": 1, "unitPriceUsd": 0.08, "estimatedTotalUsd": round(len(attempts) * 0.08, 2),
              "selectedVersions": VERSIONS, "additionalSelectedSources": {"denim": ["denim-drink-v5.png"]},
              "attempts": attempts, "decodedCatalogBytes": 4 * 2 * CELL_WIDTH * CELL_HEIGHT * 4}
    (output / "signature-generation.json").write_text(json.dumps(ledger, indent=2) + "\n", encoding="utf-8")
    print(f"Processed four two-frame drinking strips; {ledger['decodedCatalogBytes']} decoded bytes, estimated ${ledger['estimatedTotalUsd']:.2f}.")


if __name__ == "__main__":
    main()
