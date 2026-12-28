export type Confidence = "claimed" | "corroborated" | "verified";
export type EvidenceDisposition = "active" | "disputed" | "superseded";
export type EvidenceSource =
  | "project_submission"
  | "official_announcement"
  | "onchain"
  | "public_api"
  | "manual_review";
export type ListingStage = "arriving" | "seeding" | "open" | "unknown";

export type Evidence = {
  id: string;
  sourceType: EvidenceSource;
  sourceUrl?: string;
  transactionHash?: string;
  chainId?: number;
  blockNumber?: number;
  observedAt: string;
  checkedAt: string;
  confidence: Confidence;
  disposition: EvidenceDisposition;
  verificationMethod?: "contract_read" | "receipt_log" | "block_log";
  claim: string;
  proves: string;
};

export type SourcedValue<T> = {
  value: T | null;
  confidence: Confidence;
  sourceType: EvidenceSource | "none";
  sourceUrl?: string;
  asOf: string | null;
  evidenceIds: string[];
  disposition: EvidenceDisposition;
};

export type ListingCandidate = {
  id: string;
  slug: string;
  projectName: SourcedValue<string>;
  ticker: SourcedValue<string>;
  homeChain: SourcedValue<string>;
  homeTokenAddress: SourcedValue<string>;
  elysiumTokenAddress: SourcedValue<string>;
  claimedStage: SourcedValue<ListingStage>;
  evidence: Evidence[];
  createdAt: string;
  updatedAt: string;
};

export type VerificationCheck = {
  key: string;
  label: string;
  result: "verified" | "not_detected" | "claimed" | "unavailable" | "disputed";
  explanation: string;
  checkedAt: string;
  evidenceIds: string[];
};

// Confidence describes strength of support. Dispute is a separate disposition:
// a disputed claim is not a higher or lower confidence level.
export const CONFIDENCE_ORDER: Confidence[] = [
  "claimed",
  "corroborated",
  "verified",
];
