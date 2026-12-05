import { env } from "cloudflare:workers";
import { createMcpAgent } from "@cloudflare/playwright-mcp";

export const PlaywrightMCP = createMcpAgent(env.BROWSER, { imageResponses: "allow" });

export function isAuthorized(request, expectedToken) {
  if (typeof expectedToken !== "string" || expectedToken.length < 32) return false;
  const authorization = request.headers.get("Authorization") || "";
  const match = authorization.match(/^Bearer\s+(.+)$/i);
  if (!match) return false;
  const actual = new TextEncoder().encode(match[1]);
  const expected = new TextEncoder().encode(expectedToken);
  if (actual.length !== expected.length) return false;
  let mismatch = 0;
  for (let i = 0; i < expected.length; i++) mismatch |= actual[i] ^ expected[i];
  return mismatch === 0;
}

export default {
  fetch(request, runtimeEnv, ctx) {
    const { pathname } = new URL(request.url);
    if (pathname !== "/mcp" && pathname !== "/sse" && pathname !== "/sse/message") {
      return new Response("Not Found", { status: 404 });
    }
    if (!runtimeEnv.BROWSER_MCP_TOKEN || runtimeEnv.BROWSER_MCP_TOKEN.length < 32) {
      return new Response("Browser MCP is not configured", { status: 503 });
    }
    if (!isAuthorized(request, runtimeEnv.BROWSER_MCP_TOKEN)) {
      return new Response("Unauthorized", {
        status: 401,
        headers: { "WWW-Authenticate": "Bearer", "Cache-Control": "no-store" },
      });
    }
    if (pathname === "/mcp") return PlaywrightMCP.serve("/mcp").fetch(request, runtimeEnv, ctx);
    return PlaywrightMCP.serveSSE("/sse").fetch(request, runtimeEnv, ctx);
  },
};
