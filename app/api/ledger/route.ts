import { NextRequest, NextResponse } from "next/server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const OWNER = "Bilalsnz";
const REPO = "Montra-listing";
const PATH = "data/evidence-ledger.json";
const BRANCH = "ledger-data";
const MAX_BYTES = 2 * 1024 * 1024;
const MAX_EVENTS = 5000;
const publicWriteWindows = new Map<string, { started: number; count: number }>();

type LedgerEvent = Record<string, unknown>;

function config() {
  return {
    token: process.env.MONTRA_LEDGER_GITHUB_TOKEN || "",
    writeKey: process.env.MONTRA_LEDGER_WRITE_KEY || "",
  };
}

async function githubRequest(url: string, init: RequestInit = {}) {
  const { token } = config();
  const response = await fetch(url, {
    ...init,
    headers: {
      Accept: "application/vnd.github+json",
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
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
  try {
    const { events, sha } = await readLedger();
    return NextResponse.json({ events, revision: sha ?? "", configured: true }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    return NextResponse.json({ error: error instanceof Error ? error.message : "Ledger read failed." }, { status: 502 });
  }
}

export async function POST(request: NextRequest) {
  // Public submissions are append-only and always remain CLAIMED.
  const forwarded = request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "unknown";
  const now = Date.now();
  const window = publicWriteWindows.get(forwarded);
  if (!window || now - window.started > 10 * 60 * 1000) publicWriteWindows.set(forwarded, { started: now, count: 1 });
  else if (window.count >= 8) return NextResponse.json({ error: "Public note limit reached. Try again later." }, { status: 429 });
  else window.count += 1;
  const body = await request.json().catch(() => null) as { event?: unknown } | null;
  if (!body || !validateEvents([body.event])) return NextResponse.json({ error: "Invalid evidence note." }, { status: 400 });
  const event = body.event as LedgerEvent;
  if (event.action !== "evidence_added" || event.confidence !== "claimed" || "verification" in event || "v4" in event || "checkFailure" in event)
    return NextResponse.json({ error: "Public submissions can only append unverified evidence notes." }, { status: 400 });
  try {
    for (let attempt = 0; attempt < 3; attempt += 1) {
      const current = await readLedger();
      if (current.events.some((item) => item.id === event.id)) return NextResponse.json({ saved: true, duplicate: true, revision: current.sha, count: current.events.length });
      const events = [...current.events, event];
      if (events.length > MAX_EVENTS) return NextResponse.json({ error: "Ledger event limit reached." }, { status: 413 });
      const serialized = JSON.stringify(events, null, 2);
      if (Buffer.byteLength(serialized, "utf8") > MAX_BYTES) return NextResponse.json({ error: "Ledger exceeds the 2 MB storage limit." }, { status: 413 });
      try {
        const result = await githubRequest("https://api.github.com/repos/" + OWNER + "/" + REPO + "/contents/" + PATH, {
          method: "PUT",
          body: JSON.stringify({ message: "Append public candidate evidence note", content: Buffer.from(serialized, "utf8").toString("base64"), branch: BRANCH, ...(current.sha ? { sha: current.sha } : {}) }),
        });
        const file = result.content as Record<string, unknown> | undefined;
        return NextResponse.json({ saved: true, revision: file?.sha ?? null, count: events.length });
      } catch (error) {
        if (attempt === 2 || !(error instanceof Error && /HTTP 409|HTTP 422/.test(error.message))) throw error;
      }
    }
    throw new Error("Could not append note after concurrent updates.");
  } catch (error) {
    return NextResponse.json({ error: error instanceof Error ? error.message : "Ledger append failed." }, { status: 502 });
  }
}

export async function PUT(request: NextRequest) {
  const settings = config();
  if (!settings.token || !settings.writeKey) return NextResponse.json({ error: "Shared writes are not configured. The owner must add MONTRA_LEDGER_GITHUB_TOKEN and MONTRA_LEDGER_WRITE_KEY in Vercel." }, { status: 503 });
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
