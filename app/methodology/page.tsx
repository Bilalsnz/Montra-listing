import Link from "next/link";

const rules = [
  ["Claimed", "Provided by a project or community source. It has not been independently confirmed."],
  ["Corroborated", "Supported by a credible public source, but not yet proven directly from the relevant on-chain state."],
  ["Verified", "Supported by reproducible public evidence, such as a contract read or transaction log."],
  ["Disputed", "Available evidence conflicts with the claim or a credible correction has been submitted."],
];

export default function MethodologyPage() {
  return <main className="site-shell">
    <header className="site-nav"><Link className="wordmark" href="/">M✳ MONTRA LISTINGS</Link><span>INDEPENDENT METHODOLOGY</span><Link href="/">← Back to overview</Link></header>
    <section className="page-intro"><p className="eyebrow">HOW WE DECIDE WHAT IS TRUE</p><h1>Evidence before<br/><em>status.</em></h1><p>Montra Listings is an independent community project. We do not represent Montra, approve listings, operate bridges, or provide market-making services.</p></section>
    <section className="method-grid">{rules.map(([name, description], i) => <article className="method-card" key={name}><span>0{i+1}</span><h2>{name}</h2><p>{description}</p></article>)}</section>
    <section className="method-notes"><h2>Important distinctions</h2><ul><li>Project-submitted information remains <b>Claimed</b> until independently checked.</li><li>“Not detected” means our configured checks found no evidence at the time checked. It is not proof that an event never happened.</li><li>Contract observations are pinned to one block number and hash; bytecode and metadata reads are made against that same block.</li><li>Shared URLs and imported JSON are untrusted snapshots. Their historical RPC labels are downgraded to Claimed until a fresh check is run in this browser.</li><li>Local browser storage and exports are user-editable and are not cryptographically signed or tamper-proof.</li><li>We do not infer Montra approval, market-maker participation, liquidity guarantees, or opening dates.</li><li>Common EIP-1967 implementation, admin, and beacon storage slots are read at the same pinned block when available. Empty or unreadable slots mean “not detected” or “check unavailable”, not proof that a contract is not a proxy.</li><li>Authoritative bridge mapping and Uniswap v4 pool monitoring remain disabled until reliable chain-specific sources and deployed addresses are confirmed.</li><li>Official listing membership will require an authoritative public Montra registry or equivalent source once published.</li></ul></section>
    <footer className="site-footer"><span>M✳ MONTRA LISTINGS</span><span>INDEPENDENT · READ-ONLY · EVIDENCE-LED</span></footer>
  </main>;
}
