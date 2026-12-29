import test from "node:test";
import assert from "node:assert/strict";
import { encodeBase64Json, decodeBase64Json, downgradeSharedEvidence } from "../lib/share-codec.mjs";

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

test("fixed legacy v1 share-link fixtures decode with their original wire formats", () => {
  const oldDossier = "eyJwcm9qZWN0TmFtZSI6IkxlZ2FjeSBQcm9qZWN0Iiwid2Vic2l0ZSI6Imh0dHBzOi8vZXhhbXBsZS5vcmciLCJob21lQ2hhaW4iOiJFdGhlcmV1bSJ9";
  const oldProfile = "eyJmb3JtYXQiOiJtb250cmEtbGlzdGluZ3MtY2FuZGlkYXRlLXByb2ZpbGUiLCJ2ZXJzaW9uIjoxLCJjYW5kaWRhdGUiOiJMZWdhY3kgUHJvamVjdCIsImNyZWF0ZWRBdCI6IjIwMjYtMTItMDFUMDA6MDA6MDAuMDAwWiIsImV2ZW50cyI6W119";
  assert.deepEqual(decodeBase64Json(oldDossier, "base64url"), dossier);
  assert.deepEqual(decodeBase64Json(oldProfile, "standard"), candidate);
  assert.equal(encodeBase64Json(dossier, "base64url"), oldDossier);
  assert.equal(encodeBase64Json(candidate, "standard"), oldProfile);
});
test("legacy shared RPC evidence is preserved but never inherits Verified", () => {
  const oldEvent = { id: "legacy", confidence: "verified", claim: "bytecode returned", verification: { chainId: 99901 } };
  const shared = downgradeSharedEvidence([oldEvent, { id: "manual", confidence: "claimed" }]);
  assert.equal(shared[0].claim, oldEvent.claim);
  assert.equal(shared[0].verification.chainId, 99901);
  assert.equal(shared[0].confidence, "claimed");
  assert.equal(shared[1].confidence, "claimed");
});
