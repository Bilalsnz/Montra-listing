"use client";

import { useEffect, useState } from "react";

type MarketToken = {
  address: string;
  name: string;
  symbol: string;
  priceUsd?: string | number | null;
  marketCapUsd?: string | number | null;
  volume24hUsd?: string | number | null;
  holders?: number | null;
  swaps?: number | null;
  launchedAt?: number | null;
  lastTradeAt?: number | null;
  poolId?: string | null;
};

type Feed = {
  status: "connected" | "unavailable";
  source?: string;
  sourceUrl?: string;
  chainId?: number;
  checkedAt?: string;
  returned?: number;
  total?: number;
  page?: number;
  pages?: number | null;
  tokens?: MarketToken[];
  scope?: string;
  limitations?: string[];
  error?: string;
};

const money = (value: string | number | null | undefined) => {
  if (value === null || value === undefined || value === "") return "—";
  const parsed = Number(value);
  if (!Number.isFinite(parsed)) return "—";
  return new Intl.NumberFormat("en-US", { style: "currency", currency: "USD", maximumFractionDigits: parsed < 1 ? 8 : 2 }).format(parsed);
};
const compact = (value: number | null | undefined) =>
  value === null || value === undefined ? "—" : new Intl.NumberFormat("en-US", { notation: "compact", maximumFractionDigits: 1 }).format(value);
const date = (value: number | null | undefined) =>
  value ? new Date(value).toLocaleString(undefined, { dateStyle: "medium", timeStyle: "short" }) : "—";

export default function MontraMarketFeed() {
  const [feed, setFeed] = useState<Feed | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    const load = async () => {
      try {
        const response = await fetch("/api/sources/montra-market", { cache: "no-store" });
        const data = await response.json() as Feed;
        if (active) setFeed(data);
      } catch {
        if (active) setFeed({ status: "unavailable", error: "The market feed could not be reached from this page." });
      } finally {
        if (active) setLoading(false);
      }
    };
    void load();
    const timer = window.setInterval(load, 60_000);
    return () => { active = false; window.clearInterval(timer); };
  }, []);

  const connected = feed?.status === "connected";
  return <section className="radar-section" id="market-discovery">
    <div className="radar-section-head">
      <div><p className="radar-kicker">LIVE DATA / ELYSIUM MARKET DISCOVERY</p><h2>Public market <em>feed.</em></h2></div>
      <div className="radar-section-meta"><b className={connected ? "green-text" : "yellow-text"}>{loading ? "CONNECTING…" : connected ? "SOURCE CONNECTED" : "SOURCE UNAVAILABLE"}</b></div>
    </div>
    <div className="market-feed-note">
      <div><strong>Montra Launch public indexer</strong><p>{feed?.scope ?? "Connecting to Montra Launch's documented, read-only public API. This feed is separate from the Montra Launch Listings product."}</p></div>
      <div className="market-feed-meta"><span>CHAIN <b>99901</b></span><span>RECORDS <b>{connected ? `${compact(feed.returned)} / ${compact(feed.total)} total` : "—"}</b></span><span>REFRESH <b>{feed?.checkedAt ? date(Date.parse(feed.checkedAt)) : "—"}</b></span></div>
    </div>
    {feed?.error && <div className="market-feed-error" role="status">{feed.error}</div>}
    {connected && feed.tokens && feed.tokens.length > 0 ? <>
      <div className="explorer-toolbar market-feed-toolbar">
        <span className="explorer-count">NEWEST MONTRA LAUNCH TOKENS · PAGE {feed.page ?? 1}{feed.pages ? ` OF ${feed.pages}` : ""}</span>
        <span className="explorer-count">MARKET DATA · PUBLIC API</span>
      </div>
      <div className="explorer-table-wrap">
        <table className="explorer-table market-feed-table">
          <thead><tr><th>ASSET</th><th>MARKET CAP</th><th>24H VOLUME</th><th>HOLDERS</th><th>SWAPS</th><th>LAUNCHED</th></tr></thead>
          <tbody>{feed.tokens.map(token => <tr key={token.address}>
            <td><div className="market-token-name"><strong>{token.name}</strong><span>{token.symbol} · <code>{token.address.slice(0, 6)}…{token.address.slice(-4)}</code></span></div></td>
            <td>{money(token.marketCapUsd)}</td><td>{money(token.volume24hUsd)}</td><td>{compact(token.holders)}</td><td>{compact(token.swaps)}</td><td>{date(token.launchedAt)}</td>
          </tr>)}</tbody>
        </table>
      </div>
    </> : !loading && connected ? <p className="market-feed-empty">The source is connected, but the API returned no token records for this page.</p> : loading ? <p className="market-feed-empty">Checking the documented Montra public API…</p> : null}
    <div className="market-feed-foot">
      <a href="https://montramarkets.xyz/docs/api" target="_blank" rel="noreferrer">SOURCE DOCUMENTATION ↗</a>
      <span>Market discovery only · Not official Listings membership</span>
    </div>
    {feed?.limitations?.map(item => <p className="market-feed-limitation" key={item}>{item}</p>)}
  </section>;
}
