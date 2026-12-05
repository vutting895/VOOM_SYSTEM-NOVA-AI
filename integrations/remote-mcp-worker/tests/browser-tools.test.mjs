import test from "node:test";
import assert from "node:assert/strict";
import { browserReadPage, browserReadPageTools } from "../src/browser-tools.js";
import { getAvailableTools } from "../src/index.js";

test("Browser Run Quick Action tool is hidden until a Browser binding exists", () => {
  assert.equal(getAvailableTools({}).some(tool => tool.name === "browser_read_page"), false);
  assert.equal(getAvailableTools({ BROWSER: { quickAction() {} } }).some(tool => tool.name === "browser_read_page"), true);
  assert.equal(browserReadPageTools[0].name, "browser_read_page");
  assert.match(browserReadPageTools[0].description, /not an interactive Playwright session/);
});

test("browserReadPage rejects non-HTTPS and private/local destinations before launching Quick Actions", async () => {
  let calls = 0;
  const env = { BROWSER: { quickAction: async () => { calls++; } } };
  await assert.rejects(() => browserReadPage({ url: "http://example.com" }, env), /public_https/);
  await assert.rejects(() => browserReadPage({ url: "https://127.0.0.1" }, env), /private_host_blocked/);
  await assert.rejects(() => browserReadPage({ url: "https://192.168.1.1" }, env), /private_host_blocked/);
  await assert.rejects(() => browserReadPage({ url: "https://metadata.google.internal" }, env), /private_host_blocked/);
  assert.equal(calls, 0);
});

test("browserReadPage uses the supported Markdown Quick Action and bounds output", async () => {
  let action = "";
  let options;
  const env = {
    BROWSER: {
      async quickAction(name, args) {
        action = name;
        options = args;
        return new Response(JSON.stringify({ success: true, result: "# Example Domain\n\n" + "x".repeat(1500) }), {
          status: 200,
          headers: { "Content-Type": "application/json" },
        });
      },
    },
  };
  const result = await browserReadPage({ url: "https://example.com", max_chars: 1200 }, env);
  assert.equal(action, "markdown");
  assert.deepEqual(options, { url: "https://example.com/" });
  assert.equal(result.status, "ok");
  assert.equal(result.execution_mode, "read-only");
  assert.equal(result.browser, "Cloudflare Browser Run Quick Actions");
  assert.equal(result.markdown.length, 1200);
  assert.equal(result.truncated, true);
});

test("browserReadPage reports quota exhaustion and invalid responses", async () => {
  await assert.rejects(() => browserReadPage({ url: "https://example.com" }, {
    BROWSER: { quickAction: async () => new Response("quota", { status: 429 }) },
  }), /quota_or_rate_limit/);
  await assert.rejects(() => browserReadPage({ url: "https://example.com" }, {
    BROWSER: { quickAction: async () => new Response(JSON.stringify({ success: false }), { status: 200 }) },
  }), /result_invalid/);
});

test("browserReadPage fails closed when Browser Run is not configured", async () => {
  await assert.rejects(() => browserReadPage({ url: "https://example.com" }, {}), /browser_binding_not_configured/);
});
