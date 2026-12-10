"""Tests for read.py: the stub server, the cache shape, resumability.

Run: mise exec -C <repo> -- python -m unittest discover -s tests
The tests set KOFON_ROOT to a temp directory, so the real cache and
tables are never touched.
"""

import csv
import json
import os
import subprocess
import sys
import tempfile
import threading
import unittest
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path

REPO = Path(__file__).resolve().parents[1]
SRC = REPO / "src"
sys.path.insert(0, str(SRC))

from kolofon import config  # noqa: E402

ANSWERS = {
    "verb": {"value": "Presented", "span": [0, 10], "p_null": 0.01,
             "confidence": 0.97},
    "to_party": {"value": "John Crawfurd", "span": [14, 27],
                 "p_null": 0.02, "confidence": 0.95},
}


class Stub(BaseHTTPRequestHandler):
    calls = 0
    bodies = []
    truncated = False

    def do_POST(self):
        length = int(self.headers["Content-Length"])
        Stub.bodies.append(json.loads(self.rfile.read(length)))
        Stub.calls += 1
        body = json.dumps({"model": Stub.bodies[-1]["model"],
                           "answers": ANSWERS, "truncated": Stub.truncated}).encode()
        self.send_response(200)
        self.send_header("Content-Type", "application/json")
        self.send_header("Content-Length", str(len(body)))
        self.end_headers()
        self.wfile.write(body)

    def log_message(self, *a):
        pass


def write_fixture(root: Path) -> None:
    norm = root / "data" / "normalized"
    norm.mkdir(parents=True)
    with open(norm / "bl_record.csv", "w", encoding="utf-8", newline="") as f:
        w = csv.writer(f, lineterminator="\n")
        w.writerow(["shelfmark", "custodial_history", "source_of_acquisition",
                    "scope_and_content"])
        w.writerow(["Add MS 1",
                    "Presented to John Crawfurd by the Raja, 1814. "
                    "Bought at auction, 1842.",
                    "Presented to John Crawfurd by the Raja of Buleleng, 1814.",
                    "A Balinese text. It cites Add MS 2."])
    (root / "schema.toml").write_bytes((REPO / "schema.toml").read_bytes())


class ReadTests(unittest.TestCase):
    def setUp(self):
        self.tmp = tempfile.TemporaryDirectory()
        self.root = Path(self.tmp.name)
        write_fixture(self.root)
        self.server = ThreadingHTTPServer(("127.0.0.1", 0), Stub)
        self.thread = threading.Thread(target=self.server.serve_forever,
                                       daemon=True)
        self.thread.start()
        Stub.calls = 0
        Stub.bodies = []
        Stub.truncated = False

    def tearDown(self):
        self.server.shutdown()
        self.server.server_close()
        self.tmp.cleanup()

    def run_read(self, *args, key="test-key"):
        env = dict(os.environ, KOLOFON_ROOT=str(self.root),
                   OPENROUTER_API_KEY=key,
                   KOLOFON_EXTRACT_URL=f"http://127.0.0.1:{self.server.server_port}",
                   PYTHONPATH=str(SRC))
        return subprocess.run(
            [sys.executable, "-m", "kolofon", "read", *args],
            capture_output=True, text=True, env=env, timeout=120,
            cwd=str(REPO))

    def test_no_key_stops(self):
        r = self.run_read(key="")
        self.assertNotEqual(r.returncode, 0)
        self.assertIn("OPENROUTER_API_KEY", r.stderr)
        self.assertEqual(Stub.calls, 0)

    def test_cache_holds_request_response_and_hash(self):
        r = self.run_read()
        self.assertEqual(r.returncode, 0, r.stderr)
        cache = self.root / "data" / "calls" / f"{config.schema_hash()}.jsonl"
        lines = [json.loads(l) for l in
                 cache.read_text(encoding="utf-8").splitlines() if l.strip()]
        self.assertGreater(len(lines), 0)
        for l in lines:
            self.assertEqual(l["request"]["model"], config.MODEL)
            self.assertEqual(l["status"], 200)
            self.assertIn("key", l)
            self.assertIn("response", l)
            self.assertIn("state", l["request"])
        # the stub saw the pinned model name and each class's own fields
        models = {b["model"] for b in Stub.bodies}
        self.assertEqual(models, {config.MODEL})
        sent_fields = set().union(*(b["fields"].keys() for b in Stub.bodies))
        self.assertIn("verb", sent_fields)
        self.assertIn("copied_by", sent_fields)
        self.assertIn("cited_shelfmarks", sent_fields)
        # custody has 2 sentences, acquisition and content 1 each: 4 states
        self.assertEqual(len(lines), 4)
        self.assertEqual(Stub.calls, 4)

    def test_rerun_makes_no_calls(self):
        r1 = self.run_read()
        self.assertEqual(r1.returncode, 0, r1.stderr)
        Stub.calls = 0
        r2 = self.run_read()
        self.assertEqual(r2.returncode, 0, r2.stderr)
        self.assertEqual(Stub.calls, 0)
        self.assertIn("0 states to read", r2.stdout)

    def test_truncated_is_taken_again(self):
        Stub.truncated = True
        r1 = self.run_read()
        self.assertNotEqual(r1.returncode, 0)
        n_first = Stub.calls
        Stub.truncated = False
        Stub.calls = 0
        r2 = self.run_read()
        self.assertEqual(r2.returncode, 0, r2.stderr)
        # every truncated state was taken again, then won
        self.assertEqual(Stub.calls, n_first)
        cache = self.root / "data" / "calls" / f"{config.schema_hash()}.jsonl"
        lines = [json.loads(l) for l in
                 cache.read_text(encoding="utf-8").splitlines() if l.strip()]
        self.assertTrue(any(not l["response"]["truncated"] for l in lines))

    def test_no_account_metadata_in_the_cache(self):
        self.run_read()
        cache = self.root / "data" / "calls" / f"{config.schema_hash()}.jsonl"
        self.assertNotIn("user_id", cache.read_text(encoding="utf-8"))


if __name__ == "__main__":
    unittest.main()
