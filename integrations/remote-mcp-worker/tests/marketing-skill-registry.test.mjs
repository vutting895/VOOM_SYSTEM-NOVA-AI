import test from "node:test";
import assert from "node:assert/strict";
import { listMarketingSkills, getMarketingSkill, getMarketingSkillFile } from "../src/marketing-skill-registry.js";
import { getAvailableTools } from "../src/index.js";

const env = {
  GITHUB_READ_TOKEN: "test-read-only-token",
  GITHUB_SKILLS_REF: "feature/cloud-skills-registry-20261205",
};
const manifest = {
  snapshot_date: "2026-12-05",
  skill_count: 1,
  file_count: 2,
  skills: ["humanizer"],
  files: [
    { path: "humanizer/SKILL.md", size_bytes: 28 },
    { path: "humanizer/README.md", size_bytes: 22 },
  ],
};
function apiFile(text) {
  return { encoding: "base64", content: Buffer.from(text, "utf8").toString("base64") };
}

test("marketing MCP tools are hidden until a read-only GitHub token is configured", () => {
  const withoutToken = getAvailableTools({});
  const withToken = getAvailableTools({ GITHUB_READ_TOKEN: "configured" });
  assert.equal(withoutToken.some(tool => tool.name === "list_marketing_skills"), false);
  assert.equal(withToken.some(tool => tool.name === "list_marketing_skills"), true);
  assert.equal(withToken.some(tool => tool.name === "get_marketing_skill"), true);
  assert.equal(withToken.some(tool => tool.name === "get_marketing_skill_file"), true);
});

test("listMarketingSkills reads the private manifest without exposing file contents", async () => {
  const oldFetch = globalThis.fetch;
  let requestedUrl = "";
  globalThis.fetch = async (url, options) => {
    requestedUrl = String(url);
    assert.equal(options.headers.Authorization, "Bearer test-read-only-token");
    assert.equal(options.headers["X-GitHub-Api-Version"], "2022-11-28");
    return new Response(JSON.stringify(apiFile(JSON.stringify(manifest))), {
      status: 200,
      headers: { "Content-Type": "application/json" },
    });
  };
  try {
    const result = await listMarketingSkills(env);
    assert.equal(result.status, "ok");
    assert.equal(result.skill_count, 1);
    assert.deepEqual(result.skills, ["humanizer"]);
    assert.equal(result.execution_enabled, false);
    assert.match(requestedUrl, /ref=feature%2Fcloud-skills-registry-20261205/);
  } finally {
    globalThis.fetch = oldFetch;
  }
});

test("getMarketingSkill retrieves only the manifest-listed SKILL.md entry point", async () => {
  const oldFetch = globalThis.fetch;
  const requested = [];
  globalThis.fetch = async url => {
    const target = String(url);
    requested.push(target);
    if (target.includes("manifest.json")) {
      return new Response(JSON.stringify(apiFile(JSON.stringify(manifest))), { status: 200 });
    }
    if (target.includes("humanizer/SKILL.md")) {
      return new Response(JSON.stringify(apiFile("# Humanizer skill instructions")), { status: 200 });
    }
    throw new Error("Unexpected GitHub file request");
  };
  try {
    const result = await getMarketingSkill("humanizer", env);
    assert.equal(result.skill_name, "humanizer");
    assert.match(result.content, /Humanizer skill instructions/);
    assert.equal(result.execution_enabled, false);
    assert.equal(requested.length, 2);
  } finally {
    globalThis.fetch = oldFetch;
  }
});

test("getMarketingSkillFile rejects traversal and unlisted paths", async () => {
  await assert.rejects(() => getMarketingSkillFile("humanizer", "../README.md", env), /invalid_marketing_skill_file_path/);
  const oldFetch = globalThis.fetch;
  globalThis.fetch = async () => new Response(JSON.stringify(apiFile(JSON.stringify(manifest))), { status: 200 });
  try {
    await assert.rejects(() => getMarketingSkillFile("humanizer", "scripts/unknown.mjs", env), /marketing_skill_file_not_found/);
  } finally {
    globalThis.fetch = oldFetch;
  }
});

test("marketing skill retrieval fails closed without a GitHub read token", async () => {
  await assert.rejects(() => listMarketingSkills({}), /marketing_skill_repository_not_configured/);
});
