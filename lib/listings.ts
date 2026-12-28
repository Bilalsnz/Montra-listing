export type Confidence = "claimed" | "corroborated" | "verified" | "disputed";
export type EvidenceSource = "project_submission" | "official_announcement" | "onchain" | "public_api" | "manual_review";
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

// A claim is never upgraded merely because a project submitted it.
// "not_detected" means the configured public checks found no evidence;
// it is not proof that an event has never happened.
export const CONFIDENCE_ORDER: Confidence[] = [
  "claimed",
  "corroborated",
  "verified",
  "disputed",
];
