"""Offline contract tests with synthetic inputs."""
import json
from pathlib import Path
import tempfile
import unittest
from unittest.mock import Mock
import uuid
from PIL import Image
import runway_take as r


class Tests(unittest.TestCase):
    def setUp(self):
        tmp = tempfile.TemporaryDirectory()
        self.addCleanup(tmp.cleanup)
        self.job = Path(tmp.name)/"job"
        self.ref = Path(tmp.name)/"pair.png"
        Image.new("RGB", (1280, 720)).save(self.ref)
        prompt = Path(tmp.name)/"prompt.txt"
        prompt.write_text("pivot")
        self.token = r.plan(self.job, self.ref, prompt, 7, "5")
        self.task = str(uuid.uuid4())
        self.send = Mock(return_value={"id": self.task})

    def test_once(self):
        self.assertEqual(r.submit(self.job, self.token, self.send), self.task)
        method, path, body = self.send.call_args.args
        self.assertEqual((method, path), ("POST", "/v1/image_to_video"))
        payload = json.loads(body)
        self.assertTrue(payload.pop("promptImage").startswith("data:image/png;base64,"))
        self.assertEqual(payload, dict(model="gen4_turbo", duration=5, seed=7,
                                      promptText="pivot", ratio="1280:720"))
        self.assertEqual(r.read(self.job/"quote.json")["terms"]["estimated_credits"], "25")
        self.assertRaises(FileExistsError, r.submit, self.job, self.token, self.send)
        self.send.assert_called_once()
        self.send.return_value = dict(id=self.task, status="SUCCEEDED", output=["mock"])
        self.assertEqual(r.status(self.job, self.send), "SUCCEEDED")
        self.send.assert_called_with("GET", "/v1/tasks/"+self.task)
        self.assertEqual(r.read(self.job/"result.json")["output"], ["mock"])

    def test_timeout(self):
        self.send.side_effect = TimeoutError
        self.assertRaises(TimeoutError, r.submit, self.job, self.token, self.send)
        self.assertRaises(FileExistsError, r.submit, self.job, self.token, self.send)
        self.send.assert_called_once()

    def test_consent(self):
        self.assertRaises(ValueError, r.submit, self.job, "ok", self.send)
        self.ref.write_bytes(b"changed")
        self.assertRaises(ValueError, r.submit, self.job, self.token, self.send)
        self.send.assert_not_called()

    def test_age(self):
        path = self.job/"quote.json"
        q = r.read(path)
        q["at"] = "2000-01-01T00:00:00+00:00"
        path.write_bytes(r.dump(q))
        token = "APPROVE-"+r.fingerprint(path.read_bytes())
        self.assertRaises(ValueError, r.submit, self.job, token, self.send)
        self.send.assert_not_called()

    def test_limits(self):
        self.assertRaises(ValueError, r.configure, "🌙"*501, 0, b"", "5")
        self.assertRaises(ValueError, r.configure, "jump", 0, bytes(3750000), "5")
        self.assertRaises(ValueError, r.configure, "jump", 0, b"", "NaN")
        r.write(self.job/"receipt.json", {"id": "../unsafe"})
        self.assertRaises(ValueError, r.status, self.job, self.send)
        self.send.assert_not_called()


if __name__ == "__main__":
    unittest.main()
