"use client";

import { useEffect, useMemo, useState } from "react";

type CheckResult = {
  chainId: number;
  address: string;
  contractFound: boolean;
  symbol?: string | null;
  decimals?: number | null;
  totalSupplyRaw?: string | null;
  checkedAt: string;
  note: string;
};

type HomeCheckResult = { network: string; chainId: number; address: string; contractFound: boolean; symbol?: string | null; decimals?: number | null; totalSupplyRaw?: string | null; checkedAt: string; note: string };\n\ntype Dossier = {
  projectName: string;
  website: string;
  homeChain: string;
  homeToken: string;
  elysiumToken: string;
  bridgeRoute: string;
  inventoryPlan: string;
  marketMaker: string;
  announcement: string;
  contact: string;
};

const empty: Dossier = {
  projectName: "", website: "", homeChain: "", homeToken: "", elysiumToken: "",
  bridgeRoute: "", inventoryPlan: "", marketMaker: "", announcement: "", contact: "",
};

const fields: { key: keyof Dossier; label: string; placeholder: string; required?: boolean; wide?: boolean }[] = [
  { key: "projectName", label: "Project name", placeholder: "Your project", required: true },
  { key: "website", label: "Project website", placeholder: "https://project.xyz" },
  { key: "homeChain", label: "Home chain", placeholder: "Ethereum, Base, ..." },
  { key: "homeToken", label: "Home-chain token address", placeholder: "0x…", wide: true },
  { key: "elysiumToken", label: "Elysium token address (if known)", placeholder: "0x…", wide: true },
  { key: "bridgeRoute", label: "Intended bridge / representation route", placeholder: "Describe the route or write “not determined”", wide: true },
  { key: "inventoryPlan", label: "Inventory preparation", placeholder: "Describe intended token inventory; do not share private keys.", wide: true },
  { key: "marketMaker", label: "Market-maker arrangement", placeholder: "Existing arrangement, in discussion, or not yet arranged" },
  { key: "announcement", label: "Public announcement / source", placeholder: "https://…" },
  { key: "contact", label: "Project contact", placeholder: "Public email or contact page" },
];

function encode(value: Dossier) {
  const bytes = new TextEncoder().encode(JSON.stringify(value));
  let binary = "";
  bytes.forEach((b) => binary += String.fromCharCode(b));
  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/g, "");
}
function decode(value: string): Dossier | null {
  try {
    const base64 = value.replace(/-/g, "+").replace(/_/g, "/");
    const binary = atob(base64);
    const bytes = Uint8Array.from(binary, (c) => c.charCodeAt(0));
    const parsed = JSON.parse(new TextDecoder().decode(bytes));
    if (!parsed || typeof parsed !== "object" || typeof parsed.projectName !== "string") return null;
    return { ...empty, ...parsed };
  } catch { return null; }
}

