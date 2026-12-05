# VOOM Cloud Playwright MCP (Staging)

This directory packages Cloudflare's official `@cloudflare/playwright-mcp` integration with Browser Run. It reuses the maintained Cloudflare implementation; it does not run Playwright or Chromium on the Windows client.

## Endpoint

- Streamable HTTP: `https://voom-playwright-mcp-staging.<account-subdomain>.workers.dev/mcp`
- Legacy SSE: `https://voom-playwright-mcp-staging.<account-subdomain>.workers.dev/sse`

## Staging-only security

- Worker name is hard-coded to `voom-playwright-mcp-staging`; no production route or domain is configured.
- Set a random `BROWSER_MCP_TOKEN` secret (at least 32 characters) in the Cloudflare Worker. Clients must send it as an HTTP Bearer token.
- Do not put the token in Git, prompts, chat messages, or logs.
- Only the MCP transport paths are exposed. Requests without the token are rejected before the MCP server is invoked.

## Deployment gate

No deployment is performed by CI. Deploy only after an explicit staging approval using Wrangler with this directory's config. Do not deploy this Worker to a production name or route.

## Free-tier constraint

Cloudflare Workers Free Browser Run is limited to 10 browser minutes per day, up to 3 concurrent browser sessions, and one new session every 20 seconds. This is suitable for limited testing, not continuous heavy automation. See https://developers.cloudflare.com/browser-run/limits/.
