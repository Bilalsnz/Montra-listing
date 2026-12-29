export function decodeSignedInteger(hex,bits){if(typeof hex!=="string"||!/^[0-9a-f]{64}$/i.test(hex)||!Number.isInteger(bits)||bits<1||bits>256)throw new TypeError("Expected a 32-byte ABI word and a bit width from 1 to 256.");const width=BigInt(bits);const value=BigInt("0x"+hex)&((1n<<width)-1n);const sign=1n<<(width-1n);return ((value&sign)!==0n?value-(1n<<width):value).toString();}
export function compareObservations(a,b){return JSON.stringify(a)===JSON.stringify(b)?"Matches":"Changed";}
export function validateV4Observation(v){if(!v||v.network!=="Elysium"||v.chainId!==99901||!/^0x[0-9a-f]{40}$/i.test(v.address||"")||!/^0x[0-9a-f]{40}$/i.test(v.poolManager||"")||!Number.isFinite(Date.parse(v.checkedAt||""))||!/^0x[0-9a-f]+$/i.test(v.searchedFromBlock||"")||!/^0x[0-9a-f]+$/i.test(v.searchedToBlock||"")||!Number.isInteger(v.poolCountDetected)||v.poolCountDetected<0||typeof v.resultsTruncated!=="boolean"||!Array.isArray(v.pools)||v.pools.length>25||!Array.isArray(v.limitations)||v.limitations.length>20)return false;return v.pools.every(p=>p&&/^0x[0-9a-f]{64}$/i.test(p.poolId||"")&&/^0x[0-9a-f]{40}$/i.test(p.currency0||"")&&/^0x[0-9a-f]{40}$/i.test(p.currency1||"")&&(p.currency0.toLowerCase()===v.address.toLowerCase()||p.currency1.toLowerCase()===v.address.toLowerCase())&&/^-?\d+$/.test(p.netLiquidityDeltaFromEvents||"")&&(p.currentLiquidityRaw==null||/^\d+$/.test(p.currentLiquidityRaw))&&["complete","failed",undefined].includes(p.liquidityCheckStatus)&&(p.lastSwap==null||p.lastSwap.timestamp==null||Number.isFinite(p.lastSwap.timestamp)));}
export function deriveLifecycle(events,now=Date.now()){
 const dispositions=new Map();
 for(const e of events){if(e.action==="status_changed"&&e.relatedEventId)dispositions.set(e.relatedEventId,e.disposition);}
 const active=events.filter(e=>e.action==="evidence_added"&&(dispositions.get(e.id)??e.disposition)==="active");
 if(!active.length)return "UNKNOWN";
 const failure=[...events].filter(e=>e.checkFailure?.checkedAt).sort((a,b)=>Date.parse(b.checkFailure.checkedAt)-Date.parse(a.checkFailure.checkedAt))[0];
 const successes=active.map(e=>Math.max(Date.parse(e.verification?.checkedAt||""),Date.parse(e.v4?.checkedAt||""))).filter(Number.isFinite);
 const lastSuccess=successes.length?Math.max(...successes):0;
 if(failure&&Date.parse(failure.checkFailure.checkedAt)>lastSuccess)return "UNKNOWN";
 const fresh=(value)=>{const time=Date.parse(value||"");return Number.isFinite(time)&&time<=now+5*60*1000&&now-time<=24*60*60*1000;};
 const contracts=active.filter(e=>e.confidence==="verified"&&e.verification?.method==="elysium_rpc"&&e.verification.chainId===99901&&e.verification.contractFound===true&&fresh(e.verification.checkedAt));
 const contract=contracts.sort((a,b)=>Date.parse(b.verification.checkedAt)-Date.parse(a.verification.checkedAt))[0];
 if(!contract)return active.some(e=>e.sourceType==="project_submission"||e.sourceType==="official_announcement"||e.sourceType==="public_api")?"ARRIVING":"UNKNOWN";
 const address=contract.verification.address.toLowerCase();
 const v4Events=active.filter(e=>e.confidence==="verified"&&e.v4&&validateV4Observation(e.v4)&&e.v4.address.toLowerCase()===address&&fresh(e.v4.checkedAt));
 const v4Event=v4Events.sort((a,b)=>Date.parse(b.v4.checkedAt)-Date.parse(a.v4.checkedAt))[0];
 if(!v4Event)return active.some(e=>e.v4)?"UNKNOWN":"ARRIVING";
 const observation=v4Event.v4;
 if(observation.resultsTruncated)return "UNKNOWN";
 const pools=observation.pools;
 if(observation.poolCountDetected===0||pools.length===0)return observation.windowComplete===true?"ARRIVING":"UNKNOWN";
 if(observation.poolCountDetected!==pools.length)return "UNKNOWN";
 if(pools.some(p=>p.liquidityCheckStatus!=="complete"||p.currentLiquidityRaw===null))return "UNKNOWN";
 const activePools=pools.filter(p=>BigInt(p.currentLiquidityRaw)>0n);
 if(!activePools.length)return "ARRIVING";
 const cutoff=Math.floor((now-7*86400000)/1000);
 const recentSwapObserved=activePools.some(p=>p.lastSwap?.timestamp!==null&&p.lastSwap?.timestamp!==undefined&&p.lastSwap.timestamp>=cutoff&&p.lastSwap.timestamp<=Math.floor(now/1000));
 const recentSwap=activePools.some(p=>p.lastSwap?.timestamp!==null&&p.lastSwap?.timestamp!==undefined&&p.lastSwap.timestamp>=cutoff&&p.lastSwap.timestamp<=Math.floor(now/1000)&&/^[1-9]\d*$/.test(p.lastSwap.activeLiquidityAtLastSwap||"0"));
 if(recentSwapObserved&&!recentSwap)return "UNKNOWN";
 if(recentSwap)return "OPEN";
 if(observation.windowComplete!==true)return "UNKNOWN";
 if(pools.some(p=>p.lastSwap&&p.lastSwap.timestamp===null))return "UNKNOWN";
 return "SEEDING";
}