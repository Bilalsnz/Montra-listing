import Link from "next/link";
import MontraMarketFeed from "./montra-market-feed";

const stages = [
  { n: "01", name: "Arriving", color: "blue", desc: "Identify the home-chain asset and independently establish its Elysium representation." },
  { n: "02", name: "Seeding", color: "green", desc: "Observe pool creation, liquidity events and the exact block range covered." },
  { n: "03", name: "Open", color: "yellow", desc: "Confirm an enabled market with authoritative state or a reproducible successful trade." },
];

const coverage = [
  { label: "Official Listings registry", status: "NOT CONNECTED", color: "yellow", detail: "No authoritative public registry or confirmed registry contract is configured." },
  { label: "Elysium market activity", status: "NOT MONITORED", color: "blue", detail: "A listing-specific market detector is not connected." },
  { label: "Bridge representation", status: "NOT ESTABLISHED", color: "yellow", detail: "Token-specific bridge evidence and supply reconciliation are required." },
];

export default function Home() {
  return <main className="radar-page">
    <header className="radar-header">
      <Link href="/" className="radar-wordmark"><b>M✳</b> MONTRA <span>LISTINGS</span></Link>
      <nav className="radar-primary-nav" aria-label="Main navigation">
        <a className="selected" href="#explorer">LISTINGS</a>
        <a href="#journey">HOW IT WORKS</a>
        <Link href="/dossier">PROJECT DOSSIER</Link>
        <Link href="/methodology">METHODOLOGY</Link>
      </nav>
      <div className="radar-network"><i/> ELYSIUM <b>99901</b></div>
    </header>

    <div className="radar-ticker" aria-label="Network and verification status">
      <span><i className="ticker-blue"/> NETWORK <b>ELYSIUM</b></span>
      <span><i className="ticker-green"/> DATA MODE <b>PUBLIC · READ-ONLY</b></span>
      <span><i className="ticker-yellow"/> LISTINGS FEED <b>NOT CONNECTED</b></span>
      <span className="ticker-end">INDEPENDENT ECOSYSTEM INTELLIGENCE</span>
    </div>

    <div className="radar-content">
      <section className="radar-hero">
        <div className="radar-hero-copy">
          <p className="radar-kicker"><i/> INDEPENDENT LISTING INTELLIGENCE</p>
          <h1>See what’s<br/><em>coming to Elysium.</em></h1>
          <p className="radar-hero-lede">Track token arrival, market preparation and listing evidence across the Montra ecosystem. Every claim has a source. Every check can be rerun.</p>
          <div className="radar-hero-actions"><a className="radar-btn radar-btn-primary" href="#explorer">EXPLORE LISTINGS <span>↗</span></a><Link className="radar-btn radar-btn-outline" href="/dossier">SUBMIT PROJECT DETAILS <span>＋</span></Link></div>
        </div>
        <aside className="radar-hero-aside">
          <div className="hero-aside-top"><span>RADAR STATUS</span><span className="status-pill"><i/> ONLINE</span></div>
          <div className="hero-aside-main"><span className="hero-aside-symbol">M✳</span><strong>Evidence<br/>over <em>assumptions.</em></strong></div>
          <div className="hero-aside-bottom"><span>CHAIN ID <b>99901</b></span><span>MODE <b>READ-ONLY</b></span></div>
        </aside>
      </section>

      <MontraMarketFeed />

      <section className="radar-stats" aria-label="Current coverage">
        <article><span>LISTINGS INDEXED</span><strong>—</strong><small>Feed not connected</small></article>
        <article><span>ARRIVING</span><strong>—</strong><small>Awaiting source data</small></article>
        <article><span>SEEDING</span><strong>—</strong><small>Awaiting source data</small></article>
        <article><span>OPEN MARKETS</span><strong>—</strong><small>Awaiting source data</small></article>
        <article className="stats-note"><span>DATA INTEGRITY</span><strong><i/> NO INVENTED RECORDS</strong><small>Unavailable data stays unavailable.</small></article>
      </section>

      <section className="radar-section" id="explorer">
        <div className="radar-section-head"><div><p className="radar-kicker">01 / LISTING EXPLORER</p><h2>Explore the <em>pipeline.</em></h2></div><div className="radar-section-meta">LIVE SOURCE <b className="yellow-text">NOT CONNECTED</b></div></div>
        <div className="explorer-toolbar"><div className="explorer-tabs"><button className="active" type="button">ALL LISTINGS</button><button type="button" disabled>ARRIVING</button><button type="button" disabled>SEEDING</button><button type="button" disabled>OPEN</button></div><span className="explorer-count">0 VERIFIED RECORDS FROM CONNECTED SOURCES</span></div>
        <div className="explorer-table-wrap"><table className="explorer-table"><thead><tr><th>ASSET / PROJECT</th><th>STAGE</th><th>REPRESENTATION</th><th>MARKET EVIDENCE</th><th>LAST VERIFIED</th></tr></thead><tbody><tr><td colSpan={5}><div className="explorer-empty"><span className="empty-mark">⌕</span><strong>No listing records to display</strong><p>The public Listings source is not connected yet. We will not fill this table with guessed projects or unverified market data.</p><Link href="/methodology">HOW RECORDS ARE VERIFIED ↗</Link></div></td></tr></tbody></table></div>
      </section>

      <section className="radar-section" id="journey">
        <div className="radar-section-head"><div><p className="radar-kicker">02 / LISTING LIFECYCLE</p><h2>From arrival to <em>open market.</em></h2></div><p className="radar-section-description">Independent research labels. Not official Montra statuses.</p></div>
        <div className="radar-stage-grid">{stages.map(s=><article className="radar-stage" key={s.n}><div className="stage-head"><span>{s.n} / STAGE</span><i className={s.color}/></div><h3>{s.name}</h3><p>{s.desc}</p><span className="stage-rule">ADVANCES ONLY WITH REPRODUCIBLE EVIDENCE</span></article>)}</div>
      </section>

      <section className="radar-section coverage-section" id="coverage">
        <div className="radar-section-head"><div><p className="radar-kicker">03 / SOURCE MONITOR</p><h2>Verification <em>coverage.</em></h2></div><Link href="/methodology" className="radar-text-link">VIEW METHODOLOGY ↗</Link></div>
        <div className="radar-coverage-list">{coverage.map(c=><article className="radar-coverage-row" key={c.label}><span className="coverage-dot">◈</span><div><strong>{c.label}</strong><small>{c.detail}</small></div><b className={c.color}>{c.status}</b></article>)}</div>
        <p className="radar-disclaimer">“Not detected” does not mean “does not exist.” A contract read does not prove bridge integrity, approval, liquidity or market availability.</p>
      </section>

      <section className="radar-bottom-callout">
        <div><p className="radar-kicker">FOR PROJECT TEAMS</p><h2>Make your listing<br/><em>easy to verify.</em></h2><p>Prepare a shareable project dossier with token details, source links and open questions. Submitted claims remain separate from independent verification.</p></div>
        <div className="radar-callout-card"><span>PROJECT WORKSPACE</span><strong>Build your evidence dossier.</strong><p>No wallet connection. No transaction. Creating a dossier does not submit an official Montra application or imply approval.</p><Link className="radar-btn radar-btn-primary" href="/dossier">OPEN PROJECT DOSSIER ↗</Link></div>
      </section>
      <footer className="radar-footer"><span>M✳ MONTRA LISTINGS</span><span>INDEPENDENT · EVIDENCE-LED · READ-ONLY</span><span>NOT AN OFFICIAL MONTRA PRODUCT</span></footer>
    </div>
  </main>;
}
