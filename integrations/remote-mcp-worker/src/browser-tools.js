export const browserReadPageTools = [
  {
    name: "browser_read_page",
    description: "Use Cloudflare Browser Run Quick Actions to extract a public HTTPS webpage as Markdown. Read-only content extraction; no clicks, form submissions, downloads, or writes. This is not an interactive Playwright session.",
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
  if (!env.BROWSER || typeof env.BROWSER.quickAction !== "function") {
    throw new Error("browser_binding_not_configured");
  }
  const url = safePublicUrl(args?.url);
  const maxChars = Math.min(8000, Math.max(500, Number(args?.max_chars) || 4000));
  const response = await env.BROWSER.quickAction("markdown", { url });
  if (!response?.ok) {
    if (response?.status === 429) throw new Error("browser_free_quota_or_rate_limit_reached");
    throw new Error("browser_run_quick_action_failed");
  }
  const payload = await response.json();
  if (!payload?.success || typeof payload.result !== "string") {
    throw new Error("browser_run_result_invalid");
  }
  return {
    status: "ok",
    execution_mode: "read-only",
    browser: "Cloudflare Browser Run Quick Actions",
    url,
    markdown: payload.result.slice(0, maxChars),
    truncated: payload.result.length > maxChars,
  };
}
