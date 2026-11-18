"""The static project site (docs/index.html, served by GitHub Pages): no scripts, no external
resources, honest status."""
from html.parser import HTMLParser
from pathlib import Path

DOCS = Path(__file__).resolve().parent.parent / "docs"
PAGE = (DOCS / "index.html").read_text(encoding="utf-8")
REPO = "https://github.com/abrehmanmiqbal/RegressAgent"


class _Audit(HTMLParser):
    def __init__(self):
        super().__init__()
        self.problems, self.links = [], []

    def handle_starttag(self, tag, attrs):
        if tag == "script":
            if dict(attrs).get("src") != "demo.js":
                self.problems.append("script other than demo.js")
        elif tag in ("iframe", "object", "embed", "form"):
            self.problems.append(tag)
        for key, value in attrs:
            if key.startswith("on") or key == "style":
                self.problems.append(f"{tag}[{key}]")
            if key in ("src", "href") and value:
                self.links.append((tag, value))


def test_site_files_exist():
    assert (DOCS / "site.css").is_file() and (DOCS / ".nojekyll").is_file() and (DOCS / "demo.js").is_file()


def test_only_demo_js_no_forms_inline_styles_or_third_party_resources():
    audit = _Audit()
    audit.feed(PAGE)
    assert audit.problems == []
    for tag, link in audit.links:
        local = link.startswith(("#", "site.css", "demo.js"))
        repo = link == REPO or link.startswith(REPO + "/")
        assert local or repo, f"unexpected link: {link}"
        if tag in ("link", "img", "source"):
            assert local, f"external resource: {link}"


def test_the_site_is_honest():
    lowered = PAGE.lower()
    assert "alpha" in lowered and "not on pypi" in lowered
    assert "pip install regressagent" not in lowered  # that does not work yet
    assert 'id="status"' not in PAGE and "honest status" not in lowered  # the owner chose not to show this section
    assert "not a sandbox" in lowered  # Tier A is not oversold
    assert "regressed" in PAGE and "tool_order" in PAGE  # the real captured output is shown


# ---------------------------------------------------------------- the interactive replay demo
import json
import re

import pytest

DEMO_JS = (DOCS / "demo.js").read_text(encoding="utf-8")


def test_demo_page_has_its_controls_and_says_it_is_a_recording():
    for element_id in ("demo-good", "demo-bad", "demo-compare", "demo-reset", "demo-out", "copy-install"):
        assert f'id="{element_id}"' in PAGE
    assert "recorded" in PAGE.lower()


@pytest.mark.parametrize(
    "forbidden",
    ["innerHTML", "outerHTML", "eval(", "new Function", "fetch(", "XMLHttpRequest", "localStorage",
     "sessionStorage", "document.write", "document.cookie", "http://", "https://", "WebSocket"],
)  # fmt: skip
def test_demo_js_is_inert(forbidden):
    assert forbidden not in DEMO_JS


def test_the_recorded_demo_data_matches_what_the_real_code_produces_today():
    from regressagent.cli import load_case_file
    from regressagent.comparison import compare_runs
    from regressagent.regression import RegressionEngine
    from regressagent.runner import RUNNERS
    from regressagent.storage import Repository

    recorded = json.loads(re.search(r"const DEMO = (\{.*?\n\});", DEMO_JS, re.DOTALL).group(1))
    request = {"action": "support", "order_id": "A-100"}
    case = load_case_file(str(DOCS.parent / "examples" / "cases" / "support.json"))
    results = {name: RegressionEngine(RUNNERS[name]()).run_case(case) for name in ("local", "local-legacy")}
    assert recorded["request"] == request and recorded["caseId"] == case.case_id
    assert recorded["good"]["output"] == RUNNERS["local"]().run(request)
    assert recorded["bad"]["output"] == RUNNERS["local-legacy"]().run(request)
    assert recorded["good"]["passed"] is results["local"].passed
    assert recorded["bad"]["passed"] is results["local-legacy"].passed
    assert (recorded["good"]["exit"], recorded["bad"]["exit"]) == (0, 1)
    with Repository() as repo:
        repo.save_case(case)
        ids = [repo.record_run(case, results[n], label=n, runner_name=n) for n in ("local", "local-legacy")]
        comparison = compare_runs(repo.get_run(ids[0]), repo.get_run(ids[1]))
    assert recorded["compare"]["verdict"] == comparison.verdict.value
    assert recorded["compare"]["diffs"] == [{"path": d.path, "operator": d.operator, "change": d.change} for d in comparison.diffs]
