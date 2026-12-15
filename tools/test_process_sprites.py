import unittest
import importlib.util
from pathlib import Path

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


if __name__ == "__main__":
    unittest.main()
