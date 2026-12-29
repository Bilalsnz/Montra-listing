import Link from "next/link";
import DossierBuilder from "./DossierBuilder";
import CandidateLedger from "./CandidateLedger";

export default function DossierPage() {
  return <main className="site-shell">
    <header className="site-nav"><Link className="wordmark" href="/">M✳ MONTRA LISTINGS</Link><span>PROJECT READINESS</span><Link href="/">← Back to overview</Link></header>
    <section className="page-intro dossier-intro"><p className="eyebrow">INDEPENDENT PROJECT PREPARATION</p><h1>Build your<br/><em>evidence file.</em></h1><p>Organize your public token information, run a basic Elysium contract read, and export a dossier that separates project claims from independently observed facts.</p></section>
    <DossierBuilder />
    <CandidateLedger />
    <footer className="site-footer"><span>M✳ MONTRA LISTINGS</span><span>INDEPENDENT · READ-ONLY · EVIDENCE-LED</span><Link href="/methodology">Verification methodology ↗</Link></footer>
  </main>;
}
