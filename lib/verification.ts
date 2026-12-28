import type { Confidence, Evidence } from "./listings";

/**
 * Evidence submitted by a project is never enough to become corroborated
 * or verified. A public announcement can corroborate a claim; direct,
 * block-anchored on-chain evidence can verify a specific on-chain fact.
 */
export function confidenceForEvidence(evidence: Evidence): Confidence {
  if (evidence.disposition !== "active") return "claimed";

  if (
    evidence.sourceType === "onchain" &&
    Boolean(evidence.verificationMethod) &&
    (evidence.verificationMethod === "contract_read" || Boolean(evidence.transactionHash)) &&
    typeof evidence.chainId === "number" &&
    typeof evidence.blockNumber === "number"
  ) {
    return "verified";
  }

  if (
    (evidence.sourceType === "official_announcement" ||
      evidence.sourceType === "public_api") &&
    Boolean(evidence.sourceUrl)
  ) {
    return "corroborated";
  }

  return "claimed";
}

/** Never treat a missing observation as proof of non-existence. */
export function labelMissingObservation(
  hasCompletedCheck: boolean,
): "not_detected" | "unavailable" {
  return hasCompletedCheck ? "not_detected" : "unavailable";
}
