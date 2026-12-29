import Link from "next/link";

const checks = [
  { name: "Official Listings registry", status: "NOT CONNECTED", tone: "yellow", detail: "No authoritative public registry or confirmed registry contract is configured." },
  { name: "Elysium market activity", status: "NOT MONITORED", tone: "blue", detail: "No listing-specific market detector is configured yet." },
  { name: "Bridge representation", status: "NOT ESTABLISHED", tone: "yellow", detail: "A token-specific authoritative route and reconcilable evidence are still required." },
];

const stages = [
  { number: "01", name: "Arriving", description: "Identify the home-chain asset, Elysium representation and intended route.", evidence: "Token identity · bridge records", tone: "blue" },
  { number: "02", name: "Seeding", description: "Observe the relevant market, pool state and current active liquidity.", evidence: "Pool initialization · liquidity events", tone: "green" },
  { number: "03", name: "Open", description: "Confirm an enabled market through authoritative state or a reproducible trade.", evidence: "Market state · timestamped swaps", tone: "yellow" },
];

export default function Home() {
  return (
    <main className="radar-shell">
      <aside className="radar-sidebar">
        <Link className="radar-brand" href="/"><span className="brand-mark">M✳</span><span>MONTRA<span className="brand-light">LISTINGS</span></span></Link>
        <div className="sidebar-label">WORKSPACE</div>
        <nav className="radar-nav">
          <a className="active" href="#overview"><span>▦</span> Overview <b>01</b></a>
          <a href="#journey"><span>⌁</span> Listing journey</a>
          <a href="#coverage"><span>◈</span> Verification coverage</a>
          <Link href="/dossier"><span>＋</span> Project dossier</Link>
        </nav>
        <div className="sidebar-label tools-label">RESOURCES</div>
        <nav className="radar-nav">
          <Link href="/methodology"><span>≋</span> Methodology</Link>
          <a href="#principles"><span>◉</span> Evidence principles</a>
        </nav>
        <div className="sidebar-bottom">
          <span className="sidebar-live-dot" />
          <div><strong>INDEPENDENT RADAR</strong><small>Public data · Read-only</small></div>
        </div>
      </aside>

      <section className="radar-main" id="overview">
        <header className="radar-topbar">
          <div className="breadcrumb">MONTRA ECOSYSTEM <span>/</span> LISTINGS INTELLIGENCE</div>
          <div className="topbar-right"><span className="chain-chip"><i /> ELYSIUM · 99901</span><Link href="/methodology">METHODOLOGY ↗</Link></div>
        </header>

        <div className="dashboard-content">
          <section className="dashboard-heading">
            <div><p className="radar-eyebrow"><span /> INDEPENDENT ECOSYSTEM INTELLIGENCE</p><h1>Listing <em>Radar</em></h1><p className="dashboard-subtitle">A clearer view of token arrival, market preparation and the evidence behind every listing claim.</p></div>
            <Link className="radar-primary-button" href="/dossier">＋ Prepare a project <span>↗</span></Link>
          </section>

          <section className="signal-strip" aria-label="Current system status">
            <div className="signal-icon">⌁</div>
            <div className="signal-copy"><strong>Verification systems are standing by</strong><span>Live listing discovery is not connected. No listings or market activity are being inferred.</span></div>
            <span className="signal-state"><i /> AWAITING AUTHORITATIVE SOURCE</span>
          </section>

          <section className="metric-grid" aria-label="Verification overview">
            <article className="metric-card"><div className="metric-top"><span>REGISTRY STATUS</span><b className="metric-icon blue">◈</b></div><strong className="metric-word">Unlinked</strong><small>No public registry configured</small><span className="metric-foot blue-text">SOURCE CONNECTION REQUIRED</span></article>
            <article className="metric-card"><div className="metric-top"><span>MARKET MONITOR</span><b className="metric-icon green">⌁</b></div><strong className="metric-word">Standby</strong><small>Listing-specific detector inactive</small><span className="metric-foot green-text">NO LIVE CLAIMS</span></article>
            <article className="metric-card"><div className="metric-top"><span>BRIDGE MAPPING</span><b className="metric-icon yellow">⇄</b></div><strong className="metric-word">Unproven</strong><small>Per-token evidence not established</small><span className="metric-foot yellow-text">REQUIRES RECONCILIATION</span></article>
            <article className="metric-card"><div className="metric-top"><span>DATA MODE</span><b className="metric-icon blue">◉</b></div><strong className="metric-word">Read-only</strong><small>Public RPC observations only</small><span className="metric-foot blue-text">NO WALLET · NO TRANSACTIONS</span></article>
          </section>

          <section className="dashboard-panel journey-panel" id="journey">
            <div className="panel-heading"><div><p className="radar-eyebrow">LISTING PIPELINE <span className="panel-index">/ 01</span></p><h2>Three stages. <em>One evidence trail.</em></h2></div><span className="panel-tag">APP-DEFINED RESEARCH LABELS</span></div>
            <div className="journey-grid">{stages.map(stage => <article className="journey-card" key={stage.number}><div className="journey-card-top"><span className="stage-number">{stage.number}</span><span className={`stage-indicator ${stage.tone}`} /></div><h3>{stage.name}</h3><p>{stage.description}</p><div className="journey-evidence"><span>REQUIRED SIGNAL</span><strong>{stage.evidence}</strong></div></article>)}</div>
            <p className="panel-note">These labels are independent research states, not official Montra statuses. A stage advances only when its required evidence can be reproduced.</p>
          </section>

          <section className="dashboard-panel coverage-panel" id="coverage">
            <div className="panel-heading"><div><p className="radar-eyebrow">SOURCE HEALTH <span className="panel-index">/ 02</span></p><h2>Verification <em>coverage</em></h2></div><Link className="panel-link" href="/methodology">HOW WE VERIFY ↗</Link></div>
            <div className="coverage-list">{checks.map(check => <article className="coverage-row" key={check.name}><div className="coverage-symbol">◈</div><div className="coverage-detail"><strong>{check.name}</strong><span>{check.detail}</span></div><span className={`coverage-badge ${check.tone}`}>{check.status}</span></article>)}</div>
            <div className="coverage-foot"><span>LAST CHECK</span><strong>No live listing source configured</strong><span className="coverage-foot-note">A missing source is not evidence that an asset or event does not exist.</span></div>
          </section>

          <section className="bottom-grid" id="principles">
            <article className="principle-card"><p className="radar-eyebrow">THE VERIFICATION RULE <span className="panel-index">/ 03</span></p><h2>Nothing is <em>verified</em> by assertion.</h2><p>Every result carries its source, timestamp, exact scope and limitations. Anyone should be able to rerun the check and compare the outcome.</p><Link className="panel-link" href="/methodology">READ THE METHODOLOGY ↗</Link></article>
            <article className="dossier-card"><div className="dossier-card-icon">＋</div><p className="radar-eyebrow">FOR PROJECT TEAMS</p><h3>Build a verifiable dossier.</h3><p>Organise token details, public evidence and open questions in a shareable preparation workspace. Creating a dossier is not an application or approval.</p><Link href="/dossier" className="radar-primary-button">Open project workspace ↗</Link></article>
          </section>

          <footer className="radar-footer"><span> M✳ MONTRA LISTINGS</span><span>INDEPENDENT · EVIDENCE-LED · READ-ONLY</span><span>NOT AN OFFICIAL MONTRA PRODUCT</span></footer>
        </div>
      </section>
    </main>
  );
}
