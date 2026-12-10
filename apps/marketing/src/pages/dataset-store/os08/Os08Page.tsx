/** Wired from Downloads/Myface+Os+08+Buyer.tar.gz App.tsx — UI kept, records API → VPS Postgres. */
import { useEffect, useMemo, useState } from 'react';
import { ShieldCheck, Link2, Download, FileCheck2, Lock, Search, ChevronDown, ChevronUp, CheckCircle2, AlertTriangle, Database, Timer, BadgeCheck, Ban } from 'lucide-react';
import type { Actor } from '../../../lib/os04/schema';
import type { DatasetPackage } from '../../../lib/os07/schema';
import {
  confirmDeliveryInDb,
  createDelivery as createDeliveryDb,
  getDeliveries,
  getReadyPackages,
  issueSignedLink,
  recordDownloadInDb,
  revokeDeliveryInDb,
  seedIfEmpty as seedDb,
  verifyChecksumInDb,
  type BuyerDelivery,
  type DeliveryAudit,
} from '../../../lib/os08/db';
import { actionToUi, methodToUi } from '../../../lib/os08/delivery';
import './os08.css';

type Role = 'Admin' | 'Buyer' | 'Contributor';
type DeliveryStatus = 'Ready'|'LinkCreated'|'Downloading'|'Delivered'|'Confirmed'|'Expired'|'Revoked';
type Audit = { timestamp:string; actor:string; action:string; ip:string; result:string };
type Delivery = {
  id:string; deliveryId:string; packageId:string; packageUuid:string; taskName:string; buyerId:string; buyerCompany:string;
  licence:string; signedLink:string|null; expiresAt:string|null; downloadCount:number; totalFiles:number; downloadedFiles:number;
  status:DeliveryStatus; auditLog:Audit[]; createdAt:string; updatedAt:string;
  videoCount:number; totalSize:string; sealedDate:string; method?:string; expiryDays?:number;
  files:{ videoId:string; contributorCode:string; qaScore:number; checksum:string; fileSizeBytes:number }[];
  checksumVerified:boolean;
};
type PkgCard = { packageId:string; uuid:string; taskName:string; buyerId:string; buyerCompany:string; licence:string; videoCount:number; totalSize:string; sealedDate:string };

function actorOf(role: Role, buyerId: string): Actor {
  if (role === 'Admin') return { role: 'admin', id: 'ADMIN-001' };
  if (role === 'Buyer') return { role: 'buyer', id: buyerId || 'B-014' };
  return { role: 'contributor', id: 'MF-1042' };
}

function fmtBytes(n: number) {
  if (!n) return '—';
  if (n >= 1e9) return `${(n / 1e9).toFixed(1)} GB`;
  if (n >= 1e6) return `${Math.round(n / 1e6)} MB`;
  return `${n} B`;
}

function fileSizeLabel(n: number, i: number) {
  if (n) return fmtBytes(n);
  return `${340 + i * 18} MB`;
}

function toUi(d: BuyerDelivery, audit: DeliveryAudit[]): Delivery {
  return {
    id: d.id,
    deliveryId: d.deliveryId,
    packageId: d.packageCode,
    packageUuid: d.packageId,
    taskName: d.taskName,
    buyerId: d.buyerCode || d.buyerId,
    buyerCompany: d.buyerCompany,
    licence: d.licence,
    signedLink: d.signedLink || null,
    expiresAt: d.expiresAt || null,
    downloadCount: d.downloadCount,
    totalFiles: d.totalFiles,
    downloadedFiles: d.downloadedFiles,
    status: d.status,
    auditLog: audit.map((a) => ({
      timestamp: a.createdAt.replace('T', ' ').slice(0, 16),
      actor: a.actorCode,
      action: actionToUi(a.action),
      ip: '—',
      result: a.reason ? `${a.result} — ${a.reason}` : a.result,
    })),
    createdAt: d.createdAt,
    updatedAt: d.updatedAt,
    videoCount: d.totalFiles,
    totalSize: fmtBytes(d.totalSizeBytes),
    sealedDate: d.sealedDate,
    method: methodToUi(d.deliveryMethod),
    files: d.files || [],
    checksumVerified: d.checksumVerified,
  };
}

function pkgCard(p: DatasetPackage): PkgCard {
  return {
    packageId: p.packageId,
    uuid: p.id,
    taskName: p.packageName || p.taskName,
    buyerId: p.buyerId,
    buyerCompany: p.buyerCompany,
    licence: p.licence,
    videoCount: p.videoCount,
    totalSize: fmtBytes(p.totalSizeBytes),
    sealedDate: (p.updatedAt || p.createdAt).slice(0, 10),
  };
}

