"use client";

import { useEffect, useMemo, useState } from "react";

type EvidenceEvent = {
  id: string;
  candidate: string;
  action: "evidence_added" | "status_changed";
  claim: string;
  sourceUrl: string;
  sourceType: "project_submission" | "official_announcement" | "public_api" | "onchain" | "manual_review";
  proves: string;
  disposition: "active" | "disputed" | "superseded";
  confidence: "claimed";
  createdAt: string;
  relatedEventId?: string;
  area?: "project_identity" | "home_token" | "elysium_representation" | "bridge_route" | "inventory" | "market_maker" | "liquidity" | "trading_status" | "general";
};

const STORAGE_KEY = "montra-listings:evidence-ledger:v1";
const sourceLabels: Record<EvidenceEvent["sourceType"], string> = {
  project_submission: "Project submission",
  official_announcement: "Official public announcement",
  public_api: "Public API",
  onchain: "On-chain reference supplied",
  manual_review: "Manual review note",
};

function isEvent(value: unknown): value is EvidenceEvent {
  if (!value || typeof value !== "object") return false;
  const item = value as Partial<EvidenceEvent>;
  return typeof item.id === "string" && typeof item.candidate === "string" &&
    (item.action === "evidence_added" || item.action === "status_changed") &&
    typeof item.claim === "string" && typeof item.createdAt === "string" &&
    ["active", "disputed", "superseded"].includes(String(item.disposition)) &&
    ["project_submission", "official_announcement", "public_api", "onchain", "manual_review"].includes(String(item.sourceType)) &&
    typeof item.sourceUrl === "string" && (item.sourceUrl === "" || /^https:\/\//i.test(item.sourceUrl)) && typeof item.proves === "string" &&
    (item.relatedEventId === undefined || typeof item.relatedEventId === "string") &&
    item.confidence === "claimed";
}

export default function CandidateLedger() {
  const [events, setEvents] = useState<EvidenceEvent[]>([]);
  const [ready, setReady] = useState(false);
  const [candidate, setCandidate] = useState("");
  const [claim, setClaim] = useState("");
  const [sourceUrl, setSourceUrl] = useState("");
  const [sourceType, setSourceType] = useState<EvidenceEvent["sourceType"]>("project_submission");
  const [proves, setProves] = useState("");
  const [message, setMessage] = useState("");
  const [selectedCandidate, setSelectedCandidate] = useState("all");
  const [area, setArea] = useState<NonNullable<EvidenceEvent["area"]>>("general");

  useEffect(() => {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed: unknown = JSON.parse(raw);
        if (Array.isArray(parsed)) setEvents(parsed.filter(isEvent));
      }
    } catch { setMessage("The local evidence ledger could not be read."); }
    setReady(true);
  }, []);

  useEffect(() => {
    if (ready) {
      try { localStorage.setItem(STORAGE_KEY, JSON.stringify(events)); }
      catch { setMessage("Browser storage is full or unavailable. Export your ledger before leaving this page."); }
    }
  }, [events, ready]);

  const candidates = useMemo(() => [...new Set(events.map((event) => event.candidate))].sort(), [events]);
  const latestDisposition = useMemo(() => {
    const latest = new Map<string, EvidenceEvent["disposition"]>();
    for (const event of events) {
      if (event.action === "status_changed" && event.relatedEventId) latest.set(event.relatedEventId, event.disposition);
    }
    return latest;
  }, [events]);
  const visibleEvents = useMemo(
    () => [...events].filter((event) => selectedCandidate === "all" || event.candidate === selectedCandidate).reverse(),
    [events, selectedCandidate],
  );

  function append(event: Omit<EvidenceEvent, "id" | "createdAt" | "confidence">) {
    setEvents((current) => [...current, {
      ...event,
      id: typeof crypto !== "undefined" && "randomUUID" in crypto ? crypto.randomUUID() : `ev-${Date.now()}-${Math.random().toString(36).slice(2)}`,
      createdAt: new Date().toISOString(),
      confidence: "claimed",
    }]);
  }

  function addEvidence(event: React.FormEvent) {
    event.preventDefault();
    const name = candidate.trim();
    const text = claim.trim();
    if (!name || !text) { setMessage("Add a candidate name and a claim first."); return; }
    if (sourceUrl && !/^https:\/\//i.test(sourceUrl.trim())) { setMessage("Source links must use https://."); return; }
    append({
      candidate: name, action: "evidence_added", claim: text,
      sourceUrl: sourceUrl.trim(), sourceType, proves: proves.trim(),
      disposition: "active", area,
    });
    setClaim(""); setSourceUrl(""); setProves("");
    setMessage("Evidence note added to this browser's local ledger. It remains a claim until independently checked.");
  }

  function changeStatus(event: EvidenceEvent, disposition: EvidenceEvent["disposition"]) {
    if (event.action !== "evidence_added" || latestDisposition.has(event.id)) return;
    append({
      candidate: event.candidate, action: "status_changed",
      claim: `Disposition changed to ${disposition} for evidence ${event.id}`,
      sourceUrl: "", sourceType: "manual_review", proves: "Records a local review decision; it does not independently establish or refute the underlying claim.",
      disposition, relatedEventId: event.id, area: event.area ?? "general",
    });
    setMessage("A new status event was appended. Earlier entries remain in the timeline.");
  }

  function shareCandidate(name: string) {
    const candidateEvents = events.filter((event) => event.candidate === name);
    const snapshot = {
      format: "montra-listings-candidate-profile", version: 1,
      candidate: name, createdAt: new Date().toISOString(), events: candidateEvents,
    };
    const bytes = new TextEncoder().encode(JSON.stringify(snapshot));
    let binary = "";
    bytes.forEach((byte) => binary += String.fromCharCode(byte));
    const encoded = btoa(binary);
    const slug = name.toLowerCase().trim().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "candidate";
    const url = `${window.location.origin}/candidate/${encodeURIComponent(slug)}#profile=${encoded}`;
    navigator.clipboard.writeText(url).then(
      () => setMessage("Shareable candidate profile link copied. It contains a snapshot of this candidate's evidence and review history."),
      () => setMessage(`Copy this candidate profile link: ${url}`),
    );
  }

  function exportLedger() {
    const blob = new Blob([JSON.stringify({ format: "montra-listings-evidence-ledger", version: 1, exportedAt: new Date().toISOString(), events }, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement("a");
    anchor.href = url; anchor.download = "montra-listings-evidence-ledger.json";
    anchor.click(); URL.revokeObjectURL(url);
  }

  async function importLedger(file?: File) {
    if (!file) return;
    try {
      const parsed = JSON.parse(await file.text());
      if (parsed?.format !== "montra-listings-evidence-ledger" || parsed?.version !== 1 || !Array.isArray(parsed.events)) throw new Error("Unsupported ledger format.");
      const imported = parsed.events.filter(isEvent) as EvidenceEvent[];
      setEvents((current) => {
        const ids = new Set(current.map((item) => item.id));
        return [...current, ...imported.filter((item) => !ids.has(item.id))];
      });
      setMessage(`Imported ${imported.length} valid event(s); duplicate IDs were ignored.`);
    } catch (error) { setMessage(error instanceof Error ? error.message : "Could not import this ledger."); }
  }

  return <section className="ledger-section">
    <div className="ledger-heading"><div><p className="eyebrow">CANDIDATE RECORD / LOCAL EVIDENCE HISTORY</p><h2>Keep a record<br/><em>of every claim.</em></h2><p className="muted">Create a local candidate timeline. New notes and review decisions are appended; previous entries are retained in the exported history.</p></div><div className="ledger-count"><strong>{events.length}</strong><span>EVENTS IN THIS BROWSER</span></div></div>
    <div className="ledger-warning">LOCAL-ONLY PROTOTYPE · This ledger is stored in this browser, not on a server. It is not tamper-proof, is not shared with Montra, and is not an official listing record. Every manually entered item remains <b>Claimed</b>, including pasted transaction links.</div>
    <form className="ledger-form" onSubmit={addEvidence}>
      <label className="field"><span>Candidate / project name *</span><input value={candidate} onChange={(e) => setCandidate(e.target.value)} list="ledger-candidates" placeholder="Project name" required/><datalist id="ledger-candidates">{candidates.map((name) => <option key={name} value={name}/>)}</datalist></label>
      <label className="field"><span>Evidence source type</span><select value={sourceType} onChange={(e) => setSourceType(e.target.value as EvidenceEvent["sourceType"])}><option value="project_submission">Project submission</option><option value="official_announcement">Official public announcement</option><option value="public_api">Public API</option><option value="onchain">On-chain reference supplied</option><option value="manual_review">Manual review note</option></select></label>
      <label className="field"><span>Readiness area</span><select value={area} onChange={(e) => setArea(e.target.value as NonNullable<EvidenceEvent["area"]>)}><option value="project_identity">Project identity</option><option value="home_token">Home-chain token</option><option value="elysium_representation">Elysium representation</option><option value="bridge_route">Bridge / representation route</option><option value="inventory">Inventory preparation</option><option value="market_maker">Market-maker arrangement</option><option value="liquidity">Market liquidity</option><option value="trading_status">Trading status</option><option value="general">General / uncategorized</option></select></label>
      <label className="field field-wide"><span>Claim / observation *</span><textarea value={claim} onChange={(e) => setClaim(e.target.value)} placeholder="Describe exactly what is being claimed or observed…" required rows={3}/></label>
      <label className="field field-wide"><span>Public source URL</span><input value={sourceUrl} onChange={(e) => setSourceUrl(e.target.value)} placeholder="https://…"/></label>
      <label className="field field-wide"><span>What does this source actually prove?</span><textarea value={proves} onChange={(e) => setProves(e.target.value)} placeholder="Be precise. For example: confirms a contract exists, not that supply is backed." rows={2}/></label>
      <div className="ledger-actions"><button className="button button-primary" type="submit">Append evidence note +</button><button className="button button-quiet" type="button" onClick={exportLedger}>Export full history ↓</button><label className="button button-quiet import-button">Import ledger ↑<input type="file" accept="application/json,.json" onChange={(e) => importLedger(e.target.files?.[0])}/></label></div>
    </form>
    {message && <p className="form-feedback" role="status">{message}</p>}
    <div className="ledger-timeline"><div className="ledger-timeline-head"><h3>Evidence timeline</h3><span>{visibleEvents.length} shown / {events.length} total</span></div>
      <label className="ledger-filter"><span>FILTER CANDIDATE</span><select value={selectedCandidate} onChange={(e) => setSelectedCandidate(e.target.value)}><option value="all">All candidates</option>{candidates.map((name) => <option key={name} value={name}>{name}</option>)}</select>{selectedCandidate !== "all" && <button className="button button-quiet" type="button" onClick={() => shareCandidate(selectedCandidate)}>Share candidate profile ↗</button>}</label>
      {visibleEvents.length === 0 ? <div className="ledger-empty">No candidate evidence recorded yet. Add a note above; an honest empty ledger is better than invented listings.</div> :
        visibleEvents.map((event) => <article className="ledger-event" key={event.id}>
          <div className="ledger-event-top"><strong>{event.candidate}</strong><span>{new Date(event.createdAt).toLocaleString()}</span></div>
          <p>{event.claim}</p>
          {event.action === "evidence_added" && <><div className="ledger-meta"><span>{sourceLabels[event.sourceType]}</span><b>CLAIMED</b><span>{(latestDisposition.get(event.id) ?? event.disposition).toUpperCase()}</span></div>{event.sourceUrl && <a href={event.sourceUrl} target="_blank" rel="noreferrer">{event.sourceUrl} ↗</a>}{event.proves && <small>Scope: {event.proves}</small>}
          <div className="ledger-review-actions">{!latestDisposition.has(event.id) && <><button type="button" onClick={() => changeStatus(event, "disputed")}>Append dispute</button><button type="button" onClick={() => changeStatus(event, "superseded")}>Mark superseded</button></>}</div></>}
          {event.action === "status_changed" && <div className="ledger-meta"><span>LOCAL REVIEW EVENT</span><b>{event.disposition.toUpperCase()}</b>{event.relatedEventId && <span>Ref: {event.relatedEventId.slice(0, 8)}</span>}</div>}
        </article>)}
    </div>
  </section>;
}