export default function DossierBuilder() {
  const [form, setForm] = useState<Dossier>(empty);
  const [result, setResult] = useState<CheckResult | null>(null);\n  const [homeResult, setHomeResult] = useState<HomeCheckResult | null>(null);\n  const [homeNetwork, setHomeNetwork] = useState("ethereum");\n  const [homeError, setHomeError] = useState("");\n  const [homeChecking, setHomeChecking] = useState(false);
  const [error, setError] = useState("");
  const [checking, setChecking] = useState(false);
  const [shareState, setShareState] = useState("");

  useEffect(() => {
    const hash = window.location.hash;
    if (hash.startsWith("#dossier=")) {
      const saved = decode(hash.slice(9));
      if (saved) setForm(saved);
    }
  }, []);

  const complete = useMemo(() => fields.filter((f) => f.required).every((f) => form[f.key].trim()), [form]);

  function update(key: keyof Dossier, value: string) {
    setForm((current) => ({ ...current, [key]: value }));
    if (key === "elysiumToken") { setResult(null); setError(""); }\n    if (key === "homeToken") { setHomeResult(null); setHomeError(""); }
  }

  async function verifyElysium() {
    setError(""); setResult(null);
    if (!/^0x[0-9a-fA-F]{40}$/.test(form.elysiumToken.trim())) {
      setError("Enter a valid EVM address before checking Elysium.");
      return;
    }
    setChecking(true);
    try {
      const response = await fetch("/api/verify/elysium-token", {
        method: "POST", headers: { "content-type": "application/json" },
        body: JSON.stringify({ address: form.elysiumToken.trim() }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Verification request failed.");
      setResult(data as CheckResult);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Verification request failed.");
    } finally { setChecking(false); }
  }


  async function verifyHomeToken() {
    setHomeError(""); setHomeResult(null);
    if (!/^0x[0-9a-fA-F]{40}$/.test(form.homeToken.trim())) {
      setHomeError("Enter a valid EVM address before checking the selected home chain.");
      return;
    }
    setHomeChecking(true);
    try {
      const response = await fetch("/api/verify/home-token", {
        method: "POST", headers: { "content-type": "application/json" },
        body: JSON.stringify({ network: homeNetwork, address: form.homeToken.trim() }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Home-chain verification request failed.");
      setHomeResult(data as HomeCheckResult);
    } catch (e) {
      setHomeError(e instanceof Error ? e.message : "Home-chain verification request failed.");
    } finally { setHomeChecking(false); }
  }
\n  async function share() {
    if (!complete) { setShareState("Add a project name first."); return; }
    const url = new URL(window.location.href);
    url.hash = "dossier=" + encode(form);
    window.history.replaceState(null, "", url.toString());
    try {
      await navigator.clipboard.writeText(url.toString());
      setShareState("Dossier link copied. Anyone with the link can view the information encoded in it.");
    } catch {
      setShareState("Dossier link created in the address bar. Copy the page URL to share it; anyone with the link can read the encoded information.");
    }
  }

  function download() {
    const report = [
      "# Project readiness dossier",
      "",
      "> Independent preparation document. Not a Montra application, approval, queue position, or listing confirmation.",
      "",
      ...fields.map((f) => `- **${f.label}:** ${form[f.key] || "Not provided"}`),
      "",
      "## Public Elysium token check",
      result ? `- Contract bytecode: ${result.contractFound ? "Found" : "Not found"}` : "- Not checked",
      result?.symbol ? `- Symbol: ${result.symbol}` : "",
      result?.decimals !== null && result?.decimals !== undefined ? `- Decimals: ${result.decimals}` : "",
      result?.totalSupplyRaw ? `- Raw total supply: ${result.totalSupplyRaw}` : "",
      result ? `- Checked at: ${result.checkedAt}` : "",
      result ? `- Note: ${result.note}` : "",
      "",
      "## Important",
      "Project-provided details are claims, not independent verification. A successful token contract read does not prove bridge backing, official Montra registry membership, approval, liquidity, or market opening.",
    ].filter(Boolean).join("\n");
    const blob = new Blob([report], { type: "text/markdown;charset=utf-8" });
    const href = URL.createObjectURL(blob);
    const anchor = document.createElement("a");
    anchor.href = href; anchor.download = `${(form.projectName || "project").toLowerCase().replace(/[^a-z0-9]+/g, "-")}-readiness-dossier.md`;
    anchor.click(); URL.revokeObjectURL(href);
  }

  return <div className="dossier-layout">
    <form className="dossier-form" onSubmit={(e) => e.preventDefault()}>
      <div className="dossier-form-head"><span className="eyebrow">PROJECT DOSSIER / PREPARATION ONLY</span><h2>Put the facts<br/><em>on the record.</em></h2><p>Enter public project information to create a shareable preparation dossier. Your entries are not sent to Montra and do not enter an official listing queue.</p></div>
      <div className="dossier-fields">
        {fields.map((field) => <label className={field.wide ? "field field-wide" : "field"} key={field.key}>
          <span>{field.label}{field.required ? " *" : ""}</span>
          <input value={form[field.key]} onChange={(e) => update(field.key, e.target.value)} placeholder={field.placeholder} required={field.required} />
        </label>)}
      </div>
      <div className="form-actions"><button type="button" className="button button-primary" onClick={share}>Create share link ↗</button><button type="button" className="button button-quiet" onClick={download}>Export dossier ↓</button></div>
      {shareState && <p className="form-feedback">{shareState}</p>}
      <p className="fine-print">Privacy: this prototype has no database. A share link encodes the dossier in its URL fragment. Anyone with that link can read it. Do not enter private, confidential, or sensitive information.</p>
    </form>

    <aside className="dossier-side">
      <section className="verification-card">
        <span className="eyebrow">PUBLIC READ CHECK / ELYSIUM</span><h3>Check a token contract</h3>
        <p>We can check whether bytecode and basic ERC-20 metadata are readable on Elysium (chain 99901). This does not verify a bridge or Montra listing.</p>
        <button type="button" className="button button-primary verify-button" onClick={verifyElysium} disabled={checking}>{checking ? "Checking public RPC…" : "Verify Elysium address ↗"}</button>
        {error && <p className="form-error">{error}</p>}
        {result && <div className="result-box">
          <div className="result-line"><span>Network</span><b>Elysium · 99901</b></div>
          <div className="result-line"><span>Contract bytecode</span><b className={result.contractFound ? "good" : "warn"}>{result.contractFound ? "Found" : "Not found"}</b></div>
          <div className="result-line"><span>Symbol</span><b>{result.symbol || "Unavailable"}</b></div>
          <div className="result-line"><span>Decimals</span><b>{result.decimals ?? "Unavailable"}</b></div>
          <div className="result-line"><span>Total supply (raw)</span><b className="result-supply">{result.totalSupplyRaw ?? "Unavailable"}</b></div>
          <small>Checked {new Date(result.checkedAt).toLocaleString()} · {result.note}</small>
        </div>}
      </section>

      <section className="verification-card home-check-card">
        <span className="eyebrow">PUBLIC READ CHECK / HOME CHAIN</span><h3>Check the original token</h3>
        <p>Use a supported network to check whether the supplied address has contract bytecode and exposes standard ERC-20 metadata. RPC endpoints are fixed to an allowlist; arbitrary URLs are not accepted.</p>
        <label className="field home-network-field"><span>Home network</span><select value={homeNetwork} onChange={(e) => { setHomeNetwork(e.target.value); setHomeResult(null); setHomeError(""); }}>
          <option value="ethereum">Ethereum · 1</option><option value="bsc">BNB Smart Chain · 56</option><option value="arbitrum">Arbitrum One · 42161</option><option value="polygon">Polygon · 137</option><option value="base">Base · 8453</option>
        </select></label>
        <button type="button" className="button button-primary verify-button" onClick={verifyHomeToken} disabled={homeChecking}>{homeChecking ? "Checking public RPC…" : "Verify home-chain address ↗"}</button>
        {homeError && <p className="form-error">{homeError}</p>}
        {homeResult && <div className="result-box">
          <div className="result-line"><span>Network</span><b>{homeResult.network} · {homeResult.chainId}</b></div>
          <div className="result-line"><span>Contract bytecode</span><b className={homeResult.contractFound ? "good" : "warn"}>{homeResult.contractFound ? "Found" : "Not found"}</b></div>
          <div className="result-line"><span>Symbol</span><b>{homeResult.symbol || "Unavailable"}</b></div>
          <div className="result-line"><span>Decimals</span><b>{homeResult.decimals ?? "Unavailable"}</b></div>
          <div className="result-line"><span>Total supply (raw)</span><b className="result-supply">{homeResult.totalSupplyRaw ?? "Unavailable"}</b></div>
          <small>Checked {new Date(homeResult.checkedAt).toLocaleString()} · {homeResult.note}</small>
        </div>}
      </section>
\n      <section className="dossier-warning"><span>01 / CLAIMS</span><h3>Project-provided data stays claimed.</h3><p>Names, token mappings, bridge routes, inventory plans, and market-maker arrangements are not independently verified by entering them here.</p></section>
      <section className="dossier-warning"><span>02 / LIMITS</span><h3>A contract is not a listing.</h3><p>Bytecode and ERC-20 reads do not prove token backing, ownership, official registry membership, approval, liquidity, or an open market.</p></section>
      <section className="dossier-warning"><span>03 / HANDOFF</span><h3>No approval implied.</h3><p>Use this dossier to organize public facts before contacting Montra through its official Listings channel.</p><a href="https://montraxyz.com/listings" target="_blank" rel="noreferrer">Official Montra Listings page ↗</a></section>
    </aside>
  </div>;
}
