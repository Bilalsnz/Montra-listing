"use client";

import { useMemo, useState } from "react";

type Listing = {
  name: string;
  ticker: string;
  chain: string;
  stage: "Arriving" | "Seeding" | "Open";
  symbol: string;
  detail: string;
};

const listings: Listing[] = [
  { name: "Ethereum", ticker: "ETH", chain: "Ethereum", stage: "Open", symbol: "Ξ", detail: "Native asset representation" },
  { name: "Wrapped Bitcoin", ticker: "WBTC", chain: "Ethereum", stage: "Seeding", symbol: "₿", detail: "Market preparation in progress" },
  { name: "USD Coin", ticker: "USDC", chain: "Base", stage: "Arriving", symbol: "$", detail: "Bridge transfer pending" }
];

const stages = ["All listings", "Arriving", "Seeding", "Open"] as const;

export default function Home() {
  const [activeStage, setActiveStage] = useState<(typeof stages)[number]>("All listings");
  const [query, setQuery] = useState("");
  const filtered = useMemo(() => listings.filter((item) => {
    const matchesStage = activeStage === "All listings" || item.stage === activeStage;
    const matchesQuery = [item.name, item.ticker, item.chain].join(" ").toLowerCase().includes(query.toLowerCase());
    return matchesStage && matchesQuery;
  }), [activeStage, query]);

  return (
    <main>
      <div className="topline"><span className="brand-mark">M✳</span><span className="brand-name">MONTRA <b>LISTINGS</b></span><span className="network"><i /> ELYSIUM MAINNET</span><a className="top-link" href="#how-it-works">How it works ↗</a></div>
      <section className="hero">
        <div className="eyebrow"><span /> THE CROSS-CHAIN MARKETPLACE</div>
        <h1>Your token.<br /><em>Everywhere.</em></h1>
        <p className="hero-copy">Bring your token and its community to Elysium. Arrive one for one, open with professional liquidity, and become part of the Montra market.</p>
        <div className="hero-actions"><a className="button button-primary" href="#apply">Apply for a listing <span>↗</span></a><a className="text-button" href="#explore">Explore listings <span>↓</span></a></div>
        <div className="hero-foot"><span>01 / DISCOVER</span><span>BUILT FOR TOKENS THAT ALREADY EXIST</span></div>
        <div className="orb orb-one" /><div className="orb orb-two" />
      </section>

      <section className="ticker-strip"><span>FROM ANY CHAIN</span><b>ETHEREUM</b><b>BASE</b><b>ARBITRUM</b><b>SOLANA</b><b>BNB CHAIN</b><b>HYPEREVM</b><span>→ ELYSIUM</span></section>

      <section className="section" id="explore">
        <div className="section-head"><div><div className="eyebrow">THE LISTINGS BOARD / 01</div><h2>Markets in motion<span>.</span></h2></div><div className="section-note">Follow each asset from bridge arrival<br />to a market ready for trading.</div></div>
        <div className="stats-row"><div><small>TRACKED ASSETS</small><strong>03</strong></div><div><small>OPEN MARKETS</small><strong>01</strong></div><div><small>IN PREPARATION</small><strong>02</strong></div><div className="data-note"><i /> DEMO INTERFACE · SAMPLE DATA</div></div>
        <div className="filters"><div className="tabs">{stages.map((stage) => <button key={stage} onClick={() => setActiveStage(stage)} className={activeStage === stage ? "tab active" : "tab"}>{stage}</button>)}</div><input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search token or chain ↗" aria-label="Search listings" /></div>
        <div className="listing-table"><div className="table-head"><span>ASSET</span><span>ORIGIN</span><span>LISTING STAGE</span><span>DETAIL</span><span /></div>
          {filtered.map((item) => <div className="listing-row" key={item.ticker}><div className="asset-cell"><div className="coin">{item.symbol}</div><div><strong>{item.name}</strong><small>{item.ticker}</small></div></div><span className="origin">{item.chain}</span><span><b className={"status " + item.stage.toLowerCase()}><i />{item.stage}</b></span><span className="detail">{item.detail}</span><span className="arrow">↗</span></div>)}
          {filtered.length === 0 && <div className="empty">No listings match that search.</div>}
        </div>
        <p className="disclaimer">Illustrative entries only. Listing status and market data are not connected to a live Montra feed yet.</p>
      </section>

      <section className="process" id="how-it-works"><div className="section-head"><div><div className="eyebrow">A CLEAR PATH TO MARKET / 02</div><h2>Bridge. Seed. <em>Open.</em></h2></div><div className="section-note">A coordinated listing journey,<br />with liquidity in place before trading.</div></div>
        <div className="steps"><article><span>01</span><div className="step-icon">↗</div><h3>Arriving</h3><p>Your token crosses through an existing bridge partner. The Elysium representation is one for one with the asset on its home chain.</p><small>BRIDGE PARTNER</small></article><article><span>02</span><div className="step-icon">◈</div><h3>Seeding</h3><p>A professional market maker prepares the Uniswap v4 market and places liquidity before the market opens.</p><small>MARKET MAKER</small></article><article><span>03</span><div className="step-icon">↗</div><h3>Open</h3><p>The market becomes discoverable on Montra. Traders can access the Elysium market with liquidity already in place.</p><small>LIVE MARKET</small></article></div>
      </section>

      <section className="apply" id="apply"><div><div className="eyebrow">FOR PROJECT TEAMS / 03</div><h2>Bring your market<br /><em>to Elysium.</em></h2><p>Start a conversation about bringing your existing token to Montra Listings. Your team brings the token inventory and works through market-making terms with the market maker.</p></div><div className="apply-card"><div className="card-kicker">LISTING ENQUIRY</div><h3>Have a token in mind?</h3><p>Share your project details and start the listing conversation.</p><a className="button button-primary" href="https://montra.exchange/" target="_blank" rel="noreferrer">Visit Montra <span>↗</span></a><small>Official application flow to be connected.</small></div></section>
      <footer><span className="brand-mark">M✳</span><span>MONTRA LISTINGS</span><span className="footer-right">INDEPENDENT COMMUNITY EXPLORER · NOT AN OFFICIAL MONTRA PRODUCT</span></footer>
    </main>
  );
}