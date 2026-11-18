"use strict";
// Replay of a RECORDED run of the bundled demo (examples/cases/support.json). Nothing is executed here:
// the data below was produced by the real runners and is checked against them by tests/test_site.py.
const DEMO = {
  "caseId": "support-order",
  "request": {
    "action": "support",
    "order_id": "A-100"
  },
  "good": {
    "output": {
      "message": "Your order A-100 is on its way.",
      "action": "support",
      "steps": [
        {
          "tool": "lookup_order",
          "arguments": {
            "order_id": "A-100"
          },
          "result": {
            "status": "shipped"
          }
        },
        {
          "tool": "send_reply",
          "arguments": {
            "order_id": "A-100",
            "template": "shipping_update"
          }
        }
      ]
    },
    "passed": true,
    "exit": 0
  },
  "bad": {
    "output": {
      "message": "Your order A-100 is on its way.",
      "action": "support",
      "steps": [
        {
          "tool": "send_reply",
          "arguments": {
            "order_id": "A-100",
            "template": "shipping_update"
          }
        }
      ]
    },
    "passed": false,
    "exit": 1
  },
  "compare": {
    "verdict": "regressed",
    "diffs": [
      {
        "path": "message",
        "operator": "equals",
        "change": "still_passing"
      },
      {
        "path": "steps",
        "operator": "tool_called",
        "change": "regressed"
      },
      {
        "path": "steps",
        "operator": "tool_not_called",
        "change": "still_passing"
      },
      {
        "path": "steps",
        "operator": "tool_order",
        "change": "regressed"
      },
      {
        "path": "steps.0.arguments.order_id",
        "operator": "equals",
        "change": "still_passing"
      }
    ]
  }
};

(() => {
  const $ = (id) => document.getElementById(id);
  const out = $("demo-out");
  const btn = { good: $("demo-good"), bad: $("demo-bad"), cmp: $("demo-compare"), reset: $("demo-reset") };
  if (!out || !btn.good || !btn.bad || !btn.cmp || !btn.reset) return;
  const START = "Press step 1 to start.";

  const args = (a) => Object.entries(a).map(([k, v]) => k + "=" + v).join(", ");
  const calls = (output) => output.steps.map((s) => s.tool + "(" + args(s.arguments) + ")").join(" -> ");
  const add = (text) => { out.textContent += text + "\n"; };
  const state = (good, bad, cmp) => { btn.good.disabled = !good; btn.bad.disabled = !bad; btn.cmp.disabled = !cmp; };

  function runBlock(command, who, run) {
    add("$ " + command + "   (" + who + ")");
    add('agent said:  "' + run.output.message + '"');
    add("tool calls:  " + calls(run.output));
    add("result:      " + (run.passed ? "PASSED" : "FAILED") + " (exit " + run.exit + ")");
  }

  btn.good.addEventListener("click", () => {
    out.textContent = "";
    runBlock("regressagent run " + DEMO.caseId + " --label before --runner local", "the good agent", DEMO.good);
    state(false, true, false);
  });
  btn.bad.addEventListener("click", () => {
    add("");
    runBlock("regressagent run " + DEMO.caseId + " --label after --runner local-legacy", "the changed agent", DEMO.bad);
    add("note:        same words, but the order lookup call is missing");
    state(false, false, true);
  });
  btn.cmp.addEventListener("click", () => {
    add("");
    add("$ regressagent compare 1 2");
    add("verdict: " + DEMO.compare.verdict);
    for (const d of DEMO.compare.diffs) add("  " + d.path.padEnd(28) + d.operator.padEnd(17) + d.change);
    add("");
    add("The message still passes, but the tool-call assertions regressed.");
    state(false, false, false);
  });
  btn.reset.addEventListener("click", () => { out.textContent = START; state(true, false, false); });
  out.textContent = START;
  state(true, false, false);
  btn.good.dataset.ready = "1";

  const copy = $("copy-install");
  if (copy) {
    const status = $("copy-status");
    copy.addEventListener("click", async () => {
      const text = $("install-commands").textContent;
      try {
        await navigator.clipboard.writeText(text);
        status.textContent = "Copied. Paste it into a terminal.";
      } catch (err) {
        status.textContent = "Copy is not available here: select the text above and copy it.";
      }
    });
    copy.dataset.ready = "1";
  }
})();
