import test from "node:test";
import assert from "node:assert/strict";
import { browserReadPage, browserReadPageTools } from "../src/browser-tools.js";
import { getAvailableTools } from "../src/index.js";

test("Browser Run tool is hidden until a Browser binding exists", () => {
  assert.equal(getAvailableTools({}).some(tool => tool.name === "browser_read_page"), false);
  assert.equal(getAvailableTools({ BROWSER: { script() {} } }).some(tool => tool.name === "browser_read_page"), true);
  assert.equal(browserReadPageTools[0].name, "browser_read_page");
});

test("browserReadPage rejects non-HTTPS and private/local destinations before launching a browser", async () => {
  let calls = 0;
  const env = { BROWSER: { script: async () => { calls++; } } };
  await assert.rejects(() => browserReadPage({ url: "http://example.com" }, env), /public_https/);
  await assert.rejects(() => browserReadPage({ url: "https://127.0.0.1" }, env), /private_host_blocked/);
  await assert.rejects(() => browserReadPage({ url: "https://192.168.1.1" }, env), /private_host_blocked/);
  await assert.rejects(() => browserReadPage({ url: "https://metadata.google.internal" }, env), /private_host_blocked/);
  assert.equal(calls, 0);
});

test("browserReadPage uses the managed Playwright runner and closes the short-lived session", async () => {
  let scriptCode = "";
  let scriptOptions;
  let closedSession = "";
  const env = {
    BROWSER: {
      async script(code, options) {
        scriptCode = code;
        scriptOptions = options;
        return new Response(JSON.stringify({
          success: true,
          result: {
            title: "Example Domain",
            url: "https://example.com/",
            http_status: 200,
            text: "Example content",
            links: [{ text: "More", url: "https://example.com/more" }],
          },
        }), {
          status: 200,
          headers: { "Content-Type": "application/json", "cf-browser-session-id": "session-123" },
        });
      },
      async closeSession(id) { closedSession = id; },
    },
  };
  const result = await browserReadPage({ url: "https://example.com", max_chars: 1200 }, env);
  assert.equal(result.status, "ok");
  assert.equal(result.execution_mode, "read-only");
  assert.equal(result.title, "Example Domain");
  assert.equal(result.http_status, 200);
  assert.match(scriptCode, /page\.goto/);
  assert.match(scriptCode, /page\.route/);
  assert.match(scriptCode, /https:\/\/example\.com/);
  assert.equal(scriptOptions.library, "playwright");
  assert.equal(scriptOptions.timeout, 20_000);
  assert.equal(closedSession, "session-123");
});

test("browserReadPage fails closed when Browser Run is not configured", async () => {
  await assert.rejects(() => browserReadPage({ url: "https://example.com" }, {}), /browser_binding_not_configured/);
});
