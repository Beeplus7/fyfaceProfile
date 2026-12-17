import { useEffect, useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { Search } from 'lucide-react';
import { DEMO_PLAYLIST } from '../../../lib/os05/captureHandoff';
import { loadPackHandoff, type PackHandoff } from '../../../lib/os06/packHandoff';
import { deliveryHandoffFromPack, saveDeliveryHandoff } from '../../../lib/os08/deliveryHandoff';
import { addVideoToPackage, getPackagedVideos, getPackages, markReadyForDelivery, sealPackage as sealPackageDb, validatePackageInDb } from '../../../lib/os07/db';
import { SEED_PACKAGED_VIDEOS, SEED_PACKAGES, pipelineId } from '../../../lib/os07/seed';
import { emptyPackage, type Actor, type DatasetPackage, type PackagedQueueItem } from '../../../lib/os07/schema';
import PackagingWizard from './PackagingWizard';
import { pipelineHandoffFromUrl } from '../../../lib/pipeline/handoffFromUrl';
import PipelineTaskGate from '../shared/PipelineTaskGate';
import SystemPipelineRibbon from '../shared/SystemPipelineRibbon';
import type { Lang } from './packCopy';
import './os07.css';

function seedVideos(): PackagedQueueItem[] {
  return SEED_PACKAGED_VIDEOS.filter((v) => !v.failPrivacy).slice(0, 8).map((v) => ({
    pipelineVideoId: pipelineId(v.videoId),
    videoId: v.videoId,
    taskId: v.taskId,
    taskName: v.task,
    contributorCode: v.code,
    qaScore: v.qaScore,
    version: v.version,
    fileSizeBytes: v.fileSizeBytes,
    durationSec: v.durationSec,
    checksum: v.checksum,
    status: 'Packaged',
    gates: [
      { name: 'Privacy', pass: true },
      { name: 'Safety', pass: true },
      { name: 'Integrity', pass: true },
      { name: 'Commercial', pass: true },
    ],
    piiFound: false,
  }));
}

const SEED_VIDS = seedVideos();
const ADMIN: Actor = { role: 'admin', id: 'os07-ui' };

function fromHandoff(h: PackHandoff): PackagedQueueItem {
  return {
    pipelineVideoId: 'pipe-pack-handoff',
    videoId: h.videoId,
    taskId: h.taskId,
    taskName: h.taskName,
    contributorCode: h.contributorCode,
    qaScore: h.qaScore,
    version: 'v1',
    fileSizeBytes: 48_000_000,
    durationSec: h.durationSec,
    checksum: 'sha256:aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa',
    status: 'Packaged',
    gates: [
      { name: 'Privacy', pass: h.gatesPass },
      { name: 'Safety', pass: true },
      { name: 'Integrity', pass: true },
      { name: 'Commercial', pass: true },
    ],
    piiFound: false,
  };
}

export default function Os07Page() {
  const [params] = useSearchParams();
  const preferCode = params.get('user') || params.get('contributor') || 'MF-859411';
  const [packages, setPackages] = useState<DatasetPackage[]>([]);
  const [videos, setVideos] = useState<PackagedQueueItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [apiError, setApiError] = useState<string | null>(null);
  const [handoff, setHandoff] = useState<PackHandoff | null>(() => loadPackHandoff());
  const [selectedVid, setSelectedVid] = useState(() => {
    const q = params.get('video') || params.get('id') || '';
    const h = loadPackHandoff();
    if (!q || q === 'pkg-handoff') return h?.videoId || '';
    return q;
  });
  const [query, setQuery] = useState('');
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState('');
  const [lang, setLang] = useState<Lang>('en');
  const [localPkgs, setLocalPkgs] = useState<DatasetPackage[]>([]);

  const polish = videos.length === 0;
  const received = handoff ? fromHandoff(handoff) : null;
  const actor: Actor = { role: 'contributor', id: preferCode };

  const allVideos = useMemo(() => {
    const src = videos.length ? videos : polish ? SEED_VIDS : [];
    const extra = received ? [received] : [];
    const rest = src.filter((v) => !extra.some((e) => e.videoId === v.videoId));
    return [...extra, ...rest];
  }, [videos, polish, received]);

  const allPkgs = useMemo(() => {
    const src = localPkgs.length ? localPkgs : packages.length ? packages : SEED_PACKAGES;
    return src;
  }, [packages, localPkgs]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return allVideos.filter((v) => !q || `${v.videoId} ${v.taskName} ${v.contributorCode}`.toLowerCase().includes(q));
  }, [allVideos, query]);

  const video = filtered.find((v) => v.videoId === selectedVid) || allVideos.find((v) => v.videoId === selectedVid) || filtered[0] || allVideos[0];
  const pkg = video
    ? allPkgs.find((p) => p.taskId === video.taskId) ||
      allPkgs[0] ||
      emptyPackage({
        id: 'os07-local-pack',
        packageId: 'PKG-YOURS',
        packageName: `${video.taskName} pack`,
        taskId: video.taskId,
        taskName: video.taskName,
        targetCount: 100,
        qaMin: 85,
      })
    : allPkgs[0] || null;
  const sources = handoff && video?.videoId === handoff.videoId ? handoff.playlist : [...DEMO_PLAYLIST];
  const previewPack = polish || !packages.length || pkg?.id === 'os07-local-pack' || video?.pipelineVideoId === 'pipe-pack-handoff';

  async function reload() {
    try {
      const [p, v] = await Promise.all([getPackages(ADMIN), getPackagedVideos(actor)]);
      setPackages(p as DatasetPackage[]);
      setVideos(v);
      setApiError(null);
    } catch (e: unknown) {
      setApiError(e instanceof Error ? e.message : 'Records unavailable');
    }
    setLoading(false);
  }

  useEffect(() => {
    void reload();
    const h = loadPackHandoff();
    setHandoff(h);
    const q = params.get('video') || params.get('id') || '';
    if (h && (!q || q === 'pkg-handoff')) setSelectedVid(h.videoId);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  function persistDelivery() {
    if (!video || !pkg) return;
    saveDeliveryHandoff(
      deliveryHandoffFromPack({
        videoId: video.videoId,
        taskId: video.taskId,
        taskName: video.taskName,
        contributorCode: video.contributorCode,
        qaScore: video.qaScore,
        durationSec: video.durationSec,
        playlist: sources,
        packageId: pkg.packageId,
        packageUuid: pkg.id,
        packageName: pkg.packageName,
        licence: pkg.licence,
        licenceScope: pkg.licenceScope,
        videoCount: pkg.videoCount,
        checksum: video.checksum,
      }),
    );
  }

  function patchPkg(next: DatasetPackage) {
    setLocalPkgs((prev) => {
      const base = prev.length ? prev : packages.length ? packages : SEED_PACKAGES;
      return [next, ...base.filter((p) => p.id !== next.id)];
    });
  }

  async function onValidate() {
    if (!video) return [];
    const qaMin = pkg?.qaMin || 85;
    const rows = [
      { key: 'packaged', label: 'Take is Packaged from QA', pass: video.status === 'Packaged', detail: video.status },
      { key: 'gates', label: 'All mandatory gates Pass', pass: video.gates.every((g) => g.pass), detail: video.gates.map((g) => `${g.name}:${g.pass ? 'Pass' : 'Fail'}`).join(' ') },
      { key: 'qa', label: `QA score ≥ ${qaMin}`, pass: video.qaScore >= qaMin, detail: `${video.qaScore} vs min ${qaMin}` },
      { key: 'checksum', label: 'Checksum present', pass: /sha256:/i.test(video.checksum), detail: video.checksum.slice(0, 18) + '…' },
      { key: 'pii', label: 'No PII in this pack', pass: !video.piiFound, detail: 'No name / phone / email / face' },
      { key: 'task', label: 'Task matches the batch', pass: !pkg || pkg.taskId === video.taskId || pkg.taskName === video.taskName, detail: pkg ? `${pkg.packageId} · ${pkg.taskName}` : 'No batch yet' },
    ];
    if (!previewPack && pkg) {
      try {
        const result = await validatePackageInDb(pkg.id, ADMIN);
        if (!result.valid) rows.push({ key: 'server', label: 'Server validate', pass: false, detail: result.failures.join(' · ') });
      } catch {
        /* preview still shows local checks */
      }
    }
    return rows;
  }

  async function onConfirm() {
    if (!video || !pkg) throw new Error('No package to confirm into.');
    setBusy(true);
    try {
      if (previewPack) {
        const already = pkg.videos.some((v) => v.videoId === video.videoId);
        const next: DatasetPackage = already
          ? { ...pkg, status: pkg.status === 'Draft' ? 'Validating' : pkg.status, updatedAt: new Date().toISOString() }
          : {
              ...pkg,
              videos: [
                ...pkg.videos,
                {
                  id: `join-${video.videoId}`,
                  packageId: pkg.id,
                  pipelineVideoId: video.pipelineVideoId,
                  videoId: video.videoId,
                  contributorCode: video.contributorCode,
                  qaScore: video.qaScore,
                  checksum: video.checksum,
                  durationSec: video.durationSec,
                  fileSizeBytes: video.fileSizeBytes,
                  version: video.version,
                  taskId: video.taskId,
                  taskName: video.taskName,
                  addedAt: new Date().toISOString(),
                },
              ],
              videoCount: pkg.videoCount + 1,
              updatedAt: new Date().toISOString(),
            };
        patchPkg(next);
        persistDelivery();
        setNotice('Preview — your take is in the pack on this screen.');
        return;
      }
      try {
        await addVideoToPackage(pkg.id, video.pipelineVideoId, { role: 'admin', id: 'os07-ui' });
      } catch (e: unknown) {
        const msg = e instanceof Error ? e.message : String(e);
        if (!/already/i.test(msg)) throw e;
      }
      persistDelivery();
      await reload();
      setNotice('Take confirmed in the pack.');
    } finally {
      setBusy(false);
    }
  }

  async function onReady() {
    persistDelivery();
    if (!pkg) return;
    if (previewPack) {
      patchPkg({ ...pkg, status: 'ReadyForDelivery', updatedAt: new Date().toISOString() });
      return;
    }
    try {
      const sealed = pkg.status === 'Sealed' ? pkg : await sealPackageDb(pkg.id, { role: 'admin', id: 'os07-ui' });
      await markReadyForDelivery(sealed.id, { role: 'admin', id: 'os07-ui' });
      await pipelineHandoffFromUrl(params, 'packaged');
      await reload();
    } catch {
      /* Delivery page still opens */
    }
  }

  if (!video) {
    return (
      <div className="px-os07 mx-auto max-w-[1280px] px-4 py-16">
        <p className="font-display text-2xl font-bold">{loading ? 'Opening packaging…' : apiError || 'No packaged takes yet.'}</p>
        <Link to="/dataset-store/os06" className="mt-4 inline-block text-sm font-bold text-[#8FFF4A]">
          Open QA
        </Link>
      </div>
    );
  }

  const packMain = (
    <div className="px-os07 relative">
      <div className="mx-auto max-w-[1280px] px-4 pb-16 pt-6 sm:px-6">
        <p className="text-[11px] font-bold tracking-[0.18em] text-white/60">OS 07 · PACKAGING</p>
        <div className="mt-2 flex flex-wrap items-end justify-between gap-3">
          <div>
            <h1 className="font-display text-[clamp(1.6rem,3.4vw,2.35rem)] font-extrabold leading-tight">Packaging Wizard</h1>
            <p className="mt-1 max-w-xl text-sm text-[#B9B0D6]">MICA receives the QA Accept and walks you through the pack. Original is never overwritten.</p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {polish ? (
              <span className="rounded-full px-3 py-1.5 text-[11px] font-extrabold tracking-wider" style={{ background: 'rgba(255,230,0,.16)', color: '#FFE600' }}>
                Preview
              </span>
            ) : null}
            <Link to="/dataset-store/os06" className="btn-ghost px-3 py-2 text-xs">
              QA
            </Link>
            <Link to="/dataset-store/os08" className="btn-ghost px-3 py-2 text-xs">
              Delivery
            </Link>
          </div>
        </div>

        {apiError && (
          <div className="mt-3 rounded-2xl border border-orange-500/30 bg-orange-500/10 p-3 text-sm">
            {polish ? 'Postgres REST unavailable — packaging is open on seed preview. ' : ''}
            {apiError}
          </div>
        )}
        {notice && <div className="mt-3 rounded-2xl border border-[#FFE600]/40 bg-[#FFE600]/10 p-3 text-sm">{notice}</div>}

        <div className="mt-4 grid gap-4 lg:grid-cols-[280px_1fr] lg:items-start">
          <aside className="space-y-3">
            <div className="flex items-end justify-between">
              <h2 className="font-display text-lg font-extrabold">From QA</h2>
              <span className="rounded-full bg-white/10 px-2 py-1 text-[11px] font-bold">{allVideos.length}</span>
            </div>
            <div className="relative">
              <Search className="absolute left-3 top-3 h-4 w-4 text-[#8E86AD]" />
              <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search VID / task" className="!pl-9" aria-label="Search packaged takes" />
            </div>
            <div className="space-y-2">
              {filtered.map((v) => {
                const active = v.videoId === video.videoId;
                const fromQa = received && v.videoId === received.videoId;
                return (
                  <button
                    key={v.videoId}
                    type="button"
                    onClick={() => setSelectedVid(v.videoId)}
                    className={`w-full rounded-2xl p-3 text-left ${active ? 'glass ring-2 ring-[#8FFF4A]' : 'glass hover:bg-white/10'}`}
                  >
                    <div className="flex justify-between gap-2">
                      <span className="font-mono2 text-[11px] text-[#8E86AD]">{v.videoId}</span>
                      <span className="rounded-full bg-white/10 px-2 py-0.5 text-[10px] font-bold">QA {v.qaScore}</span>
                    </div>
                    <p className="mt-1 text-sm font-semibold [overflow-wrap:anywhere]">{v.taskName}</p>
                    <p className="mt-1 text-[11px] text-[#8E86AD]">{v.contributorCode}</p>
                    {fromQa && <p className="mt-2 text-[11px] font-extrabold text-[#8FFF4A]">Received from QA</p>}
                  </button>
                );
              })}
              {filtered.length === 0 && <p className="text-sm text-[#8E86AD]">No takes match this search.</p>}
            </div>
            <div className="glass card p-3">
              <p className="text-[11px] font-bold text-[#8E86AD]">BATCH</p>
              <p className="font-display mt-1 font-extrabold">{pkg?.packageName || '—'}</p>
              <p className="text-xs text-[#B9B0D6]">
                {pkg ? `${pkg.videoCount}/${pkg.targetCount} · ${pkg.status}` : 'No batch'}
              </p>
              <p className="mt-2 text-[11px] text-[#8E86AD]">Buyer company is hidden in contributor view. Eligible credits only.</p>
            </div>
          </aside>

          <PackagingWizard
            key={video.videoId}
            video={video}
            pkg={pkg}
            lang={lang}
            busy={busy}
            receivedFromQa={Boolean(received && video.videoId === received.videoId)}
            hideBuyer
            onLang={setLang}
            onValidate={onValidate}
            onConfirm={onConfirm}
            onReady={onReady}
          />
        </div>

        <p className="mt-8 text-center text-xs text-[#8E86AD]">OS 07 Packaging Wizard · original is never overwritten. Eligible credits only — spend-only, no cash-out.</p>
      </div>
    </div>
  );

  if (polish) return packMain;

  return (
    <PipelineTaskGate osNum={7}>
      {(ctx) => (
        <>
          <SystemPipelineRibbon ctx={ctx} osNum={7} />
          {packMain}
        </>
      )}
    </PipelineTaskGate>
  );
}
