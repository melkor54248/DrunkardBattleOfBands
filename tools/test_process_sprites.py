import unittest
import importlib.util
from pathlib import Path
from tempfile import TemporaryDirectory

from PIL import Image, ImageDraw

spec = importlib.util.spec_from_file_location("sprite_processing", Path(__file__).with_name("process-sprites.py"))
if spec is None or spec.loader is None:
    raise ImportError("Cannot load sprite-processing authoring tool")
processing = importlib.util.module_from_spec(spec)
spec.loader.exec_module(processing)
bounds = processing.bounds
isolate_cell = processing.isolate_cell
remove_matte = processing.remove_matte


class SpriteProcessingTests(unittest.TestCase):
    def test_explicit_and_dark_magenta_are_removed_without_erasing_skin(self):
        source = Image.new("RGB", (4, 1))
        source.putdata([(255, 0, 255), (120, 0, 122), (47, 0, 46), (210, 145, 110)])
        output = remove_matte(source)
        self.assertEqual([output.getpixel((x, 0))[3] for x in range(4)], [0, 0, 0, 255])
        self.assertEqual(output.getpixel((3, 0))[:3], (210, 145, 110))

    def test_low_alpha_spill_is_unmixed(self):
        source = Image.new("RGB", (1, 1), (100, 30, 100))
        pixel = remove_matte(source).getpixel((0, 0))
        self.assertGreater(pixel[3], 0)
        self.assertLess(pixel[3], 255)
        self.assertLess(abs(pixel[0] - pixel[1]), 2)

    def test_neighboring_cell_fragment_is_removed_but_main_character_is_kept(self):
        source = Image.new("RGBA", (64, 64), (0, 0, 0, 0))
        draw = ImageDraw.Draw(source)
        draw.rectangle((20, 10, 44, 58), fill=(200, 150, 100, 255))
        draw.rectangle((2, 0, 10, 3), fill=(200, 150, 100, 255))
        cleaned = isolate_cell(source)
        self.assertEqual(bounds(cleaned), (20, 10, 45, 59))
        self.assertEqual(cleaned.getpixel((5, 1))[3], 0)

    def test_villain_compaction_keeps_source_pose_order_and_ground_pivot(self):
        source = Image.new("RGB", (1024, 1024), (255, 0, 255))
        draw = ImageDraw.Draw(source)
        for index in range(16):
            x, y = index % 4 * 256, index // 4 * 256
            draw.rectangle((x + 96, y + 40, x + 160, y + 219), fill=(200, 150, 100))
        with TemporaryDirectory() as folder:
            path = Path(folder) / "sheet.png"
            source.save(path)
            atlas, metadata = processing.process_sheet(path, frame_indices=processing.VILLAIN_FRAMES)
        self.assertEqual(atlas.size, (1280, 960))
        self.assertEqual(metadata["pivot"], [160, 300])
        self.assertEqual([frame["sourceIndex"] for frame in metadata["frames"]], list(processing.VILLAIN_FRAMES))
        self.assertEqual(metadata["frames"][10]["name"], "hurt")
        self.assertEqual(metadata["frames"][11]["name"], "knockdown")

    def test_unused_villain_poses_do_not_block_the_runtime_subset(self):
        source = Image.new("RGB", (1024, 1024), (255, 0, 255))
        draw = ImageDraw.Draw(source)
        for index in processing.VILLAIN_FRAMES:
            x, y = index % 4 * 256, index // 4 * 256
            draw.rectangle((x + 96, y + 40, x + 160, y + 219), fill=(200, 150, 100))
        with TemporaryDirectory() as folder:
            path = Path(folder) / "disco-guard-atlas-v1.png"
            source.save(path)
            atlas, data = processing.process_sheet(path, frame_indices=processing.VILLAIN_FRAMES)
        self.assertEqual(atlas.size, (1280, 960))
        self.assertEqual(len(data["frames"]), 12)

    def test_campaign_white_grid_cleanup_only_erases_matte_surrounded_line_pixels(self):
        source = Image.new("RGB", (1024, 1024), (255, 0, 255))
        draw = ImageDraw.Draw(source)
        draw.line((256, 0, 256, 1023), fill=(245, 245, 245), width=1)
        draw.rectangle((230, 100, 280, 150), fill=(200, 150, 100))
        for filename in ("disco-guard-atlas-v1.png", "bandana-atlas-v4.png"):
            with self.subTest(filename=filename), TemporaryDirectory() as folder:
                path = Path(folder) / filename
                source.save(path)
                cleaned = processing.load_sheet(path)
                self.assertEqual(cleaned.getpixel((256, 80))[3], 0)
                self.assertEqual(cleaned.getpixel((256, 120))[3], 255)

    def test_campaign_detached_grid_fragments_do_not_survive_outside_the_figure(self):
        tile = Image.new("RGBA", (280, 280), (0, 0, 0, 0))
        draw = ImageDraw.Draw(tile)
        draw.rectangle((90, 60, 170, 250), fill=(200, 150, 100, 255))
        draw.rectangle((100, 20, 130, 21), fill=(240, 240, 240, 255))
        cleaned = isolate_cell(tile, campaign=True)
        self.assertEqual(bounds(cleaned), (90, 60, 171, 251))
        self.assertEqual(cleaned.getpixel((110, 20))[3], 0)
        self.assertEqual(cleaned.getpixel((110, 100))[3], 255)


if __name__ == "__main__":
    unittest.main()
