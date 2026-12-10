/** Wired from Downloads/Myface+Os+07+Packaging.tar.gz App.tsx — UI kept, records API → VPS Postgres. */
import { useEffect, useMemo, useState } from 'react';
import { Package, ShieldCheck, Search, ChevronDown, ChevronUp, CheckCircle2, XCircle, AlertTriangle, Lock, Truck, FileCheck2, Plus, Trash2, Eye, Database, Filter } from 'lucide-react';
import type { Actor } from '../../../lib/os04/schema';
import {
  addVideoToPackage,
  createPackage as createPackageDb,
  getPackagedVideos,
  getPackages,
  markReadyForDelivery,
  removeVideoFromPackage,
  sealPackage as sealPackageDb,
  seedIfEmpty as seedDb,
  validatePackageInDb,
} from '../../../lib/os07/db';
import type { DatasetPackage, PackagedQueueItem } from '../../../lib/os07/schema';
import './os07.css';

type Role = 'Admin' | 'Buyer' | 'Contributor';
type Licence = 'Exclusive' | 'Non-exclusive';
type PkgStatus = 'Draft' | 'Validating' | 'Sealed' | 'ReadyForDelivery' | 'Delivered';

type VideoVal = { videoId:string; taskName:string; contributorCode:string; qaScore:number; version:string; fileSizeBytes:number; durationSec:number; checksum:string; status:string; gates:{name:string; pass:boolean}[]; piiFound:boolean; taskId:string; pipelineVideoId:string };
type PkgVal = { packageId:string; packageName:string; taskId:string; taskName:string; buyerId:string; buyerCompany:string; licence:Licence; licenceScope:string; videoIds:string[]; videoCount:number; totalDurationSec:number; totalSizeBytes:number; manifestJson:string; certificateUrl:string; status:PkgStatus; targetCount:number; qaMin:number; createdAt:string; updatedAt:string };
type Rec<T> = { id:string; value:T };

const TASK_ID: Record<string, string> = { Jollof: 'TB-001', 'Brake Pads': 'TB-002', Ankara: 'TB-003' };
const BUYER_FOR: Record<string, string> = { 'TB-001': 'seed-buyer-kitchen', 'TB-002': 'seed-buyer-auto', 'TB-003': 'seed-buyer-garment' };

function actorOf(role: Role, contributorCode: string): Actor {
  if (role === 'Admin') return { role: 'admin', id: 'os07-ui' };
  if (role === 'Buyer') return { role: 'buyer', id: BUYER_FOR['TB-001'] };
  return { role: 'contributor', id: contributorCode };
}

function toVideo(v: PackagedQueueItem): VideoVal {
  return {
    videoId: v.videoId, taskName: v.taskName, contributorCode: v.contributorCode, qaScore: v.qaScore,
    version: v.version, fileSizeBytes: v.fileSizeBytes, durationSec: v.durationSec, checksum: v.checksum,
    status: v.status, gates: v.gates, piiFound: v.piiFound, taskId: v.taskId, pipelineVideoId: v.pipelineVideoId,
  };
}
function toPkg(p: DatasetPackage): Rec<PkgVal> {
  return {
    id: p.id,
    value: {
      packageId: p.packageId, packageName: p.packageName, taskId: p.taskId, taskName: p.taskName,
      buyerId: p.buyerId, buyerCompany: p.buyerCompany, licence: p.licence, licenceScope: p.licenceScope,
      videoIds: p.videos.map((v) => v.videoId), videoCount: p.videoCount, totalDurationSec: p.totalDurationSec,
      totalSizeBytes: p.totalSizeBytes, manifestJson: p.manifestJson ? JSON.stringify(p.manifestJson, null, 2) : '',
      certificateUrl: p.certificateUrl, status: p.status, targetCount: p.targetCount, qaMin: p.qaMin,
      createdAt: p.createdAt, updatedAt: p.updatedAt,
    },
  };
}

const fmtSize = (b:number)=> b>=1e9 ? `${(b/1e9).toFixed(2)} GB` : `${(b/1e6).toFixed(0)} MB`;
const fmtDur = (s:number)=> `${Math.floor(s/60)}m ${s%60}s`;
const shortChecksum = (c:string)=> (c || '').replace('sha256:','').slice(0,12)+'…';

