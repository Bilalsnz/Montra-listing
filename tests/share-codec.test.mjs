import test from "node:test";
import assert from "node:assert/strict";
import { encodeBase64Json, decodeBase64Json } from "../lib/share-codec.mjs";

const dossier = { projectName: "Legacy Project", website: "https://example.org", homeChain: "Ethereum" };
const candidate = { format: "montra-listings-candidate-profile", version: 1, candidate: "Legacy Project", createdAt: "2026-12-01T00:00:00.000Z", events: [] };

test("legacy dossier v1 hash remains URL-safe base64 without padding", () => {
  const encoded = encodeBase64Json(dossier, "base64url");
  assert.match(encoded, /^[A-Za-z0-9_-]+$/);
  assert.deepEqual(decodeBase64Json(encoded, "base64url"), dossier);
  assert.deepEqual(decodeBase64Json(encoded.replace(/-/g, "+").replace(/_/g, "/"), "base64url"), dossier);
});
test("legacy candidate profile v1 hash remains standard base64", () => {
  const encoded = encodeBase64Json(candidate, "standard");
  assert.deepEqual(decodeBase64Json(encoded, "standard"), candidate);
  assert.equal(decodeBase64Json(encoded, "standard").version, 1);
});
test("new v1 encoders round-trip Unicode and reject malformed or oversized hashes", () => {
  const value = { ...candidate, candidate: "Café 東京" };
  for (const mode of ["standard", "base64url"]) assert.deepEqual(decodeBase64Json(encodeBase64Json(value, mode), mode), value);
  assert.equal(decodeBase64Json("not a hash", "standard"), null);
  assert.equal(decodeBase64Json("A".repeat(20), "standard", 10), null);
});
