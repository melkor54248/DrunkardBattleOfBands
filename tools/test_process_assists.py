import importlib.util
import unittest
from pathlib import Path

from PIL import Image, ImageDraw

spec = importlib.util.spec_from_file_location("guest_processing", Path(__file__).with_name("process-assists.py"))
if spec is None or spec.loader is None:
    raise ImportError("Cannot load guest-processing tool.")
guest_processing = importlib.util.module_from_spec(spec)
spec.loader.exec_module(guest_processing)


class GuestProcessingTests(unittest.TestCase):
    def test_guest_compaction_preserves_pose_order_alpha_and_baseline(self):
        atlas = Image.new("RGBA", (1280, 1280), (0, 0, 0, 0))
        draw = ImageDraw.Draw(atlas)
        for index in range(16):
            x, y = index % 4 * 320, index // 4 * 320
            draw.rectangle((x + 112, y + 80, x + 208, y + 299), fill=(120 + index, 100, 80, 255))
        output, data = guest_processing.compact_guest(atlas)
        self.assertEqual(output.size, (1024, 1024))
        self.assertEqual(output.mode, "RGBA")
        self.assertEqual(data["pivot"], [128, 240])
        self.assertEqual([frame["name"] for frame in data["frames"]], list(guest_processing.GUEST_FRAMES))
        for frame in data["frames"]:
            self.assertLessEqual(abs(frame["contentBox"][3] - 240), 3)
        self.assertEqual(output.getpixel((0, 0))[3], 0)

    def test_wrong_sheet_size_and_clipping_are_explicit_errors(self):
        with self.assertRaises(ValueError):
            guest_processing.compact_guest(Image.new("RGBA", (1024, 1024)))
        clipped = Image.new("RGBA", (1280, 1280), (200, 150, 100, 255))
        with self.assertRaises(ValueError):
            guest_processing.compact_guest(clipped)


if __name__ == "__main__":
    unittest.main()
