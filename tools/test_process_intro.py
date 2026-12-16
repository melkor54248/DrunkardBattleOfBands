import importlib.util
import json
import unittest
from pathlib import Path
from tempfile import TemporaryDirectory
from unittest.mock import patch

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

    def test_encore_import_preserves_other_families_and_reproduces_accepted_bytes(self):
        with TemporaryDirectory() as folder:
            project = Path(folder)
            source = project / "staging"
            source.mkdir()
            name = "encore-test-live-v1"
            Image.new("RGB", (1376, 768), (90, 80, 70)).save(source / f"{name}.png")
            (source / f"{name}.provenance.json").write_text(json.dumps({"requestId": "test-provider-receipt"}))
            manifest = project / "generated-assets.json"
            untouched = [{"id": "intro-original", "family": "intro"}, {"id": "hero-sprites", "family": "hero"}]
            manifest.write_text(json.dumps({"version": 1, "assets": untouched}))
            with patch.object(module, "ENCORE_SOURCES", (("test-live", "v1"),)):
                module.process_intro(source, project, encores=True)
                output = project / "public" / "assets" / "generated" / "encores" / f"{name}.png"
                first = output.read_bytes()
                retained = project / "public" / "assets" / "generated" / "sources" / "encores"
                module.process_intro(retained, project, encores=True)
                self.assertEqual(first, output.read_bytes())
            assets = json.loads(manifest.read_text())["assets"]
            self.assertEqual(assets[:2], untouched)
            self.assertEqual(assets[2]["id"], "encore-test-live")
            self.assertEqual(assets[2]["family"], "encore")
            self.assertEqual(assets[2]["source_size"], {"width": 1024, "height": 572})


if __name__ == "__main__":
    unittest.main()
