// The project site's interactive replay demo (docs/index.html + docs/demo.js) in jsdom.
import test from "node:test";
import assert from "node:assert/strict";
import { JSDOM } from "jsdom";

const file = process.env.SITE_FILE;

async function open() {
  return JSDOM.fromFile(file, {
    runScripts: "dangerously",
    resources: "usable",
    pretendToBeVisual: true,
    beforeParse(window) {
      window.__copied = [];
      Object.defineProperty(window.navigator, "clipboard", { value: { writeText: async (t) => { window.__copied.push(t); } } });
    },
  });
}
async function until(fn, what, ms = 5000) {
  const start = Date.now();
  while (Date.now() - start < ms) { try { const v = fn(); if (v) return v; } catch (err) { /* retry */ } await new Promise((r) => setTimeout(r, 20)); }
  throw new Error("timed out waiting for: " + what);
}
const $ = (dom, id) => dom.window.document.getElementById(id);
const click = (dom, id) => $(dom, id).dispatchEvent(new dom.window.Event("click", { bubbles: true }));
const out = (dom) => $(dom, "demo-out").textContent;

test("the replay demo walks through good run, changed agent and compare", async () => {
  const dom = await open();
  await until(() => $(dom, "demo-good") && $(dom, "demo-good").dataset.ready === "1", "demo script ready");
  assert.equal($(dom, "demo-bad").disabled, true);
  assert.equal($(dom, "demo-compare").disabled, true);
  click(dom, "demo-good");
  assert.ok(out(dom).includes("lookup_order") && out(dom).includes("PASSED") && out(dom).includes("exit 0"));
  assert.equal($(dom, "demo-good").disabled, true);
  assert.equal($(dom, "demo-bad").disabled, false);
  click(dom, "demo-bad");
  assert.ok(out(dom).includes("FAILED") && out(dom).includes("exit 1"));
  const badPart = out(dom).split("changed agent")[1];
  assert.ok(badPart.includes("send_reply") && !badPart.includes("lookup_order"), "the changed agent skips the lookup");
  assert.equal($(dom, "demo-compare").disabled, false);
  click(dom, "demo-compare");
  assert.ok(out(dom).includes("verdict: regressed"));
  assert.ok(/steps\s+tool_order\s+regressed/.test(out(dom)));
  assert.ok(/message\s+equals\s+still_passing/.test(out(dom)));
  click(dom, "demo-reset");
  assert.ok(!out(dom).includes("regressed"));
  assert.equal($(dom, "demo-good").disabled, false);
  assert.equal($(dom, "demo-bad").disabled, true);
});

test("the install commands can be copied", async () => {
  const dom = await open();
  await until(() => $(dom, "copy-install").dataset.ready === "1", "copy button ready");
  click(dom, "copy-install");
  await until(() => dom.window.__copied.length === 1, "clipboard write");
  assert.ok(dom.window.__copied[0].includes("git clone") && dom.window.__copied[0].includes("regressagent demo"));
  await until(() => $(dom, "copy-status").textContent.toLowerCase().includes("copied"), "copied message");
});

test("page content never executes from data: all output is text", async () => {
  const dom = await open();
  await until(() => $(dom, "demo-good").dataset.ready === "1", "ready");
  click(dom, "demo-good");
  assert.equal(dom.window.document.querySelectorAll("#demo-out img, #demo-out script").length, 0);
});
