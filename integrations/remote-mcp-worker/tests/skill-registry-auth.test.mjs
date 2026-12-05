import test from "node:test";
import assert from "node:assert/strict";
import worker from "../src/index.js";

const ENDPOINT = "https://voom-system-mcp.test/mcp";
const ENV = {
  SUPABASE_URL: "https://test.supabase.invalid",
  SUPABASE_PUBLISHABLE_KEY: "test-publishable-key"
};

function toolRequest(name, args = {}, token = "test-user-token") {
  const headers = {
    "Content-Type": "application/json",
    Accept: "application/json, text/event-stream"
  };
  if (token) headers.Authorization = `Bearer ${token}`;
  return new Request(ENDPOINT, {
    method: "POST",
    headers,
    body: JSON.stringify({
      jsonrpc: "2.0",
      id: 1,
      method: "tools/call",
      params: { name, arguments: args }
    })
  });
}

async function withSupabaseAuth(responseFactory, run) {
  const originalFetch = globalThis.fetch;
  globalThis.fetch = async (input, init) => {
    const url = new URL(typeof input === "string" ? input : input.url);
    assert.equal(url.origin, ENV.SUPABASE_URL);
    assert.equal(url.pathname, "/auth/v1/user");
    return responseFactory(new Headers(init?.headers));
  };
  try {
    await run();
  } finally {
    globalThis.fetch = originalFetch;
  }
}

test("authenticated MCP skill listing returns metadata only", async () => {
  await withSupabaseAuth((headers) => {
    assert.equal(headers.get("authorization"), "Bearer test-user-token");
    return new Response(JSON.stringify({ id: "skill-catalog-user" }), {
      status: 200,
      headers: { "Content-Type": "application/json" }
    });
  }, async () => {
    const response = await worker.fetch(
      toolRequest("list_nova_skills", { domain: "trading_research" }),
      ENV
    );
    assert.equal(response.status, 200);
    const payload = await response.json();
    assert.equal(payload.result.isError, false);
    const result = JSON.parse(payload.result.content[0].text);
    assert.equal(result.count, 3);
    assert.ok(result.skills.every((skill) => skill.executionEnabled === false));
    assert.equal(result.policy.executionEnabled, false);
  });
});

test("unauthenticated or expired sessions cannot call MCP skill tools", async () => {
  await withSupabaseAuth((headers) => {
    assert.equal(headers.get("authorization"), "Bearer expired-token");
    return new Response(JSON.stringify({ message: "invalid token" }), {
      status: 401,
      headers: { "Content-Type": "application/json" }
    });
  }, async () => {
    const response = await worker.fetch(
      toolRequest("list_nova_skills", {}, "expired-token"),
      ENV
    );
    assert.equal(response.status, 401);
    assert.deepEqual(await response.json(), { error: "unauthorized" });
  });

  const response = await worker.fetch(toolRequest("list_nova_skills", {}, null), ENV);
  assert.equal(response.status, 401);
  assert.deepEqual(await response.json(), { error: "unauthorized" });
});

test("authenticated MCP skill lookup rejects invalid IDs as tool errors", async () => {
  await withSupabaseAuth(() => new Response(JSON.stringify({ id: "skill-catalog-user" }), {
    status: 200,
    headers: { "Content-Type": "application/json" }
  }), async () => {
    const response = await worker.fetch(
      toolRequest("get_nova_skill", { skill_id: "../secrets" }),
      ENV
    );
    assert.equal(response.status, 200);
    const payload = await response.json();
    assert.equal(payload.result.isError, true);
    assert.match(payload.result.content[0].text, /nova_skill_id_invalid/);
  });
});


function toolsListRequest(token = "test-user-token") {
  return new Request(ENDPOINT, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Accept: "application/json, text/event-stream",
      "MCP-Protocol-Version": "2025-03-26",
      Authorization: "Bearer " + token,
    },
    body: JSON.stringify({ jsonrpc: "2.0", id: 2, method: "tools/list", params: {} }),
  });
}

test("Marketing skill tools are hidden until the GitHub read-only secret exists", async () => {
  await withSupabaseAuth(() => new Response(JSON.stringify({ id: "skill-catalog-user" }), {
    status: 200,
    headers: { "Content-Type": "application/json" }
  }), async () => {
    const withoutSecret = await worker.fetch(toolsListRequest(), ENV);
    const withoutPayload = await withoutSecret.json();
    assert.equal(withoutPayload.result.tools.some(tool => tool.name === "list_marketing_skills"), false);

    const withSecret = await worker.fetch(toolsListRequest(), { ...ENV, GITHUB_READ_TOKEN: "test-read-only-token" });
    const withPayload = await withSecret.json();
    const names = withPayload.result.tools.map(tool => tool.name);
    assert.ok(names.includes("list_marketing_skills"));
    assert.ok(names.includes("get_marketing_skill"));
    assert.ok(names.includes("get_marketing_skill_file"));
  });
});

test("Marketing skill listing uses the private repository token and returns metadata only", async () => {
  const originalFetch = globalThis.fetch;
  const manifest = {
    snapshot_date: "2026-12-05",
    skill_count: 1,
    file_count: 1,
    skills: ["humanizer"],
    files: [{ path: "humanizer/SKILL.md", size_bytes: 18 }],
  };
  globalThis.fetch = async (input, init) => {
    const url = new URL(typeof input === "string" ? input : input.url);
    if (url.origin === ENV.SUPABASE_URL) {
      assert.equal(url.pathname, "/auth/v1/user");
      return new Response(JSON.stringify({ id: "skill-catalog-user" }), { status: 200 });
    }
    assert.equal(url.origin, "https://api.github.com");
    assert.equal(init.headers.Authorization, "Bearer test-read-only-token");
    assert.match(url.pathname, /VOOM_AUTONOMOUS_MARKETING\/contents\/skills\/manifest\.json$/);
    return new Response(JSON.stringify({
      encoding: "base64",
      content: Buffer.from(JSON.stringify(manifest), "utf8").toString("base64"),
    }), { status: 200, headers: { "Content-Type": "application/json" } });
  };
  try {
    const response = await worker.fetch(toolRequest("list_marketing_skills"), {
      ...ENV,
      GITHUB_READ_TOKEN: "test-read-only-token",
      GITHUB_SKILLS_REF: "feature/cloud-skills-registry-20261205",
    });
    assert.equal(response.status, 200);
    const payload = await response.json();
    assert.equal(payload.result.isError, false);
    const result = JSON.parse(payload.result.content[0].text);
    assert.deepEqual(result.skills, ["humanizer"]);
    assert.equal(result.execution_enabled, false);
  } finally {
    globalThis.fetch = originalFetch;
  }
});
