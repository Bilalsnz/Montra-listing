import { NextRequest, NextResponse } from "next/server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const OWNER = "Bilalsnz";
const REPO = "Montra-listing";
const PATH = "data/evidence-ledger.json";
const BRANCH = "ledger-data";
const MAX_BYTES = 2 * 1024 * 1024;
const MAX_EVENTS = 5000;

type LedgerEvent = Record<string, unknown>;

function config() {
  const token = process.env.MONTRA_LEDGER_GITHUB_TOKEN;
  const writeKey = process.env.MONTRA_LEDGER_WRITE_KEY;
  if (!token || !writeKey) return null;
  return { token, writeKey };
}

async function githubRequest(url: string, init: RequestInit = {}) {
  const { token } = config()!;
  const response = await fetch(url, {
    ...init,
    headers: {
      Accept: "application/vnd.github+json",
      Authorization: `Bearer ${token}`,
      "X-GitHub-Api-Version": "2022-11-28",
      "Content-Type": "application/json",
      ...init.headers,
    },
    cache: "no-store",
  });
  const body = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(`GitHub storage returned HTTP ${response.status}: ${JSON.stringify(body).slice(0, 300)}`);
  return body as Record<string, unknown>;
}

function decodeContent(value: unknown): string {
  if (typeof value !== "string") throw new Error("Stored ledger content is missing.");
  return Buffer.from(value.replace(/\n/g, ""), "base64").toString("utf8");
}

function validateEvents(value: unknown): value is LedgerEvent[] {
  if (!Array.isArray(value) || value.length > MAX_EVENTS) return false;
  return value.every((event) => {
    if (!event || typeof event !== "object") return false;
    const e = event as Record<string, unknown>;
    return typeof e.id === "string" && e.id.length <= 128 &&
      typeof e.candidate === "string" && e.candidate.trim().length > 0 && e.candidate.length <= 120 &&
      (e.action === "evidence_added" || e.action === "status_changed") &&
      typeof e.claim === "string" && e.claim.length <= 2000 &&
      typeof e.createdAt === "string" && !Number.isNaN(Date.parse(e.createdAt)) &&
      typeof e.sourceUrl === "string" && e.sourceUrl.length <= 2048 &&
      (e.sourceUrl === "" || (() => { try { const u = new URL(e.sourceUrl); return u.protocol === "https:" && !u.username && !u.password; } catch { return false; } })()) &&
      typeof e.proves === "string" && e.proves.length <= 2000 &&
      ["active", "disputed", "superseded"].includes(String(e.disposition)) &&
      ["project_submission", "official_announcement", "public_api", "onchain", "manual_review"].includes(String(e.sourceType)) &&
      ["claimed", "verified"].includes(String(e.confidence));
  });
}

async function readLedger() {
  const url = `https://api.github.com/repos/${OWNER}/${REPO}/contents/${PATH}?ref=${BRANCH}`;
  try {
    const file = await githubRequest(url);
    const events = JSON.parse(decodeContent(file.content));
    if (!validateEvents(events)) throw new Error("Stored ledger failed validation.");
    return { events, sha: String(file.sha ?? "") };
  } catch (error) {
    if (error instanceof Error && error.message.includes("HTTP 404")) return { events: [] as LedgerEvent[], sha: null as string | null };
    throw error;
  }
}

export async function GET() {
  if (!config()) return NextResponse.json({ error: "Shared ledger storage is not configured yet.", configured: false }, { status: 503 });
  try {
    const { events, sha } = await readLedger();
    return NextResponse.json({ events, revision: sha ?? "", configured: true }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    return NextResponse.json({ error: error instanceof Error ? error.message : "Ledger read failed." }, { status: 502 });
  }
}

export async function PUT(request: NextRequest) {
  const settings = config();
  if (!settings) return NextResponse.json({ error: "Shared ledger storage is not configured yet." }, { status: 503 });
  if (request.headers.get("x-ledger-write-key") !== settings.writeKey) return NextResponse.json({ error: "A valid ledger write key is required." }, { status: 401 });
  const body = await request.json().catch(() => null) as { events?: unknown; revision?: unknown } | null;
  if (!body || !validateEvents(body.events)) return NextResponse.json({ error: "Invalid ledger payload." }, { status: 400 });
  const serialized = JSON.stringify(body.events, null, 2);
  if (Buffer.byteLength(serialized, "utf8") > MAX_BYTES) return NextResponse.json({ error: "Ledger exceeds the 2 MB storage limit. Export and archive older evidence first." }, { status: 413 });

  try {
    const current = await readLedger();
    if (String(body.revision ?? "") !== String(current.sha ?? "")) return NextResponse.json({ error: "Ledger changed on the server. Refresh before saving to avoid overwriting another update.", conflict: true, events: current.events, revision: current.sha }, { status: 409 });
    const content = Buffer.from(serialized, "utf8").toString("base64");
    const result = await githubRequest(`https://api.github.com/repos/${OWNER}/${REPO}/contents/${PATH}`, {
      method: "PUT",
      body: JSON.stringify({
        message: "Update shared candidate evidence ledger",
        content,
        branch: BRANCH,
        ...(current.sha ? { sha: current.sha } : {}),
      }),
    });
    const file = result.content as Record<string, unknown> | undefined;
    return NextResponse.json({ saved: true, revision: file?.sha ?? null, count: body.events.length });
  } catch (error) {
    return NextResponse.json({ error: error instanceof Error ? error.message : "Ledger save failed." }, { status: 502 });
  }
}
