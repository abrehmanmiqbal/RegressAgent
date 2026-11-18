"""Runs ui-tests/site.test.mjs (the project site's replay demo in jsdom). Skipped without node/jsdom."""
import os
import shutil
import subprocess
from pathlib import Path

import pytest

ROOT = Path(__file__).resolve().parent.parent
UI_TESTS = ROOT / "ui-tests"

pytestmark = pytest.mark.skipif(
    shutil.which("node") is None or not (UI_TESTS / "node_modules" / "jsdom").is_dir(),
    reason="node or ui-tests/node_modules/jsdom missing",
)


def test_site_demo_in_jsdom():
    env = {**os.environ, "SITE_FILE": str(ROOT / "docs" / "index.html")}
    done = subprocess.run(["node", "--test", "site.test.mjs"], cwd=UI_TESTS, env=env, capture_output=True, text=True, timeout=120, check=False)
    assert done.returncode == 0, done.stdout[-3000:] + done.stderr[-1500:]
    assert "# fail 0" in done.stdout and "# pass 3" in done.stdout
