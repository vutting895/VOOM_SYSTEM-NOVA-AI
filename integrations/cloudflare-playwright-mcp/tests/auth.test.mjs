import test from "node:test";
import assert from "node:assert/strict";
import { isAuthorized } from "../src/auth.js";

const token = "a".repeat(48);

test("rejects missing, malformed, and too-short tokens", () => {
  assert.equal(isAuthorized(new Request("https://example.com/mcp"), token), false);
  assert.equal(isAuthorized(new Request("https://example.com/mcp", {headers:{Authorization:"Basic abc"}}), token), false);
  assert.equal(isAuthorized(new Request("https://example.com/mcp", {headers:{Authorization:"Bearer short"}}), token), false);
  assert.equal(isAuthorized(new Request("https://example.com/mcp", {headers:{Authorization:"Bearer abc"}}), "short"), false);
});

test("accepts only exact bearer token match", () => {
  assert.equal(isAuthorized(new Request("https://example.com/mcp", {headers:{Authorization:"Bearer "+token}}), token), true);
  assert.equal(isAuthorized(new Request("https://example.com/mcp", {headers:{Authorization:"Bearer "+token+"x"}}), token), false);
});
