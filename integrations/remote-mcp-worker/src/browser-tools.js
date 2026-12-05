export const browserReadPageTools = [
  {
    name: "browser_read_page",
    description: "Use Cloudflare Browser Run's managed Playwright runner to read a public HTTPS page. Navigates and extracts title, visible text, and links only; no clicks, form submissions, downloads, or writes.",
    inputSchema: {
      type: "object",
      properties: {
        url: { type: "string", format: "uri", maxLength: 2048 },
        max_chars: { type: "integer", minimum: 500, maximum: 8000 },
      },
      required: ["url"],
      additionalProperties: false,
    },
  },
];

function safePublicUrl(value) {
  let url;
  try { url = new URL(String(value || "")); } catch { throw new Error("invalid_browser_url"); }
  if (url.protocol !== "https:" || url.username || url.password || (url.port && url.port !== "443")) {
    throw new Error("browser_url_must_be_public_https");
  }
  const host = url.hostname.toLowerCase().replace(/^\[|\]$/g, "");
  if (
    host === "localhost" ||
    host.endsWith(".localhost") ||
    host.endsWith(".local") ||
    host.endsWith(".internal") ||
    host === "metadata.google.internal" ||
    host === "metadata" ||
    host.includes(":")
  ) {
    throw new Error("browser_private_host_blocked");
  }
  const octets = host.split(".");
  if (octets.length === 4 && octets.every(part => /^\d+$/.test(part))) {
    const [a, b, c, d] = octets.map(Number);
    if (octets.some(part => Number(part) > 255)) throw new Error("invalid_browser_url");
    const privateAddress =
      a === 0 || a === 10 || a === 127 || a >= 224 ||
      (a === 169 && b === 254) ||
      (a === 172 && b >= 16 && b <= 31) ||
      (a === 192 && b === 168) ||
      (a === 100 && b >= 64 && b <= 127) ||
      (a === 192 && b === 0) ||
      (a === 198 && (b === 18 || b === 19)) ||
      (a === 198 && b === 51 && c === 100) ||
      (a === 203 && b === 0 && c === 113) ||
      (a === 255 && b === 255 && c === 255 && d === 255);
    if (privateAddress) throw new Error("browser_private_host_blocked");
  }
  return url.toString();
}

export async function browserReadPage(args, env) {
  if (!env.BROWSER || typeof env.BROWSER.script !== "function") {
    throw new Error("browser_binding_not_configured");
  }
  const url = safePublicUrl(args?.url);
  const maxChars = Math.min(8000, Math.max(500, Number(args?.max_chars) || 4000));
  const code = [
    "async ({ page }) => {",
    "  const targetUrl = " + JSON.stringify(url) + ";",
    "  const maxChars = " + maxChars + ";",
    "  const safeRequest = (raw) => {",
    "    try {",
    "      const u = new URL(raw);",
    "      const h = u.hostname.toLowerCase().replace(/^\\\\[|\\\\]$/g, '');",
    "      if (u.protocol !== 'https:' || (u.port && u.port !== '443')) return false;",
    "      if (h === 'localhost' || h.endsWith('.localhost') || h.endsWith('.local') || h.endsWith('.internal') || h === 'metadata' || h === 'metadata.google.internal' || h.includes(':')) return false;",
    "      const p = h.split('.');",
    "      if (p.length === 4 && p.every(x => /^\\\\d+$/.test(x))) {",
    "        const [a,b,c,d] = p.map(Number);",
    "        if ([a,b,c,d].some(x => x > 255)) return false;",
    "        if (a === 0 || a === 10 || a === 127 || a >= 224 || (a === 169 && b === 254) || (a === 172 && b >= 16 && b <= 31) || (a === 192 && b === 168) || (a === 100 && b >= 64 && b <= 127) || (a === 192 && b === 0) || (a === 198 && (b === 18 || b === 19)) || (a === 198 && b === 51 && c === 100) || (a === 203 && b === 0 && c === 113) || (a === 255 && b === 255 && c === 255 && d === 255)) return false;",
    "      }",
    "      return true;",
    "    } catch { return false; }",
    "  };",
    "  await page.route('**/*', async route => safeRequest(route.request().url()) ? route.continue() : route.abort());",
    "  const response = await page.goto(targetUrl, { waitUntil: 'domcontentloaded', timeout: 15000 });",
    "  const title = await page.title();",
    "  const finalUrl = page.url();",
    "  const text = await page.locator('body').innerText({ timeout: 8000 }).catch(() => '');",
    "  const links = await page.locator('a[href]').evaluateAll(nodes => nodes.slice(0, 25).map(a => ({ text: (a.innerText || a.getAttribute('aria-label') || '').trim().slice(0, 120), url: a.href })).filter(x => x.url.startsWith('https://')));",
    "  return { title, url: finalUrl, http_status: response ? response.status() : null, text: String(text).slice(0, maxChars), links };",
    "}",
  ].join("\n");

  const response = await env.BROWSER.script(code, {
    library: "playwright",
    keepAlive: 30_000,
    timeout: 20_000,
  });
  const sessionId = response.headers.get("cf-browser-session-id");
  try {
    if (!response.ok) {
      if (response.status === 429) throw new Error("browser_free_quota_or_rate_limit_reached");
      throw new Error("browser_run_request_failed");
    }
    const payload = await response.json();
    if (!payload?.success || !payload.result) throw new Error("browser_run_result_invalid");
    return {
      status: "ok",
      execution_mode: "read-only",
      browser: "Cloudflare Browser Run / Playwright",
      ...payload.result,
    };
  } finally {
    if (sessionId && typeof env.BROWSER.closeSession === "function") {
      try { await env.BROWSER.closeSession(sessionId); } catch {}
    }
  }
}