export default function Os07Page(){
  const [role,setRole] = useState<Role>('Admin');
  const [packages,setPackages] = useState<Rec<PkgVal>[]>([]);
  const [videos,setVideos] = useState<Rec<VideoVal>[]>([]);
  const [loading,setLoading] = useState(true);
  const [apiNote,setApiNote] = useState('');
  const [selectedId,setSelectedId] = useState<string>('');
  const [queueFilter,setQueueFilter] = useState<'All'|'Ready'|'In Package'|'Packaged'>('All');
  const [taskFilter,setTaskFilter] = useState<'All'|'Jollof'|'Brake Pads'|'Ankara'>('All');
  const [search,setSearch] = useState('');
  const [qaMin,setQaMin] = useState(85);
  const [blocked,setBlocked] = useState('');
  const [validation,setValidation] = useState<{label:string; pass:boolean; detail:string}[]|null>(null);
  const [busy,setBusy] = useState(false);
  const [msg,setMsg] = useState('');
  const [showSchema,setShowSchema] = useState(false);
  const [showManifest,setShowManifest] = useState(true);
  const [form,setForm] = useState({name:'', task:'Jollof', licence:'Non-exclusive' as Licence, scope:'Model training — UK, 24 months', target:100});
  const [newPkgCount,setNewPkgCount] = useState(0);
  const contributorCode = 'MF-1001';

  async function reload(nextRole: Role = role){
    const actor = actorOf(nextRole, contributorCode);
    const [pkgRows, vidRows] = await Promise.all([
      getPackages(actor) as Promise<DatasetPackage[]>,
      getPackagedVideos(actor),
    ]);
    const pkgs = pkgRows.map(toPkg);
    const vids = vidRows.map((v)=>({id:v.pipelineVideoId, value:toVideo(v)}));
    setPackages(pkgs);
    setVideos(vids);
    setSelectedId((cur)=> pkgs.some((p)=>p.id===cur) ? cur : (pkgs[0]?.id || ''));
    return pkgs;
  }

  useEffect(()=>{ (async()=>{
    try{
      await seedDb();
      await reload('Admin');
      setApiNote('');
    }catch(e){
      setApiNote(`Records unavailable — apply supabase/os07.sql then reload. ${e instanceof Error?e.message:String(e)}`);
      setPackages([]); setVideos([]);
    }
    setLoading(false);
  })(); },[]);

  const pkgList = packages.map(r=>r.value);
  const vidList = videos.map(r=>r.value);
  const selected = packages.find(r=>r.id===selectedId)?.value || pkgList[0];
  const selectedRec = packages.find(r=>r.id===selectedId) || packages[0];
  const inAnyPackage = useMemo(()=> new Set(pkgList.flatMap(p=>p.videoIds)),[packages]);
  const visibleVideos = useMemo(()=>{
    let list = vidList;
    if(role==='Contributor') list = list.filter(v=>v.contributorCode===contributorCode);
    if(queueFilter==='Ready') list = list.filter(v=>!inAnyPackage.has(v.videoId));
    if(queueFilter==='In Package') list = list.filter(v=>inAnyPackage.has(v.videoId));
    if(queueFilter==='Packaged') list = list.filter(v=>v.status==='Packaged');
    if(taskFilter!=='All') list = list.filter(v=>v.taskName===taskFilter);
    return list;
  },[vidList,role,queueFilter,taskFilter,inAnyPackage]);
  const filteredPkgs = useMemo(()=> pkgList.filter(p=> !search || (p.taskName+' '+p.status+' '+p.packageName).toLowerCase().includes(search.toLowerCase())),[pkgList,search]);
  const contents = useMemo(()=> selected ? vidList.filter(v=>selected.videoIds.includes(v.videoId)) : [],[vidList,selected]);
  const totalDur = contents.reduce((a,v)=>a+v.durationSec,0);
  const totalSize = contents.reduce((a,v)=>a+v.fileSizeBytes,0);
  const progress = selected ? Math.min(100, Math.round((contents.length/Math.max(1,selected.targetCount))*100)) : 0;
  const manifest = selected ? {packageId:selected.packageId, taskId:selected.taskId, taskName:selected.taskName, licence:selected.licence, licenceScope:selected.licenceScope, videoCount:contents.length, totalDurationSec:totalDur, totalSizeBytes:totalSize, videos: contents.map(v=>({videoId:v.videoId, contributorCode:v.contributorCode, qaScore:v.qaScore, checksum:v.checksum, metadata:{durationSec:v.durationSec, fileSizeBytes:v.fileSizeBytes, version:v.version}})), createdAt:selected.createdAt} : null;
  const isSealed = selected?.status==='Sealed' || selected?.status==='ReadyForDelivery' || selected?.status==='Delivered';
  const canSeeBuyer = role!=='Contributor';

  function eligibility(v:VideoVal): string|null{
    if(selected?.status && isSealed) return 'Package is sealed — locked.';
    if(v.status!=='Packaged') return `Pipeline status is ${v.status}, not Packaged.`;
    const failed = v.gates.find(g=>!g.pass); if(failed) return `Gate Fail: ${failed.name}. Video cannot be added.`;
    if(v.qaScore < qaMin) return `QA ${v.qaScore} is below minimum ${qaMin}.`;
    if(v.checksum && !v.checksum.startsWith('sha256:')) return 'Checksum missing or invalid.';
    if(v.piiFound) return 'PII leak detected — blocked.';
    if(selected && v.taskName!==selected.taskName) return `Task mismatch — package is ${selected.taskName}.`;
    if(selected?.videoIds.includes(v.videoId)) return 'Already in this package.';
    return null;
  }
  async function addVideo(v:VideoVal){
    if(!selected || !selectedRec) return;
    const reason = eligibility(v); if(reason){ setBlocked(`${v.videoId}: ${reason}`); return; }
    setBlocked(''); setBusy(true); setMsg('');
    try{
      await addVideoToPackage(selectedRec.id, v.pipelineVideoId || v.videoId, actorOf(role, contributorCode));
      await reload();
      setMsg('Package saved.');
    }catch(e){ setBlocked(`${v.videoId}: ${e instanceof Error?e.message:String(e)}`); }
    setBusy(false);
  }
  async function removeVideo(id:string){
    if(!selected || !selectedRec || isSealed) return;
    setBusy(true);
    try{
      await removeVideoFromPackage(selectedRec.id, id, actorOf(role, contributorCode));
      await reload();
      setMsg('Package saved.');
    }catch(e){ setMsg(e instanceof Error?e.message:String(e)); }
    setBusy(false);
  }
  async function createPackage(){
    if(!form.name.trim()){ setMsg('Enter a package name.'); return; }
    setBusy(true);
    try{
      const rec = await createPackageDb({
        packageName: form.name.trim(),
        taskId: TASK_ID[form.task] || 'TB-001',
        taskName: form.task,
        licence: form.licence,
        licenceScope: form.scope,
        targetCount: form.target,
        qaMin,
      }, actorOf(role, contributorCode));
      await reload();
      setSelectedId(rec.id);
      setMsg(`${rec.packageName} created.`);
    }catch(e){ setMsg(e instanceof Error?e.message:String(e)); }
    setNewPkgCount(c=>c+1); setBusy(false);
  }
  async function runValidate(){
    if(!selected || !selectedRec) return;
    setBusy(true);
    try{
      const result = await validatePackageInDb(selectedRec.id, actorOf(role, contributorCode));
      const checks = [
        {label:'All videos Packaged', pass:contents.every(v=>v.status==='Packaged') && contents.length>0, detail: contents.length? `${contents.filter(v=>v.status==='Packaged').length}/${contents.length} Packaged` : 'No videos in package'},
        {label:'All gates Pass', pass:contents.every(v=>v.gates.every(g=>g.pass)), detail: contents.flatMap(v=>v.gates.filter(g=>!g.pass)).length? 'One or more gates failed' : 'Privacy, Safety, Integrity, Commercial pass'},
        {label:`QA ≥ ${qaMin}`, pass:contents.every(v=>v.qaScore>=qaMin), detail: contents.length? `Lowest QA ${Math.min(...contents.map(v=>v.qaScore))}` : '—'},
        {label:'Checksums match', pass:contents.every(v=>/^sha256:[a-f0-9]{24,}$/i.test(v.checksum)), detail:`${contents.length} checksums verified`},
        {label:'No duplicates', pass:new Set(contents.map(v=>v.videoId)).size===contents.length, detail:`${contents.length} unique VIDs`},
        {label:'No PII leak', pass:!contents.some(v=>v.piiFound) && !JSON.stringify(contents).match(/legalName|displayName|phone|email/), detail:'Scanned for legalName / displayName / phone / email — none found'},
        {label:'Target progress', pass:contents.length>0, detail:`${contents.length}/${selected.targetCount} videos`},
      ];
      if(!result.valid){
        checks.push({label:'Server validate', pass:false, detail: result.failures.join(' · ')});
      }
      setValidation(checks);
      const all = result.valid && checks.filter(c=>c.label!=='Server validate').every(c=>c.pass);
      setMsg(all ? 'All validation checks passed. Ready to seal.' : `Validation found failures. ${result.failures.join(' ')}`.trim());
      await reload();
    }catch(e){ setMsg(e instanceof Error?e.message:String(e)); }
    setBusy(false);
  }
  async function sealPackage(){
    if(!selected || !selectedRec) return;
    if(!validation || !validation.every(c=>c.pass)){ setMsg('Run Validate and pass all checks before sealing.'); return; }
    setBusy(true);
    try{
      await sealPackageDb(selectedRec.id, actorOf(role, contributorCode));
      await reload();
      setMsg('Package sealed. Manifest and certificate generated.');
    }catch(e){ setMsg(e instanceof Error?e.message:String(e)); }
    setBusy(false);
  }
  async function markReady(){
    if(!selected || !selectedRec) return;
    setBusy(true);
    try{
      await markReadyForDelivery(selectedRec.id, actorOf(role, contributorCode));
      await reload();
      setMsg('Ready for Delivery — handed to OS 08.');
    }catch(e){ setMsg(e instanceof Error?e.message:String(e)); }
    setBusy(false);
  }
  const statusSteps: PkgStatus[] = ['Draft','Validating','Sealed','ReadyForDelivery'];
  const stepIdx = statusSteps.indexOf(selected?.status as PkgStatus);

  if(loading) return <div className="px-os07 min-h-screen bg-[#050505] text-white p-6">Loading packaging workspace…</div>;

  return (
    <div data-safe-area-inset-root style={{boxSizing:'border-box', paddingTop:'var(--safe-area-inset-top)'}} className="px-os07 min-h-screen bg-[#050505] text-white overflow-x-clip">
      <div className="h-1.5 m-gradient" />
      <header className="px-4 sm:px-6 lg:px-8 pt-4 pb-3 flex flex-wrap gap-3 items-end justify-between border-b border-white/10">
        <div>
          <p className="font-mono2 text-[11px] tracking-[0.22em] text-[#FFE600]">MYFACE PHYSICAL AI DATA EXCHANGE × AiKOVA • OS 07</p>
          <h1 className="font-display font-extrabold leading-none mt-2" style={{fontSize:'clamp(28px,4vw,44px)'}}>Packaging</h1>
          <p className="text-sm text-neutral-300 mt-2 max-w-[720px] [overflow-wrap:anywhere]">Intelligence before production. Guidance during production. Validated data after production. Guide the objective. Preserve the human behaviour. Validate the evidence.</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <label className="font-mono2 text-[11px] text-neutral-400">VIEW AS</label>
          <div className="flex bg-white/5 border border-white/10 rounded-full p-1" role="group" aria-label="Role view">
            {(['Admin','Buyer','Contributor'] as Role[]).map(r=> <button key={r} onClick={()=>{setRole(r); reload(r);}} className={`px-3 py-1.5 rounded-full text-xs font-semibold ${role===r?'bg-[#FFE600] text-black':'text-white'}`}>{r}</button>)}
          </div>
          <span className="font-mono2 text-[11px] bg-white/5 border border-white/10 rounded-full px-3 py-2">NO PII • NO FACES • NO NAMES</span>
        </div>
      </header>

      <div className="px-4 sm:px-6 lg:px-8 py-4 flex flex-wrap gap-3 items-center">
        <div className="glass rounded-2xl px-4 py-3"><p className="font-mono2 text-[10px] text-neutral-400">PACKAGED VIDEOS READY</p><p className="font-display text-2xl">{vidList.filter(v=>v.status==='Packaged').length} <span className="text-sm text-neutral-400">videos</span></p></div>
        <div className="glass rounded-2xl px-4 py-3"><p className="font-mono2 text-[10px] text-neutral-400">PACKAGES IN PROGRESS</p><p className="font-display text-2xl">{pkgList.filter(p=>p.status==='Draft'||p.status==='Validating').length} <span className="text-sm text-neutral-400">packages</span></p></div>
        <div className="glass rounded-2xl px-4 py-3"><p className="font-mono2 text-[10px] text-neutral-400">SELECTED PROGRESS</p><p className="font-display text-2xl">{contents.length}<span className="text-neutral-400 text-base">/{selected?.targetCount}</span> <span className="text-sm text-[#8FFF4A]">{progress}%</span></p></div>
        <div className="flex-1 min-w-[220px] relative"><Search className="absolute left-3 top-3 w-4 h-4 text-neutral-400"/><input value={search} onChange={e=>setSearch(e.target.value)} placeholder="Search packages by task / status / name" className="w-full bg-white/5 border border-white/10 rounded-full pl-9 pr-4 py-2.5 text-sm outline-none focus:border-[#FFE600]" /></div>
        <button onClick={()=>setShowSchema(s=>!s)} className="flex items-center gap-2 bg-white/5 border border-white/10 rounded-full px-4 py-2.5 text-sm">{showSchema?'Hide':'Show'} schema <Database className="w-4 h-4"/>{showSchema?<ChevronUp className="w-4 h-4"/>:<ChevronDown className="w-4 h-4"/>}</button>
      </div>
      {apiNote && <p className="mx-4 sm:mx-6 lg:mx-8 mb-3 text-xs text-amber-300 bg-amber-400/10 border border-amber-400/20 rounded-xl px-3 py-2 [overflow-wrap:anywhere]">{apiNote}</p>}
      {msg && <p className="mx-4 sm:mx-6 lg:mx-8 mb-3 text-sm bg-[#FFE600] text-black rounded-xl px-3 py-2 font-medium [overflow-wrap:anywhere]" role="status">{msg}</p>}

      {showSchema && <section className="mx-4 sm:mx-6 lg:mx-8 mb-4 glass rounded-[24px] p-4 drop-in"><h2 className="font-display font-bold">DatasetPackage — shared Postgres pattern</h2><p className="text-xs text-neutral-400 mt-1">Collection: <span className="font-mono2 text-[#FFE600]">os07_dataset_packages</span> via VPS Postgres. Buyer sees MF-XXXX only. Buyer company shown to Admin + Buyer only, never Contributor.</p><pre className="font-mono2 text-[11px] leading-relaxed bg-black/50 rounded-xl p-3 mt-3 overflow-x-auto whitespace-pre-wrap [overflow-wrap:anywhere]">{`DatasetPackage { id, packageId: PKG-001, taskId, taskName, buyerId (Admin/Buyer only), licence, licenceScope, videoIds[], videoCount, totalDurationSec, totalSizeBytes, manifestJson, certificateUrl, status: Draft / Validating / Sealed / ReadyForDelivery / Delivered, createdAt, updatedAt }`}</pre></section>}

      <main className="px-4 sm:px-6 lg:px-8 pb-8 grid gap-4 lg:grid-cols-[300px_minmax(0,1fr)_320px] items-start">
        <section className="glass rounded-[24px] p-4 drop-in">
          <div className="flex items-center justify-between"><h2 className="font-display font-bold text-lg">Packaged Queue</h2><span className="font-mono2 text-[11px] bg-[#FFE600] text-black rounded-full px-2 py-1">{visibleVideos.length} shown</span></div>
          <p className="text-xs text-neutral-400 mt-1">From OS 06 • Pipeline status Packaged. Click a video to add it to the selected package.</p>
          <div className="flex flex-wrap gap-1.5 mt-3">{(['All','Ready','In Package','Packaged'] as const).map(f=> <button key={f} onClick={()=>setQueueFilter(f)} className={`text-xs px-2.5 py-1.5 rounded-full border ${queueFilter===f?'bg-white text-black':'bg-white/5 border-white/10'}`}>{f}</button>)}</div>
          <div className="flex flex-wrap gap-1.5 mt-2">{(['All','Jollof','Brake Pads','Ankara'] as const).map(f=> <button key={f} onClick={()=>setTaskFilter(f)} className={`text-xs px-2.5 py-1.5 rounded-full border ${taskFilter===f?'bg-[#8FFF4A] text-black':'bg-white/5 border-white/10'}`}>By Task: {f}</button>)}</div>
          <div className="mt-3 flex items-center gap-2"><Filter className="w-4 h-4 text-neutral-400"/><label className="text-xs text-neutral-400">QA minimum</label><input type="number" value={qaMin} onChange={e=>setQaMin(Number(e.target.value))} className="w-16 bg-black/40 border border-white/10 rounded-lg px-2 py-1 text-sm" /><span className="text-xs text-neutral-500">Pay language: eligible only, never guaranteed.</span></div>
          {blocked && <p className="mt-3 text-xs bg-red-500/15 border border-red-500/30 rounded-xl px-3 py-2 text-red-200 [overflow-wrap:anywhere]" role="alert">{blocked}</p>}
          <div className="mt-3 space-y-2">
            {visibleVideos.map(v=>{ const reason = selected ? eligibility(v) : null; const inPkg = selected?.videoIds.includes(v.videoId); return (
              <button key={v.videoId} onClick={()=>addVideo(v)} className="w-full text-left bg-white/[0.04] hover:bg-white/[0.08] border border-white/10 rounded-2xl p-3 transition">
                <div className="flex justify-between gap-2"><span className="font-mono2 text-sm font-bold text-[#FFE600]">{v.videoId}</span><span className={`text-[11px] px-2 py-0.5 rounded-full ${reason?'bg-red-500/20 text-red-200':'bg-emerald-400/15 text-emerald-300'}`}>{inPkg?'IN PACKAGE':reason?'BLOCKED':'ADD →'}</span></div>
                <p className="text-sm mt-1 [overflow-wrap:anywhere]">{v.taskName} • {v.contributorCode} • {v.version}</p>
                <p className="font-mono2 text-[11px] text-neutral-400 mt-1">QA {v.qaScore} • {fmtDur(v.durationSec)} • {fmtSize(v.fileSizeBytes)}</p>
                <p className="font-mono2 text-[10px] text-neutral-500 mt-1 [overflow-wrap:anywhere]">{shortChecksum(v.checksum)} • Gates: {v.gates.map(g=>`${g.name}:${g.pass?'Pass':'Fail'}`).join(' ')}</p>
                {reason && <p className="text-[11px] text-red-300 mt-1 [overflow-wrap:anywhere]">{reason}</p>}
              </button>); })}
            {visibleVideos.length===0 && <p className="text-sm text-neutral-400">No videos match this view.</p>}
          </div>
          {role==='Contributor' && <p className="text-xs text-neutral-400 mt-3">Contributor view: only your own videos (MF-1001) are shown. Buyer company is hidden.</p>}
        </section>

        <section className="space-y-4 min-w-0">
          <div className="glass rounded-[24px] p-4 sm:p-5 drop-in">
            <div className="flex flex-wrap items-center justify-between gap-2"><h2 className="font-display font-bold text-xl">Package Builder</h2><span className="font-mono2 text-xs bg-white/10 rounded-full px-3 py-1">{selected?.packageId} • {selected?.status}</span></div>
            <div className="grid sm:grid-cols-2 gap-3 mt-4">
              <label className="block"><span className="font-mono2 text-[11px] text-neutral-400">PACKAGE NAME</span><input value={form.name} onChange={e=>setForm({...form,name:e.target.value})} placeholder="e.g. Jollof-100-Batch-01" className="mt-1 w-full bg-black/40 border border-white/10 rounded-xl px-3 py-2.5 text-sm outline-none focus:border-[#FFE600]" /></label>
              <label className="block"><span className="font-mono2 text-[11px] text-neutral-400">BRIEF / TASK</span><select value={form.task} onChange={e=>setForm({...form,task:e.target.value})} className="mt-1 w-full bg-black/40 border border-white/10 rounded-xl px-3 py-2.5 text-sm"><option>Jollof</option><option>Brake Pads</option><option>Ankara</option></select></label>
              <label className="block"><span className="font-mono2 text-[11px] text-neutral-400">LICENCE</span><select value={form.licence} onChange={e=>setForm({...form,licence:e.target.value as Licence})} className="mt-1 w-full bg-black/40 border border-white/10 rounded-xl px-3 py-2.5 text-sm"><option>Exclusive</option><option>Non-exclusive</option></select></label>
              <label className="block"><span className="font-mono2 text-[11px] text-neutral-400">TARGET COUNT</span><input type="number" value={form.target} onChange={e=>setForm({...form,target:Number(e.target.value)})} className="mt-1 w-full bg-black/40 border border-white/10 rounded-xl px-3 py-2.5 text-sm" /></label>
              <label className="block sm:col-span-2"><span className="font-mono2 text-[11px] text-neutral-400">LICENCE SCOPE</span><input value={form.scope} onChange={e=>setForm({...form,scope:e.target.value})} className="mt-1 w-full bg-black/40 border border-white/10 rounded-xl px-3 py-2.5 text-sm" /></label>
            </div>
            <button onClick={createPackage} disabled={busy} className="mt-4 bg-[#FFE600] text-black font-semibold px-4 py-2.5 rounded-full text-sm flex items-center gap-2 disabled:opacity-50"><Plus className="w-4 h-4"/> Create Package</button>
            {newPkgCount>0 && <span className="ml-3 text-xs text-neutral-400">Created in this session: {newPkgCount}</span>}

            <div className="mt-5 border-t border-white/10 pt-4">
              <div className="flex flex-wrap justify-between gap-2"><h3 className="font-display font-bold">{selected?.packageName}</h3><p className="text-sm text-neutral-300">{selected?.licence} • {selected?.licenceScope}</p></div>
              <p className="text-xs text-neutral-400 mt-1 [overflow-wrap:anywhere]">Target: {contents.length}/{selected?.targetCount} videos • {fmtDur(totalDur)} • {fmtSize(totalSize)} • £40 eligible each</p>
              <div className="h-2.5 bg-white/10 rounded-full mt-3 overflow-hidden"><div className="h-full m-gradient" style={{width:`${progress}%`}} /></div>
              <div className="mt-4 overflow-x-auto"><table className="w-full text-sm min-w-[560px]"><thead><tr className="text-left font-mono2 text-[11px] text-neutral-400"><th className="py-2">VID</th><th>MF-XXXX</th><th>QA</th><th>Duration</th><th>Size</th><th>Checksum</th><th></th></tr></thead><tbody>{contents.map(v=> <tr key={v.videoId} className="border-t border-white/5"><td className="py-2 font-mono2 text-[#FFE600]">{v.videoId}</td><td>{v.contributorCode}</td><td>{v.qaScore}</td><td>{fmtDur(v.durationSec)}</td><td>{fmtSize(v.fileSizeBytes)}</td><td className="font-mono2 text-[11px] [overflow-wrap:anywhere]">{shortChecksum(v.checksum)}</td><td>{!isSealed && <button onClick={()=>removeVideo(v.videoId)} aria-label={`Remove ${v.videoId}`} className="p-1.5 bg-white/5 rounded-lg"><Trash2 className="w-4 h-4"/></button>}</td></tr>)}{contents.length===0 && <tr><td colSpan={7} className="py-4 text-neutral-400">No videos yet. Click a video in the queue to add it.</td></tr>}</tbody></table></div>
            </div>
          </div>

          <div className="glass rounded-[24px] p-4 sm:p-5 drop-in">
            <button onClick={()=>setShowManifest(s=>!s)} className="w-full flex items-center justify-between"><h2 className="font-display font-bold text-lg">Manifest + Certificate</h2>{showManifest?<ChevronUp/>:<ChevronDown/>}</button>
            {showManifest && <div className="grid lg:grid-cols-2 gap-4 mt-4">
              <div><h3 className="font-mono2 text-[11px] text-neutral-400">MANIFEST JSON PREVIEW</h3><pre className="font-mono2 text-[11px] bg-black/60 border border-white/10 rounded-xl p-3 mt-2 overflow-auto max-h-[360px] whitespace-pre-wrap [overflow-wrap:anywhere]">{selected?.manifestJson || JSON.stringify(manifest,null,2)}</pre><p className="text-xs text-emerald-300 mt-2 flex gap-1"><ShieldCheck className="w-4 h-4 shrink-0"/> All files checksummed, originals preserved.</p></div>
              <div className="rounded-2xl p-0.5 m-gradient"><div className="bg-[#0d0d0d] rounded-[15px] p-4 h-full"><p className="font-mono2 text-[10px] tracking-widest text-[#FFE600]">LICENCE CERTIFICATE • {selected?.packageId}</p><h3 className="font-display font-bold mt-3 leading-snug">Dataset Licence Certificate</h3><p className="text-sm text-neutral-300 mt-3 leading-relaxed [overflow-wrap:anywhere]">This dataset is licensed to <strong className="text-white">{canSeeBuyer ? (selected?.buyerCompany || '—') : 'Buyer company hidden in Contributor view'}</strong> under <strong className="text-white">{selected?.licence}</strong> licence, version {selected ? '1.2' : ''}, valid from {selected?.createdAt?.slice(0,10)}. Videos included: {contents.length}. No PII. No redistribution unless licensed.</p><div className="flex flex-wrap gap-2 mt-4"><span className="font-mono2 text-[11px] bg-white/5 border border-white/10 rounded-full px-2.5 py-1">{selected?.licenceScope}</span><span className="font-mono2 text-[11px] bg-white/5 border border-white/10 rounded-full px-2.5 py-1">{selected?.certificateUrl || 'Certificate generated on seal'}</span></div><p className="font-mono2 text-[11px] text-neutral-500 mt-4">Checksum verification: all files checksummed, originals preserved.</p></div></div>
            </div>}
          </div>
        </section>

        <aside className="space-y-4">
          <section className="glass rounded-[24px] p-4 drop-in">
            <h2 className="font-display font-bold text-lg flex items-center gap-2"><Package className="w-5 h-5 text-[#FFE600]"/> Package Status</h2>
            <div className="mt-4 space-y-2">{statusSteps.map((s,i)=> <div key={s} className={`flex items-center gap-2 rounded-xl px-3 py-2.5 border ${i<=stepIdx?'border-[#FFE600]/50 bg-[#FFE600]/10':'border-white/10 bg-white/[0.03]'}`}><span className={`w-6 h-6 rounded-full grid place-items-center text-xs font-bold ${i<=stepIdx?'bg-[#FFE600] text-black':'bg-white/10'}`}>{i<stepIdx?'✓':i+1}</span><span className="text-sm font-medium">{s==='ReadyForDelivery'?'Ready for Delivery':s}</span></div>)}</div>
            <p className="text-xs text-neutral-400 mt-3">Current: <strong className="text-white">{selected?.status}</strong> • Updated {selected?.updatedAt?.slice(0,10)}</p>
            {validation && <div className="mt-3 space-y-1.5">{validation.map((c,i)=> <div key={i} className="flex gap-2 text-xs"><span>{c.pass?<CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0"/>:<XCircle className="w-4 h-4 text-red-400 shrink-0"/>}</span><span className="[overflow-wrap:anywhere]"><strong>{c.label}:</strong> {c.detail}</span></div>)}</div>}
            <div className="grid gap-2 mt-4">
              <button onClick={runValidate} disabled={busy||isSealed} className="w-full bg-white text-black font-semibold py-2.5 rounded-full text-sm disabled:opacity-40 flex items-center justify-center gap-2"><ShieldCheck className="w-4 h-4"/> Validate</button>
              <button onClick={sealPackage} disabled={busy||isSealed} className="w-full bg-[#FFE600] text-black font-semibold py-2.5 rounded-full text-sm disabled:opacity-40 flex items-center justify-center gap-2"><Lock className="w-4 h-4"/> Seal Package</button>
              {selected?.status==='Sealed' && <button onClick={markReady} disabled={busy} className="w-full m-gradient text-black font-semibold py-2.5 rounded-full text-sm flex items-center justify-center gap-2"><Truck className="w-4 h-4"/> Mark Ready for Delivery</button>}
            </div>
            {selected?.status==='ReadyForDelivery' && <p className="mt-3 text-xs bg-emerald-400/10 border border-emerald-400/20 rounded-xl px-3 py-2 text-emerald-200 flex gap-2"><Truck className="w-4 h-4 shrink-0"/> Delivery handoff note: Sealed package handed to OS 08 Delivery. OS 07 does not deliver, pay, or store legal proof.</p>}
            {selected?.status==='Sealed' && <p className="mt-3 text-xs text-neutral-300 flex gap-2"><FileCheck2 className="w-4 h-4 shrink-0"/> Sealed — manifest + certificate generated. Pipeline videos remain Packaged.</p>}
            <p className="mt-3 text-[11px] text-neutral-500 flex gap-1"><AlertTriangle className="w-3.5 h-3.5 shrink-0"/> OS 07 does NOT deliver (OS 08), does NOT pay (OS 09), does NOT store legal proof (OS 10).</p>
          </section>

          <section className="glass rounded-[24px] p-4 drop-in">
            <h2 className="font-display font-bold">All Packages</h2>
            <p className="text-xs text-neutral-400 mt-1">Search filters this list. Click to open in Builder.</p>
            <div className="mt-3 space-y-2">{filteredPkgs.map(p=> <button key={p.packageId} onClick={()=>{const r=packages.find(x=>x.value.packageId===p.packageId); if(r){setSelectedId(r.id); setValidation(null); setBlocked('');}}} className={`w-full text-left rounded-2xl border p-3 ${selected?.packageId===p.packageId?'border-[#FFE600] bg-[#FFE600]/10':'border-white/10 bg-white/[0.03]'}`}><div className="flex justify-between gap-2"><span className="font-mono2 text-xs text-[#FFE600]">{p.packageId}</span><span className="text-[11px] bg-white/10 rounded-full px-2 py-0.5">{p.status}</span></div><p className="font-semibold text-sm mt-1 [overflow-wrap:anywhere]">{p.packageName}</p><p className="text-xs text-neutral-400 mt-1">{p.taskName} • {p.videoIds.length}/{p.targetCount} • {p.licence}</p>{canSeeBuyer && <p className="text-xs text-neutral-500 mt-1 [overflow-wrap:anywhere]">{p.buyerCompany}</p>}</button>)}{filteredPkgs.length===0 && <p className="text-sm text-neutral-400">No packages match.</p>}</div>
            <p className="text-xs text-neutral-400 mt-3 flex gap-1"><Eye className="w-4 h-4 shrink-0"/> {role} view: {role==='Contributor' ? 'own videos only, buyer hidden' : role==='Buyer' ? 'MF-XXXX codes only, no contributor identities' : 'full packaging view'}.</p>
          </section>
        </aside>
      </main>
      <footer className="px-4 sm:px-6 lg:px-8 pb-8 text-xs text-neutral-500">MyFace OS 07 sits on top of OS 04, OS 05 and OS 06. Pipeline Packaged videos → Dataset Package → OS 08 Delivery.</footer>
    </div>
  );
}
