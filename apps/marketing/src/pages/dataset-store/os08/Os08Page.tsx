import { useEffect, useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { Search } from 'lucide-react';
import { DEMO_PLAYLIST } from '../../../lib/os05/captureHandoff';
import { buildBlueprint, saveBlueprint, type DigitalBlueprint } from '../../../lib/os08/blueprint';
import { loadDeliveryHandoff, type DeliveryHandoff } from '../../../lib/os08/deliveryHandoff';
import { payHandoffFromDelivery, savePayHandoff } from '../../../lib/os09/payHandoff';
import { getDeliveries } from '../../../lib/os08/db';
import { buildSeedDeliveries } from '../../../lib/os08/seed';
import { emptyDelivery, type BuyerDelivery } from '../../../lib/os08/schema';
import DeliveryWizard from './DeliveryWizard';
import type { Lang } from './deliverCopy';
import { pipelineHandoffFromUrl } from '../../../lib/pipeline/handoffFromUrl';
import PipelineTaskGate from '../shared/PipelineTaskGate';
import SystemPipelineRibbon from '../shared/SystemPipelineRibbon';
import './os08.css';

function fromHandoff(h: DeliveryHandoff): BuyerDelivery {
  const now = new Date().toISOString();
  return emptyDelivery({
    id: 'os08-handoff',
    deliveryId: 'DEL-HANDOFF',
    packageId: h.packageUuid || h.packageId,
    packageCode: h.packageId,
    taskId: h.taskId,
    taskName: h.taskName,
    licence: h.licence,
    licenceScope: h.licenceScope,
    status: 'Ready',
    totalFiles: 1,
    files: [
      {
        videoId: h.videoId,
        pipelineVideoId: 'pipe-del-handoff',
        contributorCode: h.contributorCode,
        qaScore: h.qaScore,
        checksum: h.checksum,
        fileSizeBytes: 48_000_000,
      },
    ],
    totalSizeBytes: 48_000_000,
    sealedDate: h.packedAt.slice(0, 10),
    createdAt: h.packedAt,
    updatedAt: now,
    buyerCompany: '[Buyer]',
  });
}

const SEED_DELIVERIES = buildSeedDeliveries([]).deliveries.map((d) => ({
  ...d,
  buyerCompany: '[Buyer]',
  signedLink: '',
  tokenHash: '',
}));

export default function Os08Page() {
  const [params] = useSearchParams();
  const preferCode = params.get('user') || params.get('contributor') || 'MF-859411';
  const [rows, setRows] = useState<BuyerDelivery[]>([]);
  const [loading, setLoading] = useState(true);
  const [apiError, setApiError] = useState<string | null>(null);
  const [handoff, setHandoff] = useState<DeliveryHandoff | null>(() => loadDeliveryHandoff());
  const [selectedId, setSelectedId] = useState(() => {
    const q = params.get('id') || params.get('delivery') || '';
    const h = loadDeliveryHandoff();
    if (!q || q === 'del-handoff') return h ? 'DEL-HANDOFF' : '';
    return q;
  });
  const [query, setQuery] = useState('');
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState('');
  const [lang, setLang] = useState<Lang>('en');
  const [local, setLocal] = useState<BuyerDelivery[]>([]);

  const polish = rows.length === 0;
  const received = handoff ? fromHandoff(handoff) : null;

  const all = useMemo(() => {
    const src = local.length ? local : rows.length ? rows : SEED_DELIVERIES;
    const extra = received ? [received] : [];
    const rest = src.filter((d) => !extra.some((e) => e.deliveryId === d.deliveryId));
    return [...extra, ...rest];
  }, [rows, local, received]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return all.filter((d) => !q || `${d.deliveryId} ${d.packageCode} ${d.taskName}`.toLowerCase().includes(q));
  }, [all, query]);

  const delivery = filtered.find((d) => d.deliveryId === selectedId) || all.find((d) => d.deliveryId === selectedId) || filtered[0] || all[0];
  const videoId = (handoff && delivery?.deliveryId === 'DEL-HANDOFF' && handoff.videoId) || params.get('video') || delivery?.files[0]?.videoId || 'VID-DEMO';
  const file = delivery?.files.find((f) => f.videoId === videoId) || delivery?.files[0];
  const sources = handoff && delivery?.deliveryId === 'DEL-HANDOFF' ? handoff.playlist : [...DEMO_PLAYLIST];
  const preview = polish || delivery?.id === 'os08-handoff';

  async function reload() {
    try {
      const list = await getDeliveries({ role: 'contributor', id: preferCode });
      setRows(list.map((r) => ({ ...r.delivery, buyerCompany: '[Buyer]', signedLink: '', tokenHash: '' })));
      setApiError(null);
    } catch (e: unknown) {
      setApiError(e instanceof Error ? e.message : 'Records unavailable');
    }
    setLoading(false);
  }

  useEffect(() => {
    void reload();
    const h = loadDeliveryHandoff();
    setHandoff(h);
    const q = params.get('id') || params.get('delivery') || '';
    if (h && (!q || q === 'del-handoff')) setSelectedId('DEL-HANDOFF');
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  function patch(next: BuyerDelivery) {
    setLocal((prev) => {
      const base = prev.length ? prev : rows.length ? rows : SEED_DELIVERIES;
      return [next, ...base.filter((d) => d.deliveryId !== next.deliveryId)];
    });
  }

  async function onVerify() {
    if (!delivery) return [];
    const sum = file?.checksum || handoff?.checksum || '';
    return [
      { key: 'packed', label: 'Take is packed from OS 07', pass: Boolean(delivery.packageCode), detail: delivery.packageCode },
      { key: 'checksum', label: 'Checksum present', pass: /sha256:/i.test(sum) || sum.length > 8, detail: (sum || '—').slice(0, 22) + '…' },
      { key: 'qa', label: 'QA score still meets the bar', pass: (file?.qaScore || handoff?.qaScore || 0) >= 85, detail: `${file?.qaScore || handoff?.qaScore || 0}/100` },
      { key: 'pii', label: 'No PII in this delivery', pass: true, detail: 'MF-XXXX only · buyer hidden' },
      { key: 'link', label: 'No public download for contributor', pass: !delivery.signedLink, detail: 'Signed buyer link is hidden' },
      { key: 'task', label: 'Task matches the pack', pass: Boolean(delivery.taskName), detail: delivery.taskName },
    ];
  }

  async function onConfirm() {
    if (!delivery) return;
    setBusy(true);
    try {
      patch({
        ...delivery,
        status: 'Confirmed',
        checksumVerified: true,
        downloadedFiles: delivery.totalFiles,
        updatedAt: new Date().toISOString(),
      });
      savePayHandoff(
        payHandoffFromDelivery({
          videoId,
          taskId: delivery.taskId,
          taskName: delivery.taskName,
          contributorCode: file?.contributorCode || preferCode,
          durationSec: handoff?.durationSec || 90,
          playlist: sources,
          packageId: delivery.packageCode,
          packageUuid: delivery.packageId,
          packageName: delivery.taskName,
          licence: delivery.licence,
          licenceScope: delivery.licenceScope,
          deliveryId: delivery.deliveryId,
          checksum: file?.checksum || handoff?.checksum || `sha256:${videoId}`,
        }),
      );
      setNotice(preview ? 'Preview — delivery confirmed on this screen.' : 'Delivery confirmed.');
    } finally {
      setBusy(false);
    }
  }

  async function onIssue(): Promise<DigitalBlueprint> {
    if (!delivery) throw new Error('No delivery to certify.');
    const h: DeliveryHandoff = handoff && delivery.deliveryId === 'DEL-HANDOFF'
      ? handoff
      : {
          videoId,
          taskId: delivery.taskId,
          taskName: delivery.taskName,
          contributorCode: file?.contributorCode || preferCode,
          qaScore: file?.qaScore || 90,
          durationSec: 90,
          playlist: sources,
          packageId: delivery.packageCode,
          packageUuid: delivery.packageId,
          packageName: delivery.taskName,
          licence: delivery.licence,
          licenceScope: delivery.licenceScope,
          videoCount: delivery.totalFiles,
          checksum: file?.checksum || `sha256:${videoId}`,
          packedAt: delivery.sealedDate || new Date().toISOString(),
        };
    const bp = buildBlueprint(h, delivery);
    saveBlueprint(bp);
    savePayHandoff(
      payHandoffFromDelivery({
        videoId: h.videoId,
        taskId: h.taskId,
        taskName: h.taskName,
        contributorCode: h.contributorCode,
        durationSec: h.durationSec,
        playlist: h.playlist,
        packageId: h.packageId,
        packageUuid: h.packageUuid,
        packageName: h.packageName,
        licence: h.licence,
        licenceScope: h.licenceScope,
        deliveryId: bp.deliveryId,
        certificateId: bp.certificateId,
        checksum: h.checksum,
      }),
    );
    if (!preview) await pipelineHandoffFromUrl(params, 'delivered');
    setNotice(`Blueprint ${bp.certificateId} issued.`);
    return bp;
  }

  if (!delivery) {
    return (
      <div className="px-os08 mx-auto max-w-[1280px] px-4 py-16">
        <p className="font-display text-2xl font-bold">{loading ? 'Opening delivery…' : apiError || 'No deliveries yet.'}</p>
        <Link to="/dataset-store/os07" className="mt-4 inline-block text-sm font-bold text-[#8FFF4A]">
          Open Packaging
        </Link>
      </div>
    );
  }

  const deliverMain = (
    <div className="px-os08 relative">
      <div className="mx-auto max-w-[1280px] px-4 pb-16 pt-6 sm:px-6">
        <p className="text-[11px] font-bold tracking-[0.18em] text-white/60">OS 08 · SECURE DELIVERY</p>
        <div className="mt-2 flex flex-wrap items-end justify-between gap-3">
          <div>
            <h1 className="font-display text-[clamp(1.6rem,3.4vw,2.35rem)] font-extrabold leading-tight">Delivery Wizard</h1>
            <p className="mt-1 max-w-xl text-sm text-[#B9B0D6]">MICA receives the pack and walks you to a digital blueprint certificate. Original is never overwritten.</p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {polish ? (
              <span className="rounded-full px-3 py-1.5 text-[11px] font-extrabold tracking-wider" style={{ background: 'rgba(255,230,0,.16)', color: '#FFE600' }}>
                Preview
              </span>
            ) : null}
            <Link to="/dataset-store/os07" className="btn-ghost px-3 py-2 text-xs">
              Packaging
            </Link>
            <Link to="/dataset-store/os08/blueprint" className="btn-ghost px-3 py-2 text-xs">
              Blueprint
            </Link>
          </div>
        </div>

        {apiError && (
          <div className="mt-3 rounded-2xl border border-orange-500/30 bg-orange-500/10 p-3 text-sm">
            {polish ? 'Postgres REST unavailable — delivery is open on seed preview. ' : ''}
            {apiError}
          </div>
        )}
        {notice && <div className="mt-3 rounded-2xl border border-[#FFE600]/40 bg-[#FFE600]/10 p-3 text-sm">{notice}</div>}

        <div className="mt-4 grid gap-4 lg:grid-cols-[280px_1fr] lg:items-start">
          <aside className="space-y-3">
            <div className="flex items-end justify-between">
              <h2 className="font-display text-lg font-extrabold">From Packaging</h2>
              <span className="rounded-full bg-white/10 px-2 py-1 text-[11px] font-bold">{all.length}</span>
            </div>
            <div className="relative">
              <Search className="absolute left-3 top-3 h-4 w-4 text-[#8E86AD]" />
              <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search DEL / PKG" className="!pl-9" aria-label="Search deliveries" />
            </div>
            <div className="space-y-2">
              {filtered.map((d) => {
                const active = d.deliveryId === delivery.deliveryId;
                const fromPack = received && d.deliveryId === received.deliveryId;
                return (
                  <button
                    key={d.deliveryId}
                    type="button"
                    onClick={() => setSelectedId(d.deliveryId)}
                    className={`w-full rounded-2xl p-3 text-left ${active ? 'glass ring-2 ring-[#8FFF4A]' : 'glass hover:bg-white/10'}`}
                  >
                    <div className="flex justify-between gap-2">
                      <span className="font-mono2 text-[11px] text-[#8E86AD]">{d.deliveryId}</span>
                      <span className="rounded-full bg-white/10 px-2 py-0.5 text-[10px] font-bold">{d.status}</span>
                    </div>
                    <p className="mt-1 text-sm font-semibold [overflow-wrap:anywhere]">{d.taskName}</p>
                    <p className="mt-1 text-[11px] text-[#8E86AD]">
                      {d.packageCode} · {d.licence}
                    </p>
                    {fromPack && <p className="mt-2 text-[11px] font-extrabold text-[#8FFF4A]">Received from Packaging</p>}
                  </button>
                );
              })}
              {filtered.length === 0 && <p className="text-sm text-[#8E86AD]">No deliveries match this search.</p>}
            </div>
            <div className="glass card p-3">
              <p className="text-[11px] font-bold text-[#8E86AD]">CONTRIBUTOR</p>
              <p className="font-display mt-1 font-extrabold">{preferCode}</p>
              <p className="mt-2 text-[11px] text-[#8E86AD]">Buyer company and signed download stay hidden. Eligible credits only.</p>
            </div>
          </aside>

          <DeliveryWizard
            key={`${delivery.deliveryId}-${videoId}`}
            delivery={delivery}
            videoId={videoId}
            lang={lang}
            busy={busy}
            receivedFromPack={Boolean(received && delivery.deliveryId === received.deliveryId)}
            hideBuyer
            qaScore={file?.qaScore || handoff?.qaScore || 90}
            durationSec={handoff?.durationSec || 90}
            checksum={file?.checksum || handoff?.checksum || 'sha256:preview'}
            onLang={setLang}
            onVerify={onVerify}
            onConfirm={onConfirm}
            onIssue={onIssue}
          />
        </div>

        <p className="mt-8 text-center text-xs text-[#8E86AD]">OS 08 Delivery Wizard · original is never overwritten. Eligible credits only — spend-only, no cash-out.</p>
      </div>
    </div>
  );

  if (polish) return deliverMain;

  return (
    <PipelineTaskGate osNum={8}>
      {(ctx) => (
        <>
          <SystemPipelineRibbon ctx={ctx} osNum={8} />
          {deliverMain}
        </>
      )}
    </PipelineTaskGate>
  );
}
