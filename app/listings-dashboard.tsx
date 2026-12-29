"use client";

import { useEffect, useState } from "react";

type Token = { address:string; name:string; symbol:string; marketCapUsd?:string|number|null; volume24hUsd?:string|number|null; holders?:number|null; swaps?:number|null; launchedAt?:number|null };
type Feed = { status:"connected"|"unavailable"; source?:string; sourceUrl?:string; chainId?:number; checkedAt?:string; returned?:number; total?:number; page?:number; pages?:number|null; tokens?:Token[]; scope?:string; limitations?:string[]; error?:string };
const compact=(v:number|null|undefined)=>v==null?"—":new Intl.NumberFormat("en-US",{notation:"compact",maximumFractionDigits:1}).format(v);
const money=(v:string|number|null|undefined)=>{if(v==null||v==="")return "—";const n=Number(v);return Number.isFinite(n)?new Intl.NumberFormat("en-US",{style:"currency",currency:"USD",maximumFractionDigits:n<1?8:2}).format(n):"—"};
const date=(v:number|null|undefined)=>v?new Date(v).toLocaleString(undefined,{dateStyle:"medium",timeStyle:"short"}):"—";

export default function ListingsDashboard(){
 const [feed,setFeed]=useState<Feed|null>(null),[loading,setLoading]=useState(true);
 useEffect(()=>{let active=true;const load=async()=>{try{const response=await fetch("/api/sources/montra-market",{cache:"no-store"});if(!response.ok)throw new Error("Market API returned HTTP "+response.status);const data=await response.json() as Feed;if(active)setFeed(data);}catch(e){if(active)setFeed({status:"unavailable",error:e instanceof Error?e.message:"The market feed could not be reached."});}finally{if(active)setLoading(false);}};void load();const timer=window.setInterval(load,60000);return()=>{active=false;window.clearInterval(timer);};},[]);
 const connected=feed?.status==="connected",tokens=feed?.tokens??[];
 return <>
 <section className="radar-section" id="market-discovery">
  <div className="radar-section-head"><div><p className="radar-kicker">LIVE DATA / ELYSIUM MARKET DISCOVERY</p><h2>Public market <em>feed.</em></h2></div><div className="radar-section-meta"><b className={connected?"green-text":"yellow-text"}>{loading?"CONNECTING…":connected?"MARKET API CONNECTED":"MARKET API UNAVAILABLE"}</b></div></div>
  <div className="market-feed-note"><div><strong>Montra Launch public indexer</strong><p>{feed?.scope??"Connecting to Montra Launch's documented, read-only public API. Market discovery is separate from official Listings membership."}</p></div><div className="market-feed-meta"><span>CHAIN <b>99901</b></span><span>RECORDS <b>{connected?compact(feed.returned)+" / "+compact(feed.total)+" total":"—"}</b></span><span>REFRESH <b>{feed?.checkedAt?date(Date.parse(feed.checkedAt)):"—"}</b></span></div></div>
  {feed?.error&&<div className="market-feed-error" role="status">{feed.error}</div>}
  {connected&&tokens.length>0?<><div className="explorer-toolbar market-feed-toolbar"><span className="explorer-count">NEWEST MARKET TOKENS · PAGE {feed.page??1}{feed.pages?" OF "+feed.pages:""}</span><span className="explorer-count">PUBLIC API · DISCOVERY ONLY</span></div><div className="explorer-table-wrap"><table className="explorer-table market-feed-table"><thead><tr><th>ASSET</th><th>MARKET CAP</th><th>24H VOLUME</th><th>HOLDERS</th><th>SWAPS</th><th>LAUNCHED</th></tr></thead><tbody>{tokens.map(t=><tr key={t.address}><td><div className="market-token-name"><strong>{t.name}</strong><span>{t.symbol} · <code>{t.address.slice(0,6)}…{t.address.slice(-4)}</code></span></div></td><td>{money(t.marketCapUsd)}</td><td>{money(t.volume24hUsd)}</td><td>{compact(t.holders)}</td><td>{compact(t.swaps)}</td><td>{date(t.launchedAt)}</td></tr>)}</tbody></table></div></>:!loading&&connected?<p className="market-feed-empty">The source is connected, but returned no token records for this page.</p>:loading?<p className="market-feed-empty">Checking the documented Montra public API…</p>:null}
  <div className="market-feed-foot"><a href="https://montramarkets.xyz/docs/api" target="_blank" rel="noreferrer">SOURCE DOCUMENTATION ↗</a><span>Market discovery only · Not official Listings membership</span></div>
  {feed?.limitations?.map((item,i)=><p className="market-feed-limitation" key={i}>{item}</p>)}
 </section>
 <section className="radar-stats" aria-label="Market discovery and lifecycle coverage">
  <article><span>MARKET TOKENS INDEXED</span><strong>{connected?compact(feed.total):"—"}</strong><small>{connected? "Public indexer · "+compact(feed.returned)+" records sampled below":"Market API unavailable"}</small></article>
  <article><span>ARRIVING</span><strong className="yellow-text">NOT TRACKED</strong><small>No authoritative registry or candidate evidence feed</small></article>
  <article><span>SEEDING</span><strong className="yellow-text">NOT TRACKED</strong><small>No verified listing-specific liquidity event feed</small></article>
  <article><span>OPEN MARKETS</span><strong className="yellow-text">NOT TRACKED</strong><small>No listing-specific reproducible market monitor</small></article>
  <article className="stats-note"><span>DATA INTEGRITY</span><strong><i/> NO INVENTED RECORDS</strong><small>Market discovery is not listing approval.</small></article>
 </section>
 <section className="radar-section" id="explorer">
  <div className="radar-section-head"><div><p className="radar-kicker">01 / LISTING EXPLORER</p><h2>Explore the <em>pipeline.</em></h2></div><div className="radar-section-meta">MARKET SOURCE <b className={connected?"green-text":"yellow-text"}>{loading?"CONNECTING…":connected?"CONNECTED":"UNAVAILABLE"}</b></div></div>
  <div className="explorer-toolbar"><div className="explorer-tabs"><button className="active" type="button" aria-current="page">MARKET DISCOVERY</button><button type="button" disabled title="No authoritative Arriving evidence feed is available">ARRIVING · NOT TRACKED</button><button type="button" disabled title="No verified Seeding event feed is available">SEEDING · NOT TRACKED</button><button type="button" disabled title="No reproducible Open market monitor is available">OPEN · NOT TRACKED</button></div><span className="explorer-count">{connected?compact(feed.returned)+" DISCOVERY RECORDS · NOT VERIFIED LISTINGS":"MARKET SOURCE NOT AVAILABLE"}</span></div>
  <div className="explorer-table-wrap"><table className="explorer-table"><thead><tr><th>ASSET / PROJECT</th><th>STAGE</th><th>REPRESENTATION</th><th>MARKET EVIDENCE</th><th>LAST SOURCE CHECK</th></tr></thead><tbody>{connected&&tokens.length?tokens.map(t=><tr key={t.address}><td><div className="market-token-name"><strong>{t.name}</strong><span>{t.symbol} · <code>{t.address.slice(0,6)}…{t.address.slice(-4)}</code></span></div></td><td><span className="yellow-text">NOT ESTABLISHED</span></td><td>Not independently established</td><td>MCap {money(t.marketCapUsd)} · Vol {money(t.volume24hUsd)}</td><td>{feed.checkedAt?date(Date.parse(feed.checkedAt)):"—"}</td></tr>):<tr><td colSpan={5}><div className="explorer-empty"><span className="empty-mark">⌕</span><strong>{loading?"Connecting to market discovery…":connected?"No market records returned":"Market discovery source unavailable"}</strong><p>{connected?"The API returned no records on this page.":"Market data could not be loaded. Official Listings membership and lifecycle stages remain unverified."}</p><a href="/methodology">HOW RECORDS ARE VERIFIED ↗</a></div></td></tr>}</tbody></table></div>
  <p className="market-feed-limitation">These are public market-indexer records only. Their presence does not establish Montra Listings membership, approval, bridge backing, Arriving, Seeding or Open status.</p>
 </section>
 </>;
}
