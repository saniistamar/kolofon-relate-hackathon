"""Paths, the pinned model, the key, the schema hash.

Standard library only. Every module finds the repository through this
file, never through the working directory.
"""

import hashlib
import os
from pathlib import Path

# KOLOFON_ROOT moves the whole repository for tests; nothing else may.
REPO = Path(os.environ.get("KOLOFON_ROOT", "") or Path(__file__).resolve().parents[2])
DATA = REPO / "data"
NORMALIZED = DATA / "normalized"
CALLS = DATA / "calls"
DECISIONS = DATA / "decisions"
IMPORT = DATA / "import"        # the projection's CSVs; not committed
STORE = REPO / "kolofon.rl"     # the committed store (kolofon/001 R19)
QUERIES = REPO / "queries"
RESULTS = QUERIES / "results"
SCHEMA_TOML = REPO / "schema.toml"

# The pinned model (kolofon/001 R10). The endpoint refuses everything
# but text fields and lists of text.
MODEL = "cloudflare/clairic-20261029"
EXTRACT_URL = "https://openrouter.ai/api/alpha/extractions"
URL_ENV = "KOLOFON_EXTRACT_URL"
KEY_ENV = "OPENROUTER_API_KEY"


def api_key() -> str | None:
    """The key from the environment, or None. Never logged, never
    written; the read step stops without it."""
    v = os.environ.get(KEY_ENV, "").strip()
    return v or None


def schema_hash() -> str:
    """The sha256 of schema.toml. The read cache is keyed by it."""
    return hashlib.sha256(SCHEMA_TOML.read_bytes()).hexdigest()[:16]


def cache_path(schema: str) -> Path:
    return CALLS / f"{schema}.jsonl"
