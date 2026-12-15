import importlib.util
import unittest
from pathlib import Path

from PIL import Image

spec = importlib.util.spec_from_file_location("process_intro", Path(__file__).with_name("process-intro.py"))
module = importlib.util.module_from_spec(spec)
spec.loader.exec_module(module)


class PrepareIntroTests(unittest.TestCase):
    def test_downsize_preserves_aspect_and_original_edges_without_cropping(self):
        image = Image.new("RGB", (1376, 768), (90, 90, 90))
        image.paste((255, 0, 0), (0, 0, 100, image.height))
        image.paste((0, 0, 255), (image.width - 100, 0, image.width, image.height))
        result = module.prepare_panel(image)
        self.assertEqual(result.size, (1024, 572))
        self.assertEqual(result.getpixel((0, 200)), (255, 0, 0))
        self.assertEqual(result.getpixel((1023, 200)), (0, 0, 255))
        self.assertEqual(result.mode, "RGB")

    def test_invalid_framing_and_transparent_art_are_rejected(self):
        for image in [
            Image.new("RGB", (1000, 1000)),
            Image.new("RGB", (640, 360)),
            Image.new("RGBA", (1376, 768), (0, 0, 0, 0)),
        ]:
            with self.assertRaises(ValueError):
                module.prepare_panel(image)


if __name__ == "__main__":
    unittest.main()
