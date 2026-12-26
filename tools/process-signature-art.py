import argparse
import hashlib
import json
import statistics
from pathlib import Path

from PIL import Image, ImageDraw


def digest(data):
    return hashlib.sha256(data).hexdigest()


def remove_matte(image):
    cleaned = []
    for r, g, b, alpha in image.get_flattened_data():
        spill = min(r, b) - g
        cleaned.append((0, 0, 0, 0) if spill > 32 and r > g * 1.4 and b > g * 1.4 else (r, g, b, alpha))
    image.putdata(cleaned)
    return image


def process(source, rows, overrides=None):
    image = Image.open(source).convert("RGBA")
    width, height = image.size
    if width % 2 or abs((width / 2) / (height / rows) - 1) > 0.02:
        raise ValueError(f"Invalid signature grid: {source.name}/{image.size}")
    cell_width = width // 2
    image = remove_matte(image)
    tiles = []
    boxes = []
    centers = []
    for index in range(rows * 2):
        x = index % 2 * cell_width
        y = round(index // 2 * height / rows)
        bottom = round((index // 2 + 1) * height / rows)
        tile = image.crop((x, y, x + cell_width, bottom))
        cell_height = tile.height
        border = max(4, round(cell_width / 64))
        draw = ImageDraw.Draw(tile)
        draw.rectangle((0, 0, cell_width - 1, border - 1), fill=(0, 0, 0, 0))
        draw.rectangle((0, cell_height - border, cell_width - 1, cell_height - 1), fill=(0, 0, 0, 0))
        draw.rectangle((0, 0, border - 1, cell_height - 1), fill=(0, 0, 0, 0))
        draw.rectangle((cell_width - border, 0, cell_width - 1, cell_height - 1), fill=(0, 0, 0, 0))
        alpha = tile.getchannel("A").point(lambda value: 255 if value > 32 else 0)
        box = alpha.getbbox()
        if not box:
            raise ValueError(f"Missing pose: {source.name}/{index}")
        feet = alpha.crop((0, box[3] - 16, cell_width, box[3])).getbbox()
        centers.append((feet[0] + feet[2]) / 2)
        boxes.append(box)
        tiles.append(tile)
    standing_reference = 1 if rows == 3 else len(boxes) - 1
    standing = boxes[standing_reference][3] - boxes[standing_reference][1]
    center = statistics.median(centers)
    for key, filename in (overrides or {}).items():
        index = int(key)
        replacement = remove_matte(Image.open(filename).convert("RGBA"))
        box = replacement.getchannel("A").point(lambda value: 255 if value > 32 else 0).getbbox()
        if not box:
            raise ValueError(f"Empty whole-pose override: {filename}")
        feet = replacement.getchannel("A").crop((0, box[3] - 16, replacement.width, box[3])).getbbox()
        replacement_center = (feet[0] + feet[2]) / 2
        ratio = standing / (box[3] - box[1])
        tile = Image.new("RGBA", tiles[index].size)
        replacement = replacement.resize((round(replacement.width * ratio), round(replacement.height * ratio)), Image.Resampling.LANCZOS)
        tile.alpha_composite(replacement, (round(center - replacement_center * ratio), round(boxes[index][3] - box[3] * ratio)))
        replacement_box = tile.getchannel("A").point(lambda value: 255 if value > 32 else 0).getbbox()
        if not replacement_box or replacement_box[0] < 2 or replacement_box[2] > tile.width - 2:
            raise ValueError(f"Whole-pose override clips: {filename}")
        tiles[index] = tile
        boxes[index] = replacement_box
    extent = max(max(center - box[0], box[2] - center) for box in boxes)
    scale = min(196 / standing, 208 / max(box[3] - box[1] for box in boxes), 152 / extent)
    atlas = Image.new("RGBA", (640, rows * 224))
    frames = []
    for index, (tile, box) in enumerate(zip(tiles, boxes)):
        scaled = tile.resize((round(tile.width * scale), round(tile.height * scale)), Image.Resampling.LANCZOS)
        pose = Image.new("RGBA", (320, 224))
        pose.alpha_composite(scaled, (round(160 - center * scale), round(212 - box[3] * scale)))
        edge = ImageDraw.Draw(pose)
        for rectangle in [(0, 0, 319, 1), (0, 222, 319, 223), (0, 0, 1, 223), (318, 0, 319, 223)]:
            edge.rectangle(rectangle, fill=(0, 0, 0, 0))
        output_box = pose.getchannel("A").point(lambda value: 255 if value > 32 else 0).getbbox()
        if not output_box or output_box[0] < 2 or output_box[1] < 2 or output_box[2] > 318 or output_box[3] > 214:
            raise ValueError(f"Clipped registered pose: {source.name}/{index}/{output_box}")
        atlas.alpha_composite(pose, (index % 2 * 320, index // 2 * 224))
        frames.append({"name": f"signature-{index}", "index": index, "contentBox": list(output_box),
                       "sourceBox": list(box), "sourceBaseline": box[3]})
    return atlas, {"sourceSize": [width, height], "uniformScale": scale, "sourceCenter": center,
                   "standingReference": standing_reference,
                   "standingHeight": standing * scale, "frames": frames}


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--plan", required=True)
    parser.add_argument("--root", required=True)
    args = parser.parse_args()
    root = Path(args.root)
    config = json.loads(Path(args.plan).read_text(encoding="utf8"))
    destination = root / "public/assets/generated/signatures"
    destination.mkdir(parents=True, exist_ok=True)
    registry = {}
    manifest_path = root / "generated-assets.json"
    manifest = json.loads(manifest_path.read_text(encoding="utf8"))
    manifest["assets"] = [asset for asset in manifest["assets"] if not asset["id"].startswith("signature-")]
    for hero, settings in config["heroes"].items():
        source = Path(settings["source"])
        atlas, data = process(source, settings["rows"], settings.get("overrides"))
        png = destination / f"{hero}.png"
        webp = destination / f"{hero}.webp"
        atlas.save(png, optimize=True)
        atlas.save(webp, format="WEBP", lossless=True, exact=True, method=6)
        if Image.open(webp).convert("RGBA").tobytes() != atlas.tobytes():
            raise ValueError(f"Lossless decode mismatch: {hero}")
        source_target = destination / f"{hero}-source.png"
        source_target.write_bytes(source.read_bytes())
        provenance = json.loads(source.with_suffix(".provenance.json").read_text(encoding="utf8"))
        source_target.with_suffix(".provenance.json").write_text(json.dumps(provenance, indent=2) + "\n", encoding="utf8")
        provenance.update({"sourceFile": source_target.name, "sourceSha256": digest(source.read_bytes()),
                           "sha256": digest(png.read_bytes()), "embeddedSha256": digest(webp.read_bytes()),
                           "pixelSha256": digest(atlas.tobytes()), "processing": data,
                           "notes": "Chroma/grid cleanup and whole-pose uniform registration only. No limb or torso splices. Exact lossless WebP offline variant."})
        provenance["additionalSources"] = []
        for index, filename in settings.get("overrides", {}).items():
            extra = Path(filename)
            target = destination / f"{hero}-pose-{index}-source.png"
            target.write_bytes(extra.read_bytes())
            extra_receipt = json.loads(extra.with_suffix(".provenance.json").read_text(encoding="utf8"))
            target.with_suffix(".provenance.json").write_text(json.dumps(extra_receipt, indent=2) + "\n", encoding="utf8")
            provenance["additionalSources"].append({"frame": int(index), "file": target.name,
                                                   "sha256": digest(extra.read_bytes()), "generation": extra_receipt,
                                                   "notes": "Complete generated pose substitution, uniformly scaled; no body part stitching."})
        relative = f"public/assets/generated/signatures/{hero}"
        (destination / f"{hero}.provenance.json").write_text(json.dumps(provenance, indent=2) + "\n", encoding="utf8")
        registry[hero] = {"url": f"./{relative}.png", "cell": 224, "cellWidth": 320, "columns": 2, "rows": settings["rows"],
                          "pivot": [160, 212], "drawScale": 220 / data["standingHeight"],
                          "standingHeight": data["standingHeight"], "frames": data["frames"]}
        manifest["assets"].append({"id": f"signature-{hero}", "path": f"{relative}.png",
                                  "embedded_path": f"{relative}.webp", "background_policy": "transparent",
                                  "corner_alpha_policy": "all-zero", "provenance": f"{relative}.provenance.json",
                                  "source_size": {"width": atlas.width, "height": atlas.height},
                                  "integration": {"display_size": {"width": 320, "height": 224},
                                                  "physics_role": "decorative", "anchor": {"x": 160, "y": 212},
                                                  "notes": "Distinct signature presentation; simulation retains contacts and reach."},
                                  "sha256": digest(png.read_bytes())})
    intro = root / "public/assets/generated/intro/intro-01-silence-v1.png"
    image = Image.open(intro).convert("RGBA")
    optimized = intro.with_suffix(".webp")
    image.save(optimized, format="WEBP", lossless=True, exact=True, method=6)
    if Image.open(optimized).convert("RGBA").tobytes() != image.tobytes():
        raise ValueError("Lossless intro decode mismatch")
    receipt = {"sourceSha256": digest(intro.read_bytes()), "sha256": digest(optimized.read_bytes()),
               "pixelSha256": digest(image.tobytes()), "size": list(image.size),
               "method": "Pixel-preserving lossless WebP offline variant; original PNG and source presentation unchanged."}
    optimized.with_name("intro-01-silence-v1.offline.provenance.json").write_text(json.dumps(receipt, indent=2) + "\n")
    entry = next(asset for asset in manifest["assets"] if asset["path"] == str(intro.relative_to(root)).replace("\\", "/"))
    entry["embedded_path"] = str(optimized.relative_to(root)).replace("\\", "/")
    entry["embedded_provenance"] = str(optimized.with_name("intro-01-silence-v1.offline.provenance.json").relative_to(root)).replace("\\", "/")
    manifest_path.write_text(json.dumps(manifest, indent=2) + "\n", encoding="utf8")
    (root / "src/signature-art-data.js").write_text("// Generated by tools/process-signature-art.py.\nexport const SIGNATURE_ART_DATA = " +
                                                   json.dumps(registry, indent=2) + ";\n", encoding="utf8")
    print(json.dumps({"heroes": len(registry), "signatureWebpBytes": sum((destination / f"{hero}.webp").stat().st_size for hero in registry),
                      "introEncodedSaving": intro.stat().st_size - optimized.stat().st_size}))


if __name__ == "__main__":
    main()
