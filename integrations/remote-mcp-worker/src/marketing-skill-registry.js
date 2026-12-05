const REPOSITORY = "vutting895/VOOM_AUTONOMOUS_MARKETING";
const MAX_FILE_BYTES = 120_000;
const REF_PATTERN = /^[A-Za-z0-9._/-]{1,100}$/;
const SKILL_PATTERN = /^[a-z0-9][a-z0-9-]{0,63}$/;

export const marketingSkillTools = [
  {
    name: "list_marketing_skills",
    description: "List the existing VOOM Humanizer and Marketing skill packages from the private repository. Read-only inventory; no scripts are executed.",
    inputSchema: { type: "object", properties: {}, additionalProperties: false },
  },
  {
    name: "get_marketing_skill",
    description: "Read one existing skill's SKILL.md instructions from the private VOOM marketing repository. Returns source text only; it does not execute scripts.",
    inputSchema: {
      type: "object",
      properties: { skill_name: { type: "string", pattern: "^[a-z0-9][a-z0-9-]{0,63}$" } },
      required: ["skill_name"],
      additionalProperties: false,
    },
  },
  {
    name: "get_marketing_skill_file",
    description: "Read a manifest-listed supporting file from an existing skill package. Returns source text only; it never executes code.",
    inputSchema: {
      type: "object",
      properties: {
        skill_name: { type: "string", pattern: "^[a-z0-9][a-z0-9-]{0,63}$" },
        file_path: { type: "string", minLength: 1, maxLength: 180 },
      },
      required: ["skill_name", "file_path"],
      additionalProperties: false,
    },
  },
];

function assertConfigured(env) {
  if (!env.GITHUB_READ_TOKEN) throw new Error("marketing_skill_repository_not_configured");
  const ref = String(env.GITHUB_SKILLS_REF || "main").trim();
  if (!REF_PATTERN.test(ref) || ref.includes("..")) throw new Error("invalid_marketing_skill_ref");
  return ref;
}

async function readRepositoryFile(path, env) {
  const ref = assertConfigured(env);
  const encodedPath = path.split("/").map(encodeURIComponent).join("/");
  const url = "https://api.github.com/repos/" + REPOSITORY + "/contents/" + encodedPath + "?ref=" + encodeURIComponent(ref);
  const response = await fetch(url, {
    headers: {
      "Authorization": "Bearer " + env.GITHUB_READ_TOKEN,
      "Accept": "application/vnd.github+json",
      "X-GitHub-Api-Version": "2022-11-28",
      "User-Agent": "VOOM-Remote-MCP",
    },
    signal: AbortSignal.timeout(8_000),
    redirect: "error",
    cache: "no-store",
  });
  if (response.status === 404) throw new Error("marketing_skill_file_not_found");
  if (response.status === 401 || response.status === 403) throw new Error("marketing_skill_repository_auth_failed");
  if (!response.ok) throw new Error("marketing_skill_repository_unavailable");
  const payload = await response.json();
  if (payload.encoding !== "base64" || typeof payload.content !== "string") {
    throw new Error("marketing_skill_file_encoding_unsupported");
  }
  const binary = atob(payload.content.replace(/\s/g, ""));
  const bytes = Uint8Array.from(binary, character => character.charCodeAt(0));
  if (bytes.byteLength > MAX_FILE_BYTES) throw new Error("marketing_skill_file_too_large");
  return new TextDecoder().decode(bytes);
}

async function loadManifest(env) {
  const text = await readRepositoryFile("skills/manifest.json", env);
  let manifest;
  try { manifest = JSON.parse(text); } catch { throw new Error("marketing_skill_manifest_invalid"); }
  if (!Array.isArray(manifest.skills) || !Array.isArray(manifest.files)) {
    throw new Error("marketing_skill_manifest_invalid");
  }
  return manifest;
}

function validateSkillName(value) {
  const name = String(value || "").trim();
  if (!SKILL_PATTERN.test(name)) throw new Error("invalid_marketing_skill_name");
  return name;
}

export async function listMarketingSkills(env) {
  const manifest = await loadManifest(env);
  return {
    status: "ok",
    source: REPOSITORY,
    snapshot_date: manifest.snapshot_date || null,
    skill_count: manifest.skills.length,
    file_count: manifest.file_count || manifest.files.length,
    skills: manifest.skills,
    execution_enabled: false,
  };
}

export async function getMarketingSkill(skillName, env) {
  const name = validateSkillName(skillName);
  const manifest = await loadManifest(env);
  if (!manifest.skills.includes(name)) throw new Error("marketing_skill_not_found");
  const relativePath = name + "/SKILL.md";
  const file = manifest.files.find(item => item.path === relativePath);
  if (!file) throw new Error("marketing_skill_entrypoint_not_found");
  if (Number(file.size_bytes) > MAX_FILE_BYTES) throw new Error("marketing_skill_file_too_large");
  return {
    status: "ok",
    source: REPOSITORY,
    skill_name: name,
    file_path: relativePath,
    content: await readRepositoryFile("skills/" + relativePath, env),
    execution_enabled: false,
    note: "Instructions are returned as text. Supporting scripts are not executed.",
  };
}

export async function getMarketingSkillFile(skillName, filePath, env) {
  const name = validateSkillName(skillName);
  const relative = String(filePath || "").replace(/\\/g, "/").trim();
  if (!relative || relative.startsWith("/") || relative.split("/").some(part => !part || part === "." || part === "..")) {
    throw new Error("invalid_marketing_skill_file_path");
  }
  const manifest = await loadManifest(env);
  if (!manifest.skills.includes(name)) throw new Error("marketing_skill_not_found");
  const combinedPath = name + "/" + relative;
  const file = manifest.files.find(item => item.path === combinedPath);
  if (!file) throw new Error("marketing_skill_file_not_found");
  if (Number(file.size_bytes) > MAX_FILE_BYTES) throw new Error("marketing_skill_file_too_large");
  return {
    status: "ok",
    source: REPOSITORY,
    skill_name: name,
    file_path: relative,
    content: await readRepositoryFile("skills/" + combinedPath, env),
    execution_enabled: false,
    note: "Source text only; this file was not executed.",
  };
}
