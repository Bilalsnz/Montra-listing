// Preserve the two public v1 URL encodings: dossier links use base64url without padding;
// candidate profile links use standard base64. Do not silently change either wire format.
export function encodeBase64Json(value, mode = "standard") {
  const bytes = new TextEncoder().encode(JSON.stringify(value));
  let binary = "";
  for (const byte of bytes) binary += String.fromCharCode(byte);
  const encoded = btoa(binary);
  return mode === "base64url" ? encoded.replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/g, "") : encoded;
}
export function decodeBase64Json(value, mode = "standard", maxLength = 2800000) {
  if (typeof value !== "string" || value.length > maxLength) return null;
  try {
    const normalized = mode === "base64url" ? value.replace(/-/g, "+").replace(/_/g, "/") : value;
    if (!/^[A-Za-z0-9+/]*={0,2}$/.test(normalized) || normalized.length % 4 === 1) return null;
    const binary = atob(normalized);
    const bytes = Uint8Array.from(binary, (character) => character.charCodeAt(0));
    return JSON.parse(new TextDecoder().decode(bytes));
  } catch { return null; }
}

// Shared candidate snapshots are unsigned user-controlled data. Preserve their historical
// contents for display, but never carry a serialized Verified badge across the share boundary.
export function downgradeSharedEvidence(events) {
  return events.map((event) => event?.confidence === "verified" ? { ...event, confidence: "claimed" } : event);
}
