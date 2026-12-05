import { env } from "cloudflare:workers";
import { createMcpAgent } from "@cloudflare/playwright-mcp";
import { isAuthorized } from "./auth.js";

export const PlaywrightMCP = createMcpAgent(env.BROWSER, { imageResponses: "allow" });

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