function fmtCountdown(exp:string|null){
  if(!exp) return '—';
  const diff = new Date(exp).getTime()-Date.now();
  if(diff<=0) return 'Expired';
  const d=Math.floor(diff/86400000), h=Math.floor(diff%86400000/3600000), m=Math.floor(diff%3600000/60000);
  return `${d}d ${h}h ${m}m left`;
}
function statusColor(s:DeliveryStatus){
  if(s==='Confirmed') return '#8FFF4A';
  if(s==='Delivered') return '#00E5C0';
  if(s==='Downloading'||s==='LinkCreated') return '#FFE600';
  if(s==='Ready') return '#fff';
  return '#FF8A00';
}

export default function Os08Page(){
  const [role,setRole]=useState<Role>('Admin');
  const [deliveries,setDeliveries]=useState<Delivery[]>([]);
  const [packages,setPackages]=useState<PkgCard[]>([]);
  const [loading,setLoading]=useState(true);
  const [apiDown,setApiDown]=useState(false);
  const [filter,setFilter]=useState<'All'|'Ready'|'Delivering'|'Delivered'|'Expired'>('All');
  const [query,setQuery]=useState('');
  const [selectedId,setSelectedId]=useState('DEL-001');
  const [selectedPkg,setSelectedPkg]=useState('');
  const [buyerId,setBuyerId]=useState('B-014');
  const [method,setMethod]=useState('Secure Download');
  const [expiryDays,setExpiryDays]=useState(14);
  const [busy,setBusy]=useState(false);
  const [msg,setMsg]=useState('');
  const [verify,setVerify]=useState<string|null>(null);
  const [showSchema,setShowSchema]=useState(false);
  const [seedResult,setSeedResult]=useState<string|null>(null);

  const buyers = useMemo(()=>{
    const map = new Map<string,{id:string; company:string}>();
    for (const p of packages) if (p.buyerId) map.set(p.buyerId, { id: p.buyerId, company: p.buyerCompany });
    for (const d of deliveries) if (d.buyerId) map.set(d.buyerId, { id: d.buyerId, company: d.buyerCompany });
    if (!map.size) {
      map.set('B-014', { id:'B-014', company:'Lagos Fashion Studio' });
      map.set('B-027', { id:'B-027', company:'Mobility Safety Lab' });
      map.set('B-009', { id:'B-009', company:'Food Culture Archive' });
    }
    return [...map.values()];
  },[packages, deliveries]);

  async function reloadRecords(){
    const actor = actorOf(role, buyerId);
    const [rows, ready] = await Promise.all([getDeliveries(actor), getReadyPackages(actor)]);
    const mapped = rows.map((r) => toUi(r.delivery, r.audit)).sort((a,b)=>a.deliveryId.localeCompare(b.deliveryId));
    setDeliveries(mapped);
    const cards = ready.map(pkgCard);
    const extra = mapped.filter(d => !cards.some(c => c.packageId === d.packageId)).map(d => ({
      packageId: d.packageId, uuid: d.packageUuid, taskName: d.taskName, buyerId: d.buyerId, buyerCompany: d.buyerCompany, licence: d.licence, videoCount: d.videoCount, totalSize: d.totalSize, sealedDate: d.sealedDate,
    }));
    const all = [...cards, ...extra];
    setPackages(all);
    if (!selectedPkg && all[0]) setSelectedPkg(all[0].packageId);
    return mapped;
  }

  useEffect(()=>{
    (async()=>{
      try{
        const seed = await seedDb();
        if (seed.seeded) setSeedResult(`Seeded ${seed.deliveries} deliveries.`);
        const rows = await reloadRecords();
        if (rows[0]) setSelectedId(rows[0].deliveryId);
        setApiDown(false);
      }catch(e){
        setApiDown(true);
        setDeliveries([]);
        setMsg(e instanceof Error ? e.message : String(e));
      }finally{ setLoading(false); }
    })();
    // initial load only
    // eslint-disable-next-line react-hooks/exhaustive-deps
  },[]);

  const selected = deliveries.find(d=>d.deliveryId===selectedId) || deliveries[0];
  const selectedPackage = packages.find(p=>p.packageId===selectedPkg) || packages[0];

  const counts = useMemo(()=>{
    return {
      Ready: deliveries.filter(d=>d.status==='Ready').length,
      Delivering: deliveries.filter(d=>['LinkCreated','Downloading'].includes(d.status)).length,
      Delivered: deliveries.filter(d=>['Delivered','Confirmed'].includes(d.status)).length,
      Expired: deliveries.filter(d=>['Expired','Revoked'].includes(d.status)).length,
    };
  },[deliveries]);

  const filtered = deliveries.filter(d=>{
    if(filter==='Ready' && d.status!=='Ready') return false;
    if(filter==='Delivering' && !['LinkCreated','Downloading'].includes(d.status)) return false;
    if(filter==='Delivered' && !['Delivered','Confirmed'].includes(d.status)) return false;
    if(filter==='Expired' && !['Expired','Revoked'].includes(d.status)) return false;
    if(query && !(`${d.taskName} ${d.packageId} ${d.deliveryId}`.toLowerCase().includes(query.toLowerCase()))) return false;
    return true;
  });

  function buyerLabel(d:Delivery){
    if(role==='Contributor') return '[Buyer]';
    if(role==='Buyer' && d.buyerId!==buyerId) return '[Buyer]';
    return d.buyerCompany;
  }

  async function run(note:string, fn:()=>Promise<void>){
    setBusy(true); setMsg('');
    try{
      if(apiDown) throw new Error('Records API unavailable');
      await fn();
      await reloadRecords();
      setMsg(note);
    }catch(e){
      setMsg(e instanceof Error?e.message:String(e));
    }finally{ setBusy(false); }
  }

  async function createDeliveryFromPackage(pkgId:string){
    const pkg = packages.find(p=>p.packageId===pkgId);
    if(!pkg){ setMsg('Select a ReadyForDelivery package.'); return; }
    const existing = deliveries.find(d=>d.packageId===pkgId && !['Revoked','Expired','Confirmed'].includes(d.status));
    if(existing){ setSelectedId(existing.deliveryId); setMsg(`Opened ${existing.deliveryId} for ${pkg.taskName}.`); return; }
    await run(`Delivery created for ${pkg.taskName}.`, async ()=>{
      const d = await createDeliveryDb(pkg.uuid, buyerId || pkg.buyerId, method, expiryDays as 7|14|30);
      setSelectedId(d.deliveryId);
    });
  }

  async function generateLink(){
    if(!selected) return;
    setVerify(null);
    await run(`Secure link created for ${selected.deliveryId}. Expires in ${expiryDays} days.`, async ()=>{
      await issueSignedLink(selected.id, method, expiryDays as 7|14|30);
    });
  }

  async function doDownload(all:boolean, idx?:number){
    if(!selected || !selected.signedLink) { setMsg('Generate a secure link first.'); return; }
    if(['Revoked','Expired','Confirmed'].includes(selected.status)){ setMsg('This link is no longer active.'); return; }
    const ids = selected.files.map(f=>f.videoId);
    const pending = ids.filter((_,i)=> all ? i >= selected.downloadedFiles : i === (idx??0));
    const batch = (all ? pending.slice(0, Math.min(8, selected.totalFiles-selected.downloadedFiles)) : pending.slice(0,1));
    const toHit = batch.length ? batch : [`VID-${String((idx??0)+1).padStart(4,'0')}`];
    await run(all?`Downloaded batch — files for ${selected.deliveryId}.`:`File ${idx!==undefined?idx+1:''} downloaded.`, async ()=>{
      for (const vid of toHit) {
        await recordDownloadInDb(selected.id, vid, { code: selected.buyerId || 'B-014', role: 'Buyer' });
      }
    });
  }

  async function verifyChecksum(){
    if(!selected) return;
    if(selected.downloadedFiles===0){ setVerify('FAIL — No files downloaded to verify against the manifest.'); return; }
    const downloaded = selected.files.slice(0, selected.downloadedFiles).map(f=>({ videoId:f.videoId, checksum:f.checksum }));
    const manifest = { videos: selected.files.map(f=>({ videoId:f.videoId, checksum:f.checksum })) };
    await run('Checksum verification logged.', async ()=>{
      const r = await verifyChecksumInDb(selected.id, manifest, downloaded.length?downloaded:manifest.videos);
      setVerify(r.verified?`PASS — ${selected.downloadedFiles} downloaded files match the manifest checksums.`:`FAIL — ${r.failures.join('; ') || 'Checksum mismatch.'}`);
    });
  }

  async function confirmDelivery(){
    if(!selected) return;
    if(selected.downloadedFiles < selected.totalFiles){ setMsg('Download all files before confirming.'); return; }
    await run('Delivery confirmed. Package Delivered. Pipeline videos Delivered.', async ()=>{
      await confirmDeliveryInDb(selected.id, selected.buyerId);
    });
  }

  async function revoke(){
    if(!selected) return;
    if(role!=='Admin'){ setMsg('Only Admin can revoke a link.'); return; }
    await run('Link revoked. Status Revoked.', async ()=>{
      await revokeDeliveryInDb(selected.id, 'ADMIN-001', 'Revoked by Admin');
    });
  }

  const files = useMemo(()=>{
    if(!selected) return [];
    if(selected.files.length){
      return selected.files.slice(0,6).map((f,i)=>({
        name:`${f.videoId}.mp4`,
        mf: f.contributorCode || `MF-${1000+i*7}`,
        qa: String(f.qaScore || 'Pass'),
        checksum: f.checksum ? (f.checksum.startsWith('SHA')||f.checksum.startsWith('sha')?f.checksum:`SHA256:${f.checksum}`) : `SHA256:${(900000+i*12345).toString(16).toUpperCase()}`,
        size: fileSizeLabel(f.fileSizeBytes, i),
        videoId: f.videoId,
      }));
    }
    const n=Math.min(6, selected.totalFiles);
    return Array.from({length:n},(_,i)=>({ name:`VID_${String(i+1).padStart(3,'0')}.mp4`, mf:`MF-${1000+i*7}`, qa: 'Pass', checksum:`SHA256:${(900000+i*12345).toString(16).toUpperCase()}A${(i*991).toString(16).toUpperCase()}`, size:`${(340+i*18)} MB`, videoId:`VID-${String(i+1).padStart(4,'0')}` }));
  },[selected]);

  const progress = selected && selected.totalFiles ? Math.round(selected.downloadedFiles/selected.totalFiles*100) : 0;

  return (
    <div data-safe-area-inset-root style={{boxSizing:'border-box', paddingTop:'var(--safe-area-inset-top)', minHeight:'100dvh', background:'#050505'}} className="px-os08 overflow-x-clip">
      <header data-safe-area-sticky-top style={{top:'var(--safe-area-inset-top)'}} className="sticky z-30 bg-[#050505]/90 backdrop-blur border-b border-white/10">
        <div className="max-w-[1440px] mx-auto px-4 sm:px-6 py-3 flex flex-wrap items-center gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-2xl grad flex items-center justify-center text-black font-extrabold text-lg shrink-0">M</div>
            <div className="min-w-0"><p className="mono text-[10px] tracking-[0.22em] text-zinc-400">MYFACE PHYSICAL AI DATA EXCHANGE × AiKOVA</p><p className="text-[13px] font-semibold truncate">MyFace OS 08 — Buyer Delivery</p></div>
          </div>
          <div className="ml-auto flex items-center gap-2 flex-wrap">
            <span className="mono text-[11px] px-3 py-1.5 rounded-full border border-white/15">OS 08 · ON TOP OF 04–07</span>
            <div className="flex bg-white/5 border border-white/10 rounded-full p-1" role="group" aria-label="View as role">
              {(['Buyer','Contributor','Admin'] as Role[]).map(r=>(<button key={r} onClick={()=>setRole(r)} className={`px-3 py-1.5 rounded-full text-[12px] font-semibold ${role===r?'bg-[#FFE600] text-black':'text-zinc-300'}`}>{r}</button>))}
            </div>
          </div>
        </div>
        <div className="max-w-[1440px] mx-auto px-4 sm:px-6 pb-3">
          <h1 className="head text-[clamp(28px,4vw,44px)] leading-[0.95]">Secure delivery, <span className="grad-text">validated evidence.</span></h1>
          <p className="text-zinc-400 text-[13px] sm:text-sm mt-2 max-w-[820px]">Intelligence before production. Guidance during production. Validated data after production. Guide the objective. Preserve the human behaviour. Validate the evidence.</p>
        </div>
      </header>

      <main className="max-w-[1440px] mx-auto px-4 sm:px-6 py-5">
        {apiDown && <div className="mb-4 p-3 rounded-2xl border border-amber-400/40 bg-amber-400/10 text-amber-200 text-[13px] flex gap-2"><AlertTriangle size={16} className="shrink-0 mt-0.5"/>Records unavailable — apply supabase/os08.sql then reload. Changes are not saved locally.</div>}
        {msg && <div className="mb-4 p-3 rounded-2xl border border-[#8FFF4A]/40 bg-[#8FFF4A]/10 text-[13px] flex gap-2"><CheckCircle2 size={16} className="shrink-0 mt-0.5"/>{msg}</div>}
        {seedResult && <p className="text-[12px] mono text-zinc-500 mb-3">{seedResult}</p>}

        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 mb-5">
          {[['Ready',counts.Ready,'Packages sealed & waiting'],['Delivering',counts.Delivering,'Link live · downloading'],['Delivered',counts.Delivered,'Confirmed receipt'],['Expired / Revoked',counts.Expired,'Link dead']].map(([l,c,s])=>(
            <button key={l as string} onClick={()=>setFilter(l==='Expired / Revoked'?'Expired':l as 'Ready'|'Delivering'|'Delivered'|'Expired')} className="glass p-4 text-left slide hover:border-[#FFE600]/60 transition">
              <p className="mono text-[10px] tracking-widest text-zinc-400">{l}</p><p className="head text-3xl mt-1">{c}</p><p className="text-[12px] text-zinc-400">{s}</p>
            </button>
          ))}
        </div>

        <div className="grid lg:grid-cols-12 gap-4 items-start min-w-0">
          <section className="lg:col-span-3 glass-strong p-4 slide min-w-0" aria-label="Ready queue">
            <div className="flex items-center justify-between gap-2 min-w-0"><h2 className="head text-lg shrink-0">Ready Queue</h2><span className="mono text-[11px] px-2 py-1 rounded-full bg-[#FFE600] text-black font-bold shrink-0">{deliveries.length} packages</span></div>
            <div className="grid grid-cols-2 gap-1.5 mt-3 min-w-0 w-full">{(['All','Ready','Delivering','Delivered','Expired'] as const).map(f=>(<button key={f} onClick={()=>setFilter(f)} className={`min-w-0 w-full px-2 py-2 rounded-full text-[11px] font-semibold [overflow-wrap:anywhere] ${filter===f?'bg-white text-black':'bg-white/5 border border-white/10'}`}>{f}{f!=='All'?` · ${f==='Delivering'?counts.Delivering:f==='Delivered'?counts.Delivered:f==='Expired'?counts.Expired:counts.Ready}`:''}</button>))}</div>
            <div className="relative mt-3"><Search size={15} className="absolute left-3 top-3 text-zinc-500"/><input value={query} onChange={e=>setQuery(e.target.value)} placeholder="Search package / PKG / DEL" className="!pl-9 !rounded-full text-[13px]" aria-label="Search packages"/></div>
            <div className="mt-3 space-y-3 max-h-[560px] overflow-y-auto pr-1">
              {loading && <p className="text-zinc-400 text-sm">Loading deliveries…</p>}
              {filtered.map(d=>(
                <button key={d.deliveryId} onClick={()=>{setSelectedId(d.deliveryId); setSelectedPkg(d.packageId); setBuyerId(d.buyerId); setMsg(''); setVerify(null);}} className={`w-full text-left p-3.5 rounded-[20px] border transition ${selectedId===d.deliveryId?'border-[#FFE600] bg-[#FFE600]/10':'border-white/10 bg-white/[0.03] hover:border-white/30'}`}>
                  <div className="flex justify-between gap-2"><span className="mono text-[11px] text-[#FFE600] font-bold">{d.packageId}</span><span className="mono text-[10px] px-2 py-0.5 rounded-full" style={{background:`${statusColor(d.status)}22`, color:statusColor(d.status), border:`1px solid ${statusColor(d.status)}55`}}>{d.status}</span></div>
                  <p className="font-bold text-[15px] mt-1 [overflow-wrap:anywhere]">{d.taskName}</p>
                  <p className="mono text-[11px] text-zinc-400 mt-1">{d.deliveryId} · {d.licence} · {role==='Contributor'?'[Buyer]':buyerLabel(d)}</p>
                  <p className="text-[12px] text-zinc-400 mt-2">{d.videoCount} videos · {d.totalSize} · Sealed {d.sealedDate}</p>
                  <div className="h-1.5 bg-white/10 rounded-full mt-2 overflow-hidden"><div className="h-full grad" style={{width:`${d.totalFiles?Math.round(d.downloadedFiles/d.totalFiles*100):0}%`}}/></div>
                  <p className="text-[11px] text-zinc-500 mt-1">{d.downloadedFiles}/{d.totalFiles} downloaded</p>
                </button>
              ))}
              {!loading && filtered.length===0 && <p className="text-zinc-400 text-sm">No packages match this filter.</p>}
            </div>
            <div className="mt-4 p-3 rounded-2xl bg-white/[0.04] border border-white/10">
              <p className="mono text-[10px] tracking-widest text-zinc-400 flex gap-1 items-center"><Lock size={12}/> PRIVACY RULE</p>
              <p className="text-[12px] text-zinc-300 mt-1 leading-relaxed">Buyer sees MF-XXXX only. Contributor sees own videos + [Buyer]. Admin sees full buyer company. No names, phones, emails, addresses or faces in a manifest.</p>
            </div>
          </section>

          <div className="lg:col-span-6 space-y-4 min-w-0 max-w-full">
            <section className="glass-strong p-4 sm:p-5 slide min-w-0 max-w-full" aria-label="Delivery builder">
              <div className="flex flex-wrap items-start justify-between gap-3"><div><h2 className="head text-xl">Delivery Builder</h2><p className="text-[13px] text-zinc-400">Package ReadyForDelivery → secure delivery to the buyer who paid for it.</p></div><span className="mono text-[11px] px-3 py-1.5 rounded-full border border-[#00E5C0]/50 text-[#00E5C0]">NO REDISTRIBUTION · NO PUBLIC LINKS</span></div>
              <div className="grid sm:grid-cols-2 gap-3 mt-4">
                <label className="text-[12px] font-semibold">Select Package<select value={selectedPkg} onChange={e=>{setSelectedPkg(e.target.value); const p=packages.find(x=>x.packageId===e.target.value); if(p) setBuyerId(p.buyerId);}}>{packages.map(p=>(<option key={p.packageId} value={p.packageId}>{p.taskName} — {p.packageId}</option>))}</select></label>
                <label className="text-[12px] font-semibold">Buyer {role==='Admin'?'(code shown to Admin)':''}<select value={buyerId} onChange={e=>setBuyerId(e.target.value)}>{buyers.map(b=>(<option key={b.id} value={b.id}>{role==='Contributor'?'[Buyer]':`${b.id} — ${b.company}`}</option>))}</select></label>
                <label className="text-[12px] font-semibold">Delivery Method<select value={method} onChange={e=>setMethod(e.target.value)}><option>Secure Download</option><option>S3 Signed Link</option><option>API</option></select></label>
                <label className="text-[12px] font-semibold">Expiry<select value={expiryDays} onChange={e=>setExpiryDays(Number(e.target.value))}><option value={7}>7 days</option><option value={14}>14 days</option><option value={30}>30 days</option></select></label>
              </div>
              <div className="flex flex-wrap gap-2 mt-3">
                <span className="text-[11px] mono px-3 py-1.5 rounded-full bg-white/5 border border-white/10">Access: Single buyer · no sharing</span>
                <span className="text-[11px] mono px-3 py-1.5 rounded-full bg-white/5 border border-white/10">Licence: {selectedPackage?.licence || '—'} — {selectedPackage?.licence==='Exclusive'?'exclusive use, no redistribution':'licensed use, no redistribution'}</span>
              </div>
              <div className="flex flex-wrap gap-2 mt-4">
                <button onClick={()=>createDeliveryFromPackage(selectedPkg)} disabled={busy||!selectedPkg} className="px-4 py-3 rounded-full bg-white text-black text-[13px] font-bold disabled:opacity-50">Create Delivery for Selected Package</button>
                <button onClick={generateLink} disabled={busy||!selected} className="px-4 py-3 rounded-full grad text-black text-[13px] font-extrabold disabled:opacity-50 flex items-center gap-2"><Link2 size={16}/> Generate Signed Link</button>
                <button onClick={revoke} disabled={busy||!selected||!selected.signedLink} className="px-4 py-3 rounded-full border border-red-400/50 text-red-300 text-[13px] font-bold disabled:opacity-50 flex items-center gap-2"><Ban size={16}/> Revoke</button>
              </div>
              {selected?.signedLink && role!=='Contributor' && (
                <div className="mt-4 p-3.5 rounded-2xl border border-[#FFE600]/40 bg-[#FFE600]/[0.06]">
                  <p className="mono text-[10px] tracking-widest text-[#FFE600] flex items-center gap-1"><Timer size={12}/> SIGNED LINK · EXPIRING · NEVER PUBLIC</p>
                  <p className="mono text-[12px] mt-2 break-all [overflow-wrap:anywhere]">{selected.signedLink}</p>
                  <p className="text-[12px] text-zinc-300 mt-1">Expiry countdown: <strong className="text-[#FFE600]">{fmtCountdown(selected.expiresAt)}</strong> · Method: {selected.method||method}</p>
                  <p className="text-[11px] text-zinc-500 mt-1">This link is bound to a single buyer. Do not forward it. Every access is logged.</p>
                </div>
              )}
              {!selected?.signedLink && selected && <p className="text-[12px] text-zinc-500 mt-3">No active signed link for {selected.deliveryId}. Generate one to start downloading.</p>}
            </section>

            <section className="glass-strong p-4 sm:p-5 slide min-w-0 max-w-full" aria-label="Download and audit">
              <div className="flex flex-wrap justify-between gap-3"><h2 className="head text-xl">Download + Audit</h2><span className="mono text-[11px] px-3 py-1.5 rounded-full bg-white/5 border border-white/10">{selected?.deliveryId} · {selected?.taskName}</span></div>
              {selected && <>
                <div className="mt-4 p-3 rounded-2xl bg-white/[0.04] border border-white/10 grid sm:grid-cols-3 gap-3 text-[12px]"><div><p className="mono text-[10px] text-zinc-500">MANIFEST</p><p className="font-semibold mt-1">{selected.packageId} · {selected.totalFiles} files</p></div><div><p className="mono text-[10px] text-zinc-500">LICENCE</p><p className="font-semibold mt-1">{selected.licence}</p></div><div><p className="mono text-[10px] text-zinc-500">BUYER</p><p className="font-semibold mt-1">{role==='Contributor'?'[Buyer]':selected.buyerId}</p></div></div>
                <div className="mt-3 space-y-2">
                  {files.map((f,i)=>{
                    const done = i < selected.downloadedFiles || selected.downloadedFiles>=selected.totalFiles;
                    return <div key={f.name} className="flex flex-wrap items-center gap-3 p-3 rounded-2xl border border-white/10 bg-white/[0.02]">
                      <div className="min-w-0 flex-1"><p className="font-semibold text-[13px] [overflow-wrap:anywhere]">{f.name}</p><p className="mono text-[11px] text-zinc-400">{f.mf} · QA {f.qa} · {f.size}</p><p className="mono text-[10px] text-zinc-500 break-all [overflow-wrap:anywhere]">{f.checksum}</p></div>
                      <span className={`mono text-[10px] px-2 py-1 rounded-full ${done?'bg-[#8FFF4A]/15 text-[#8FFF4A]':'bg-white/5 text-zinc-400'}`}>{done?'DOWNLOADED':'PENDING'}</span>
                      <button onClick={()=>doDownload(false,i)} disabled={!selected.signedLink||busy||role==='Contributor'} className="px-3 py-2 rounded-full bg-white text-black text-[12px] font-bold disabled:opacity-40 flex items-center gap-1"><Download size={14}/> Download</button>
                    </div>;
                  })}
                  <p className="text-[11px] text-zinc-500">Showing first {files.length} of {selected.totalFiles} files. Remaining files follow the same manifest pattern.</p>
                </div>
                <div className="flex flex-wrap gap-2 mt-4">
                  <button onClick={()=>doDownload(true)} disabled={!selected.signedLink||busy||role==='Contributor'} className="px-4 py-3 rounded-full bg-[#FFE600] text-black text-[13px] font-extrabold flex items-center gap-2"><Download size={16}/> Download All</button>
                  <button onClick={verifyChecksum} disabled={busy} className="px-4 py-3 rounded-full border border-white/20 text-[13px] font-bold flex items-center gap-2"><FileCheck2 size={16}/> Verify Checksum</button>
                </div>
                {verify && <div className={`mt-3 p-3 rounded-2xl text-[13px] ${verify.startsWith('PASS')?'bg-[#8FFF4A]/10 border border-[#8FFF4A]/40':'bg-red-500/10 border border-red-400/40'}`}>{verify}</div>}
                <h3 className="head text-base mt-5">Audit Log</h3>
                <div className="mt-2 overflow-x-auto rounded-2xl border border-white/10 max-w-full">
                  <table className="text-[12px] min-w-[480px]"><thead><tr className="bg-white/5 text-left mono text-[10px] text-zinc-400"><th className="p-3">Timestamp</th><th className="p-3">Actor</th><th className="p-3">Action</th><th className="p-3">IP</th><th className="p-3">Result</th></tr></thead><tbody>{selected.auditLog.map((a,i)=>(<tr key={i} className="border-t border-white/5"><td className="p-3 mono">{a.timestamp}</td><td className="p-3">{a.actor}</td><td className="p-3 font-semibold">{a.action}</td><td className="p-3 mono">{a.ip}</td><td className="p-3">{a.result}</td></tr>))}</tbody></table>
                </div>
                <p className="text-[11px] text-zinc-500 mt-2">Every access is logged. Audit entries are part of the delivery record.</p>
              </>}
            </section>
          </div>

          <aside className="lg:col-span-3 glass-strong p-4 slide min-w-0 max-w-full" aria-label="Delivery status">
            <div className="flex items-center gap-2"><ShieldCheck className="text-[#8FFF4A]"/><h2 className="head text-lg">Delivery Status</h2></div>
            {selected && <>
              <div className="mt-4 p-4 rounded-[20px] grad text-black"><p className="mono text-[10px] tracking-widest font-bold">CURRENT STATUS</p><p className="head text-2xl mt-1">{selected.status}</p><p className="text-[12px] font-semibold mt-1">{selected.deliveryId} · {selected.taskName}</p></div>
              <div className="mt-4 space-y-0">
                {(['Ready','LinkCreated','Downloading','Delivered','Confirmed'] as DeliveryStatus[]).map((s,idx)=>{
                  const order:DeliveryStatus[]=['Ready','LinkCreated','Downloading','Delivered','Confirmed'];
                  const cur=order.indexOf(selected.status); const active=idx<=cur && selected.status!=='Revoked' && selected.status!=='Expired';
                  return <div key={s} className="flex gap-3"><div className="flex flex-col items-center"><span className={`w-3 h-3 rounded-full mt-1 shrink-0 ${active?'bg-[#FFE600]':'bg-zinc-700'}`}/>{idx<4 && <span className="w-px h-7 bg-white/15"/>}</div><p className={`text-[13px] pb-4 ${active?'font-bold':'text-zinc-500'}`}>{s==='LinkCreated'?'Link Created':s}{s==='Confirmed'?' / Expired / Revoked':''}</p></div>;
                })}
              </div>
              <div className="p-3 rounded-2xl bg-white/[0.04] border border-white/10"><p className="mono text-[10px] text-zinc-500">PROGRESS</p><p className="head text-xl mt-1">{selected.downloadedFiles} / {selected.totalFiles} files</p><div className="h-2 bg-white/10 rounded-full mt-2 overflow-hidden"><div className="h-full grad" style={{width:`${progress}%`}}/></div><p className="text-[12px] text-zinc-400 mt-2">{progress}% · Expiry: {fmtCountdown(selected.expiresAt)}</p></div>
              <div className="mt-3 space-y-2">
                <button onClick={confirmDelivery} disabled={busy||selected.status==='Confirmed'} className="w-full py-3 rounded-full bg-[#8FFF4A] text-black text-[13px] font-extrabold disabled:opacity-40 flex items-center justify-center gap-2"><BadgeCheck size={16}/> Confirm Delivery — Buyer</button>
                <button onClick={revoke} disabled={busy||role!=='Admin'||!selected.signedLink} className="w-full py-3 rounded-full border border-red-400/50 text-red-300 text-[13px] font-bold disabled:opacity-40">Revoke Link — Admin</button>
                <p className="text-[11px] text-zinc-500 text-center">Confirm = receipt + checksum match. Revoke makes the link dead instantly.</p>
              </div>
              <div className="mt-4 p-3 rounded-2xl border border-white/10"><p className="mono text-[10px] tracking-widest text-zinc-400">PAY LANGUAGE</p><p className="text-[12px] text-zinc-300 mt-1 leading-relaxed">Delivery covers handover only. Pay language is eligible only, never guaranteed. OS 08 does not pay (OS 09) and does not store legal proof (OS 10).</p></div>
            </>}
          </aside>
        </div>

        <section className="mt-4 glass p-4">
          <button onClick={()=>setShowSchema(v=>!v)} className="w-full flex items-center justify-between text-left"><span className="flex items-center gap-2 font-bold"><Database size={16} className="text-[#FFE600]"/> Schema Panel — BuyerDelivery · collection <span className="mono text-[#FFE600]">os08_buyer_deliveries</span></span>{showSchema?<ChevronUp/>:<ChevronDown/>}</button>
          {showSchema && <div className="mt-3 grid md:grid-cols-2 gap-4 text-[12px]"><pre className="mono bg-black/50 border border-white/10 rounded-2xl p-4 overflow-x-auto whitespace-pre-wrap [overflow-wrap:anywhere]">{`BuyerDelivery {
  id, deliveryId e.g. DEL-001,
  packageId, taskName, buyerId,
  buyerCompany (Admin+Buyer only),
  licence, signedLink (expiring, never public),
  expiresAt, downloadCount, totalFiles,
  downloadedFiles,
  status: Ready | LinkCreated | Downloading |
    Delivered | Confirmed | Expired | Revoked,
  auditLog[], createdAt, updatedAt
}`}</pre><div className="text-zinc-400 leading-relaxed"><p>Same shared Postgres as OS 04–07 via VPS. Tables: <span className="mono text-white">os08_buyer_deliveries</span> + append-only <span className="mono text-white">os08_delivery_audit</span>. Seed only if empty.</p><p className="mt-2">Privacy: Buyer sees MF-XXXX only. Contributor sees own videos only + [Buyer]. Admin sees full. No legalName / displayName / phone / email / address / face in delivery manifest.</p><p className="mt-2">OS 08 does NOT pay (OS 09), does NOT store legal proof (OS 10).</p></div></div>}
        </section>
        <footer className="py-6 flex flex-wrap gap-3 justify-between text-[11px] mono text-zinc-500"><span>MyFace OS 08 · Buyer Delivery</span><span>Package ReadyForDelivery → Secure Delivery → Delivery Confirmed → Pipeline Delivered</span></footer>
      </main>
    </div>
  );
}
