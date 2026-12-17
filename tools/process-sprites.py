import argparse
import hashlib
import json
import shutil
import statistics
from collections import deque
from pathlib import Path

from PIL import Image, ImageChops, ImageDraw, ImageFilter


HEROES = ("denim", "plaid", "beard", "bandana")
LEGACY_VILLAINS = (
    "disco", "synth", "edm", "greek-pop", "velvet-king",
    "disco-rusher", "disco-bruiser", "synth-rusher", "synth-bruiser",
    "edm-rusher", "edm-bruiser", "greek-pop-rusher", "greek-pop-bruiser",
)
CAMPAIGN_VILLAINS = tuple(
    f"{genre}-{role}"
    for genre in ("disco", "synth", "edm", "greek-pop")
    for role in ("guard", "flanker", "miniboss", "boss")
    if not (genre == "greek-pop" and role == "boss")
)
VILLAINS = LEGACY_VILLAINS + CAMPAIGN_VILLAINS
VILLAIN_VERSIONS = {villain: "v1" for villain in VILLAINS}
VILLAIN_VERSIONS["edm"] = "v2"
VILLAIN_VERSIONS["edm-bruiser"] = "v2"
VILLAIN_VERSIONS["disco-rusher"] = "v2"
for _repaired in ("disco-guard", "disco-flanker", "disco-miniboss", "synth-miniboss", "synth-boss",
                  "edm-miniboss", "edm-boss", "greek-pop-miniboss"):
    VILLAIN_VERSIONS[_repaired] = "v2"
VILLAIN_VERSIONS["disco-flanker"] = "v3"
VILLAIN_VERSIONS["synth-miniboss"] = "v3"
VILLAIN_FRAMES = (0, 1, 2, 3, 4, 5, 6, 7, 10, 11, 14, 15)
FRAME_NAMES = (
    "idle-a", "idle-b", "walk-pass-left", "walk-pass-right",
    "walk-contact-left", "walk-contact-right", "jab-windup", "jab-contact",
    "cross-contact", "kick-contact", "heavy-windup", "heavy-contact",
    "jump", "dodge", "hurt", "knockdown",
)
CELL = 320
PIVOT = (160, 300)
SOURCE_VERSIONS = {"denim": "v3", "plaid": "v2", "beard": "v1", "bandana": "v4"}
PADDING = 12


def needs_grid_cleanup(source_path: Path) -> bool:
    campaign = any(source_path.name.startswith(f"{name}-atlas-") for name in CAMPAIGN_VILLAINS)
    john_refresh = source_path.name.startswith("bandana-atlas-") and source_path.stem.rsplit("-", 1)[-1] not in ("v1", "v2")
    return campaign or john_refresh


def remove_matte(source: Image.Image) -> Image.Image:
    rgba = source.convert("RGBA")
    result = []
    for r, g, b, alpha in rgba.get_flattened_data():
        spill = max(0, min(r, b) - g)
        if spill > 140 or min(r, b) > 20 and g < min(r, b) * 0.22 and abs(r - b) < 45:
            result.append((0, 0, 0, 0))
        elif spill > 28:
            coverage = 1 - spill / 255
            result.append((
                max(0, round((r - spill) / coverage)),
                min(255, round(g / coverage)),
                max(0, round((b - spill) / coverage)),
                round(alpha * coverage),
            ))
        else:
            result.append((r, g, b, alpha))
    rgba.putdata(result)
    return rgba


def bounds(image: Image.Image) -> tuple[int, int, int, int] | None:
    return image.getchannel("A").point(lambda value: 255 if value > 32 else 0).getbbox()

def isolate_cell(tile: Image.Image, campaign: bool = False) -> Image.Image:
    width, height = tile.size
    alpha = bytearray(value if value >= 32 else 0 for value in tile.getchannel("A").tobytes())
    visited = bytearray(len(alpha))
    components = []
    for start, value in enumerate(alpha):
        if value <= 32 or visited[start]:
            continue
        queue = deque([start])
        visited[start] = 1
        component = []
        touches_edge = False
        while queue:
            index = queue.popleft()
            component.append(index)
            x, y = index % width, index // width
            touches_edge = touches_edge or x == 0 or y == 0 or x == width - 1 or y == height - 1
            for dx, dy in ((-1, 0), (1, 0), (0, -1), (0, 1)):
                nx, ny = x + dx, y + dy
                if 0 <= nx < width and 0 <= ny < height:
                    neighbor = ny * width + nx
                    if alpha[neighbor] > 32 and not visited[neighbor]:
                        visited[neighbor] = 1
                        queue.append(neighbor)
        components.append((component, touches_edge))
    largest = max((len(component) for component, _ in components), default=0)
    primary = max((component for component, _ in components), key=len, default=[])
    primary_box = (
        min((index % width for index in primary), default=0),
        min((index // width for index in primary), default=0),
        max((index % width for index in primary), default=width),
        max((index // width for index in primary), default=height),
    )
    for component, touches_edge in components:
        grid_fragment = False
        if campaign and len(component) < largest:
            xs = [index % width for index in component]
            ys = [index // width for index in component]
            span = (max(xs) - min(xs) + 1, max(ys) - min(ys) + 1)
            outside_body = max(xs) < primary_box[0] - 2 or min(xs) > primary_box[2] + 2 or max(ys) < primary_box[1] - 2 or min(ys) > primary_box[3] + 2
            grid_fragment = min(span) <= 4 and (max(span) > 200 or outside_body)
        if len(component) <= 24 or grid_fragment or touches_edge and len(component) < largest * (0.5 if campaign else 0.25):
            for index in component:
                alpha[index] = 0
    tile.putalpha(Image.frombytes("L", tile.size, bytes(alpha)))
    return tile


def load_sheet(source_path: Path, gray: bool = False) -> Image.Image:
    with Image.open(source_path) as source:
        source.load()
        if source.size != (1024, 1024):
            raise ValueError(f"{source_path.name}: expected a 1024x1024 sheet, got {source.size}")
        source = source.convert("RGB")
    if gray:
        rgba = source.convert("RGBA")
        ImageDraw.floodfill(rgba, (0, 0), (0, 0, 0, 0), thresh=24)
        return rgba
    pixels = source.load()
    campaign = needs_grid_cleanup(source_path)
    is_matte = lambda color: min(color[0], color[2]) - color[1] > 140
    vertical = []
    horizontal = []
    for position in range(254, 771):
        if min(abs(position - boundary) for boundary in (256, 512, 768)) > 2:
            continue
        if sum((not is_matte(pixels[position, y])) if campaign else max(pixels[position, y]) < 90 for y in range(1024)) > 819:
            vertical.append(position)
        if sum((not is_matte(pixels[x, position])) if campaign else max(pixels[x, position]) < 90 for x in range(1024)) > 819:
            horizontal.append(position)
    original = source.copy().load()
    for x in vertical:
        for y in range(1024):
            if is_matte(original[max(0, x - 5), y]) and is_matte(original[min(1023, x + 5), y]):
                pixels[x, y] = (255, 0, 255)
    for y in horizontal:
        for x in range(1024):
            if is_matte(original[x, max(0, y - 5)]) and is_matte(original[x, min(1023, y + 5)]):
                pixels[x, y] = (255, 0, 255)
    return remove_matte(source)


def process_sheet(source_path: Path, overrides: dict[int, Path] | None = None, shared_legs: tuple[int, ...] = (), frame_indices: tuple[int, ...] = tuple(range(16))) -> tuple[Image.Image, dict]:
    if not frame_indices or len(frame_indices) % 4 or len(set(frame_indices)) != len(frame_indices) or not set(range(6)).issubset(frame_indices) or any(index < 0 or index >= 16 for index in frame_indices):
        raise ValueError("Selected frames must form full four-column rows including all six standing poses.")
    source = load_sheet(source_path)
    campaign = needs_grid_cleanup(source_path)
    working_indices = frame_indices if campaign else tuple(range(16))
    gray_sources = {}
    for index, path in (overrides or {}).items():
        gray_sources[index] = load_sheet(path, gray=True)
    tiles = {}
    boxes = {}
    for index in working_indices:
        name = FRAME_NAMES[index]
        x, y = index % 4 * 256, index // 4 * 256
        sheet = gray_sources.get(index, source)
        tile = isolate_cell(sheet.crop((x - PADDING, y - PADDING, x + 256 + PADDING, y + 256 + PADDING)), campaign)
        box = bounds(tile)
        if box is None:
            raise ValueError(f"{source_path.name}/{name}: empty sprite")
        size = 256 + PADDING * 2
        if min(box[0], box[1], size - box[2], size - box[3]) < 1:
            raise ValueError(f"{source_path.name}/{name}: artwork touches a cell edge: {box}")
        if (box[2] - box[0]) * (box[3] - box[1]) < 600:
            raise ValueError(f"{source_path.name}/{name}: implausibly small sprite")
        tiles[index] = tile
        boxes[index] = box
    standing_height = statistics.median(boxes[i][3] - boxes[i][1] for i in range(6))
    scale = 220 / standing_height
    for box in boxes.values():
        half_span = max(abs(box[0] - 128 - PADDING), abs(box[2] - 128 - PADDING))
        scale = min(scale, 150 / max(1, half_span), 288 / (box[3] - box[1]))
    if standing_height * scale < 175:
        raise ValueError(f"{source_path.name}: frame layout forces unreadably small runtime art")
    atlas = Image.new("RGBA", (CELL * 4, CELL * 4), (0, 0, 0, 0))
    frames = {}
    rendered_frames = {}
    for index in working_indices:
        tile, box = tiles[index], boxes[index]
        size = round((256 + PADDING * 2) * scale)
        scaled = tile.resize((size, size), Image.Resampling.LANCZOS)
        frame = Image.new("RGBA", (CELL, CELL), (0, 0, 0, 0))
        offset = (round(PIVOT[0] - (128 + PADDING) * scale), round(PIVOT[1] - box[3] * scale))
        frame.alpha_composite(scaled, offset)
        alpha = frame.getchannel("A").point(lambda value: 0 if value < 8 else value)
        frame.putalpha(alpha)
        frame_box = bounds(frame)
        if frame_box is None or min(frame_box[0], frame_box[1], CELL - frame_box[2], CELL - frame_box[3]) < 8:
            raise ValueError(f"{source_path.name}/{FRAME_NAMES[index]}: normalized frame clips: {frame_box}")
        if abs(frame_box[3] - PIVOT[1]) > 3:
            raise ValueError(f"{source_path.name}/{FRAME_NAMES[index]}: inconsistent baseline")
        atlas.alpha_composite(frame, (index % 4 * CELL, index // 4 * CELL))
        rendered_frames[index] = frame
        frames[index] = {"name": FRAME_NAMES[index], "index": index, "contentBox": list(frame_box)}
    for index in shared_legs:
        frame = rendered_frames[index]
        lower_body = isolate_cell(rendered_frames[0].crop((0, 204, CELL, CELL)))
        frame.paste((0, 0, 0, 0), (0, 204, CELL, CELL))
        frame.alpha_composite(lower_body, (0, 204))
        frames[index]["contentBox"] = list(bounds(frame))
        atlas.paste(frame, (index % 4 * CELL, index // 4 * CELL))
    if frame_indices != tuple(range(16)):
        compact = Image.new("RGBA", (CELL * 4, CELL * (len(frame_indices) // 4)), (0, 0, 0, 0))
        selected = []
        for index, source_index in enumerate(frame_indices):
            x, y = source_index % 4 * CELL, source_index // 4 * CELL
            compact.paste(atlas.crop((x, y, x + CELL, y + CELL)), (index % 4 * CELL, index // 4 * CELL))
            selected.append({**frames[source_index], "index": index, "sourceIndex": source_index})
        atlas, frames = compact, selected
    else:
        frames = [frames[index] for index in frame_indices]
    return atlas, {
        "cell": CELL, "columns": 4, "rows": len(frame_indices) // 4, "pivot": list(PIVOT),
        "scale": scale, "standingHeight": standing_height * scale, "frames": frames,
    }


def write_json(path: Path, value: dict) -> None:
    path.write_text(json.dumps(value, indent=2) + "\n", encoding="utf-8")

def preserve_source(source: Path, target: Path) -> None:
    if source.resolve() != target.resolve():
        shutil.copy2(source, target)


def process_character(hero: str, source_dir: Path, output_dir: Path, version: str, villain: bool = False) -> dict:
    source_path = source_dir / f"{hero}-atlas-{version}.png"
    provenance_path = source_path.with_suffix(".provenance.json")
    provenance = json.loads(provenance_path.read_text(encoding="utf-8"))
    if not provenance.get("requestId") or provenance.get("provider") != "fal":
        raise ValueError(f"{hero}: source has no valid generation provenance")
    design = {}
    if hero == "bandana" and version not in ("v1", "v2"):
        contract = json.loads((output_dir / "john-design.json").read_text(encoding="utf-8"))
        if contract["approvedConceptUrl"] not in provenance["input"]["image_urls"]:
            raise ValueError("John source does not reference the user-approved fuller-build concept.")
        design = {"characterDesign": {"id": contract["designId"], "conceptSha256": contract["conceptSha256"]}}
    overrides = {12: source_dir / "denim-atlas-v2.png", 14: source_dir / "denim-atlas-v2.png"} if hero == "denim" else {}
    shared_legs = (8, 10, 11) if hero == "plaid" else ()
    atlas, metadata = process_sheet(source_path, overrides, shared_legs, VILLAIN_FRAMES if villain else tuple(range(16)))
    if villain and hero == "edm":
        alpha = atlas.getchannel("A")
        edge = ImageChops.subtract(alpha.filter(ImageFilter.MaxFilter(3)), alpha)
        rim = Image.new("RGBA", atlas.size, (135, 154, 145, 0))
        rim.putalpha(edge.point(lambda value: min(120, value)))
        atlas = Image.alpha_composite(rim, atlas)
        atlas.putdata([pixel if pixel[3] else (0, 0, 0, 0) for pixel in atlas.get_flattened_data()])
        for index, frame in enumerate(metadata["frames"]):
            x, y = index % 4 * CELL, index // 4 * CELL
            box = bounds(atlas.crop((x, y, x + CELL, y + CELL)))
            if box is None or min(box[0], box[1], CELL - box[2], CELL - box[3]) < 8 or abs(box[3] - PIVOT[1]) > 3:
                raise ValueError(f"{hero}/{frame['name']}: contrast rim violates frame bounds")
            frame["contentBox"] = list(box)
    if villain and hero in CAMPAIGN_VILLAINS:
        atlas = atlas.resize((1024, 768), Image.Resampling.LANCZOS)
        atlas.putalpha(atlas.getchannel("A").point(lambda value: 0 if value < 8 else value))
        metadata["cell"] = 256
        metadata["pivot"] = [128, 240]
        metadata["scale"] *= 0.8
        metadata["standingHeight"] *= 0.8
        for index, frame in enumerate(metadata["frames"]):
            x, y = index % 4 * 256, index // 4 * 256
            box = bounds(atlas.crop((x, y, x + 256, y + 256)))
            if box is None or min(box[0], box[1], 256 - box[2], 256 - box[3]) < 6 or abs(box[3] - 240) > 3:
                raise ValueError(f"{hero}/{frame['name']}: compact frame violates bounds")
            frame["contentBox"] = list(box)
    output_dir.mkdir(parents=True, exist_ok=True)
    source_output = output_dir / "sources"
    source_output.mkdir(exist_ok=True)
    preserve_source(source_path, source_output / source_path.name)
    preserve_source(provenance_path, source_output / provenance_path.name)
    additional_sources = []
    for extra in sorted(set(overrides.values())):
        extra_provenance = extra.with_suffix(".provenance.json")
        preserve_source(extra, source_output / extra.name)
        preserve_source(extra_provenance, source_output / extra_provenance.name)
        additional_sources.append(json.loads(extra_provenance.read_text(encoding="utf-8")))
    atlas_path = output_dir / f"{hero}-sprites.png"
    atlas.save(atlas_path, optimize=True, compress_level=9)
    digest = hashlib.sha256(atlas_path.read_bytes()).hexdigest()
    derived = {
        **provenance,
        **design,
        "files": [atlas_path.name],
        "sourceFile": f"sources/{source_path.name}",
        "sourceSha256": hashlib.sha256(source_path.read_bytes()).hexdigest(),
        "sha256": digest,
        "additionalSources": additional_sources,
        "frameSourceOverrides": {str(index): path.name for index, path in overrides.items()},
        "sharedLowerBodyFrames": list(shared_legs),
        "transformations": [
            "Remove explicit magenta chroma matte and unmix magenta edge spill; flood-remove neutral reference background for documented override frames.",
            "Remove long artificial grid lines outside figure contours; use padded cells to retain complete boot outlines across source grid boundaries.",
            "Normalize source frames with one uniform scale per character.",
            "Align feet to shared baseline and preserve horizontal cell registration.",
            "Pack selected real RGBA frames into four-column rows; no new anatomy is painted.",
            *(["Uniformly compact campaign characters to256px cells/pivot128,240 for sub-area image residency; renderer scales1.25."] if hero in CAMPAIGN_VILLAINS else []),
            *(["Remove detached thin grid remnants outside the primary connected figure; no anatomy is added or repainted."] if hero in CAMPAIGN_VILLAINS else []),
            *(
                ["For Sakis cross/heavy cells with source-edge boot truncation, reuse the complete generated neutral lower body below y=204; retain authored upper-body motion."]
                if shared_legs else []
            ),
            *(["Add a subtle one-pixel neutral rim for dark-stage EDM readability and clear invisible RGB under zero alpha."] if villain and hero == "edm" else []),
        ],
        "sprite": metadata,
    }
    write_json(atlas_path.with_suffix(".provenance.json"), derived)
    write_json(output_dir / f"{hero}-sprites.json", metadata)
    return {
        "id": f"{hero}-sprites",
        "family": "villain" if villain else "hero",
        **design,
        "path": f"public/assets/generated/{atlas_path.name}",
        "background_policy": "transparent",
        "corner_alpha_policy": "all-zero",
        "provenance": f"public/assets/generated/{hero}-sprites.provenance.json",
        "source_size": {"width": atlas.width, "height": atlas.height},
        "integration": {
            "display_size": {"width": CELL, "height": CELL},
            "physics_role": "decorative",
            "anchor": {"x": metadata["pivot"][0], "y": metadata["pivot"][1]},
            "notes": "Animated fighter presentation only. Existing simulation owns hitboxes, lane tests, reach and movement.",
        },
        "sprite": metadata,
    }


def main() -> None:
    parser = argparse.ArgumentParser(description="Validate generated character sheets and process transparent atlases. Requires Pillow.")
    parser.add_argument("--source-dir", type=Path, required=True)
    parser.add_argument("--project", type=Path, required=True)
    parser.add_argument("--version")
    group = parser.add_mutually_exclusive_group()
    group.add_argument("--hero", choices=HEROES)
    group.add_argument("--villains", action="store_true")
    group.add_argument("--villain", choices=VILLAINS)
    args = parser.parse_args()
    villain = bool(args.villains or args.villain)
    if villain:
        heroes = (args.villain,) if args.villain else VILLAINS
    else:
        heroes = (args.hero,) if args.hero else HEROES
    output = args.project / "public" / "assets" / "generated"
    versions = VILLAIN_VERSIONS if villain else SOURCE_VERSIONS
    assets = [process_character(hero, args.source_dir, output, args.version or versions[hero], villain) for hero in heroes]
    manifest_path = args.project / "generated-assets.json"
    existing = json.loads(manifest_path.read_text(encoding="utf-8")) if manifest_path.exists() else {"version": 1, "assets": []}
    replaced = {asset["id"] for asset in assets}
    existing["assets"] = [asset for asset in existing["assets"] if asset["id"] not in replaced] + assets
    write_json(manifest_path, existing)
    for members, export_name, filename in ((HEROES, "SPRITE_DATA", "sprite-data.js"), (VILLAINS, "VILLAIN_DATA", "villain-data.js")):
        runtime = {}
        for asset in existing["assets"]:
            key = asset["id"].removesuffix("-sprites")
            if key in members:
                runtime[key] = {"url": f"./{asset['path']}", **asset["sprite"]}
        if set(runtime) == set(members):
            source = "// Generated by tools/process-sprites.py; edit source art or the processor instead.\n"
            source += f"export const {export_name} = " + json.dumps(runtime, indent=2) + ";\n"
            (args.project / "src" / filename).write_text(source, encoding="utf-8")
    for asset in assets:
        print(f"PASS {asset['id']}: {len(asset['sprite']['frames'])} RGBA frames; standing height {asset['sprite']['standingHeight']:.1f}; baseline {asset['sprite']['pivot'][1]}")


if __name__ == "__main__":
    main()
