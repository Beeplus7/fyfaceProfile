import { useEffect, useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { Search } from 'lucide-react';
import type { Os04Contributor, PipelineVideo, TaskBrief } from '../../../lib/os04/schema';
import { createStudioSession, getContributorTags, getPipeline, getTaskBriefs, listSessions, runUpload, updateStudioSession } from '../../../lib/os05/db';
import { trimVideo } from '../../../lib/os05/studio';
import type { Os05Status, StudioChecks, StudioSession } from '../../../lib/os05/schema';
import { loadStudioSession } from '../../../lib/os05/fromBrief';
import { SEED_BRIEFS, SEED_CONTRIBUTORS, SEED_VIDEOS } from '../../../lib/os04/seed';
import { DEMO_PLAYLIST, saveCaptureHandoff, storeTakeBlob } from '../../../lib/os05/captureHandoff';
import CaptureWizard, { type Answers, type WizardBrief } from './CaptureWizard';
import type { Lang } from './captureCopy';
import PipelineTaskGate from '../shared/PipelineTaskGate';
import SystemPipelineRibbon from '../shared/SystemPipelineRibbon';
import { markCaptureUploaded } from '../../../lib/uprm/systemPipeline';
import { pipelineHandoff, pipelineSave } from '../../../lib/pipeline/api';
import { readSessionCookie } from '../../../lib/production/session';
import './os05.css';

function previewSessions(): StudioSession[] {
  const b1 = SEED_BRIEFS[0];
  const b2 = SEED_BRIEFS[1];
  const b3 = SEED_BRIEFS[2];
  const c1 = SEED_CONTRIBUTORS[0];
  const c2 = SEED_CONTRIBUTORS[1];
  const c3 = SEED_CONTRIBUTORS[2];
  const v3 = SEED_VIDEOS.find((v) => v.taskId === 'TB-003' && v.contributorCode === c3.contributorCode);
  return [
    { ...loadStudioSession(b1, c1, undefined), id: 'os05-preview-capturing', status: 'Capturing' },
    { ...loadStudioSession(b2, c2, undefined), id: 'os05-preview-reviewing', status: 'Reviewing' },
    {
      ...loadStudioSession(b3, c3, v3),
      id: 'os05-preview-uploaded',
      status: 'Uploaded',
      uploadProgress: 100,
      uploadStatus: 'Complete',
    },
  ];
}

const PREVIEW_SESSIONS = previewSessions();

type UiBrief = WizardBrief & {
  contributorId: string;
  pipelineVideo?: PipelineVideo;
  raw: TaskBrief;
  duration: string;
  level: string;
  qa: number;
};

function toUiBrief(b: TaskBrief, contribs: Os04Contributor[], videos: PipelineVideo[], preferCode?: string): UiBrief {
  const pv =
    videos.find((v) => v.taskId === b.id && (!preferCode || v.contributorCode === preferCode) && v.reshootTodo) ||
    videos.find((v) => v.taskId === b.id && (!preferCode || v.contributorCode === preferCode)) ||
    videos.find((v) => v.taskId === b.id);
  const c =
    contribs.find((x) => x.id === pv?.contributorId || x.contributorCode === pv?.contributorCode || x.contributorCode === preferCode) ||
    contribs[0];
  return {
    id: b.id,
    task: b.taskName,
    skill: b.skill,
    mount: `${b.techSpec.mount}-mount ${b.techSpec.resolution}${b.techSpec.fps}`,
    pay: b.payPerVideo,
    deadline: b.deadline,
    place: (b.countries || []).join(' / ') || b.environment,
    steps: b.steps,
    mustShow: b.mustShow,
    mustNot: b.mustNotShow,
    duration: '1–5 min',
    contributor: c?.contributorCode || 'MF-0001',
    contributorId: c?.id || '',
    level: c?.level || 'L3',
    qa: c?.quality.practicalQA ?? 94,
    pipelineVideo: pv,
    raw: b,
  };
}

const passingChecks = (): StudioChecks => ({
  privacy: 'Pass',
  safety: 'Pass',
  framing: 'Pass',
  handsVisible: true,
  lighting: 'Good',
  angleOk: true,
  durationOk: true,
});

export default function Os05Page() {
  const [params] = useSearchParams();
  const [selectedId, setSelectedId] = useState(params.get('task') || '');
  const [category, setCategory] = useState('All');
  const [query, setQuery] = useState('');
  const [briefsRaw, setBriefsRaw] = useState<TaskBrief[]>([]);
  const [contribsRaw, setContribsRaw] = useState<Os04Contributor[]>([]);
  const [videosRaw, setVideosRaw] = useState<PipelineVideo[]>([]);
  const [sessions, setSessions] = useState<StudioSession[]>([]);
  const [loading, setLoading] = useState(true);
  const [apiError, setApiError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<string | null>(null);
  const [lang, setLang] = useState<Lang>('en');

  const preferCode = params.get('contributor') || params.get('user') || undefined;
  const polish = briefsRaw.length === 0;
  const briefSrc = polish ? SEED_BRIEFS : briefsRaw;
  const contribSrc = polish ? SEED_CONTRIBUTORS : contribsRaw;
  const videoSrc = polish ? SEED_VIDEOS : videosRaw;
  const sessionSrc = sessions.length ? sessions : polish ? PREVIEW_SESSIONS : [];
  const uiBriefs = useMemo(() => briefSrc.map((b) => toUiBrief(b, contribSrc, videoSrc, preferCode)), [briefSrc, contribSrc, videoSrc, preferCode]);
  const brief = uiBriefs.find((b) => b.id === selectedId) || uiBriefs[0];
  const session = sessionSrc
    .filter((s) => s.taskId === brief?.id)
    .sort((a, b) => b.version - a.version || (a.updatedAt < b.updatedAt ? 1 : -1))[0];
  const skills = useMemo(() => ['All', ...Array.from(new Set(uiBriefs.map((b) => b.skill)))], [uiBriefs]);
  const filtered = useMemo(
    () => uiBriefs.filter((b) => (category === 'All' || b.skill === category) && (b.task + ' ' + b.skill).toLowerCase().includes(query.toLowerCase())),
    [uiBriefs, category, query],
  );

  async function reloadRecords() {
    try {
      const [b, c, v, s] = await Promise.all([getTaskBriefs(), getContributorTags(), getPipeline(), listSessions()]);
      setBriefsRaw(b);
      setContribsRaw(c);
      setVideosRaw(v);
      setSessions(s);
      setApiError(null);
      if (!selectedId && b[0]) setSelectedId(b[0].id);
    } catch (e: unknown) {
      setApiError(e instanceof Error ? e.message : 'Records unavailable');
    }
    setLoading(false);
  }

  useEffect(() => {
    void reloadRecords();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    const q = params.get('task');
    if (q) setSelectedId(q);
  }, [params]);

  const actor = { role: 'contributor' as const, id: brief?.contributorId || brief?.contributor || 'os05-ui' };

  async function ensureSession(): Promise<StudioSession | undefined> {
    if (session) return session;
    if (!brief) return undefined;
    const contrib = contribSrc.find((x) => x.id === brief.contributorId) || contribSrc[0];
    if (polish) {
      const draft = { ...loadStudioSession(brief.raw, contrib, brief.pipelineVideo), id: `os05-preview-${brief.id}` };
      setSessions((prev) => {
        const list = prev.length ? prev : PREVIEW_SESSIONS;
        return [draft, ...list.filter((s) => s.id !== draft.id)];
      });
      return draft;
    }
    const created = await createStudioSession(brief.raw, contrib, brief.pipelineVideo);
    await reloadRecords();
    return created;
  }

  async function saveSession(cur: StudioSession, next: Partial<StudioSession>) {
    if (polish) {
      const list = sessions.length ? sessions : PREVIEW_SESSIONS;
      const merged = { ...cur, ...next, updatedAt: new Date().toISOString() };
      setSessions(list.some((s) => s.id === cur.id) ? list.map((s) => (s.id === cur.id ? merged : s)) : [merged, ...list]);
      setResult('Preview — not written to Postgres.');
      return merged;
    }
    const updated = await updateStudioSession(cur.id, next, actor);
    await reloadRecords();
    return updated;
  }

  async function onSaveNote(stepIndex: number, note: string) {
    const cur = (await ensureSession()) || session;
    if (!cur) return;
    const steps = cur.steps.map((st, i) => (i === stepIndex ? { ...st, note } : st));
    await saveSession(cur, { steps });
  }

  async function onSend(payload: {
    blob: Blob | null;
    answers: Answers;
    filmedSeconds: number;
    trimStart: number;
    trimEnd: number;
    checksPass: boolean;
    videoUrl: string | null;
    playlist: string[];
    source: 'demo' | 'camera' | 'file';
  }) {
    setBusy(true);
    setResult(null);
    try {
      const cur = (await ensureSession()) || session;
      if (!cur) throw new Error('Could not open a studio session.');
      const checks = payload.checksPass ? passingChecks() : cur.checks;
      const trimmed = trimVideo(cur, payload.trimStart, Math.max(payload.trimEnd, payload.trimStart + 1));
      const blobKey = payload.blob ? `take-${brief.id}` : undefined;
      if (payload.blob) await storeTakeBlob(`take-${brief.id}`, payload.blob);
      const pipelineId = params.get('pipeline');
      if (!pipelineId) {
        saveCaptureHandoff({
          taskId: brief.id,
          taskName: brief.task,
          contributorCode: brief.contributor,
          videoUrl: payload.videoUrl || payload.playlist[0] || DEMO_PLAYLIST[0],
          playlist: payload.playlist.length ? payload.playlist : payload.videoUrl ? [payload.videoUrl] : [...DEMO_PLAYLIST],
          durationSec: payload.filmedSeconds,
          filmedAt: new Date().toISOString(),
          steps: payload.answers.steps,
          source: payload.source,
          blobKey,
        });
      }
      await saveSession(cur, {
        checks,
        steps: trimmed.steps,
        editedFileUrl: trimmed.editedFileUrl,
        originalFileUrl: payload.videoUrl || cur.originalFileUrl,
        status: 'Reviewing' as Os05Status,
        metadataJson: {
          ...cur.metadataJson,
          durationSec: payload.filmedSeconds,
          timestamps: { ...cur.metadataJson.timestamps, recordedAt: new Date().toISOString() },
        },
      });
      if (polish) {
        await saveSession(cur, { status: 'Uploaded', uploadProgress: 100, uploadStatus: 'Complete', checks });
        setResult('Take sent to QA. Open QA Wizard to watch MICA analyse it.');
        setBusy(false);
        return;
      }
      const live = (await listSessions()).find((s) => s.id === cur.id) || cur;
      const blob = payload.blob || new Blob([`os05-${cur.id}-${Date.now()}`], { type: 'video/webm' });
      const updated = await runUpload(live, blob);
      await reloadRecords();
      if (updated.status === 'Uploaded' && brief.pipelineVideo) {
        const code = brief.contributor || readSessionCookie()?.code || '';
        if (code) await markCaptureUploaded(code, brief.id, brief.pipelineVideo.videoId);
      }
      if (pipelineId && updated.status === 'Uploaded') {
        await pipelineSave(pipelineId, {
          recorded_seconds: payload.filmedSeconds,
          status: 'capture_done',
          stage: 'capture_done',
        });
        await pipelineHandoff(pipelineId, 'capture_done');
      }
      setResult(updated.status === 'Uploaded' ? 'Sent to QA. Pipeline is Uploaded.' : `Upload ${updated.uploadStatus}.`);
    } catch (e: unknown) {
      setResult(`Could not send: ${e instanceof Error ? e.message : String(e)}`);
      throw e;
    } finally {
      setBusy(false);
    }
  }

  if (!brief) {
    return (
      <div className="px-os05 mx-auto max-w-[1280px] px-4 py-16">
        <p className="font-display text-2xl font-bold">{loading ? 'Opening studio…' : apiError || 'No briefs in OS 04 yet.'}</p>
        <Link to="/dataset-store/os04" className="mt-4 inline-block text-sm font-bold text-[#8FFF4A]">
          Open Tasks
        </Link>
      </div>
    );
  }

  const studio = (
    <div className="px-os05 relative">
      <div className="mx-auto max-w-[1280px] px-4 pb-16 pt-6 sm:px-6">
        <p className="text-[11px] font-bold tracking-[0.18em] text-white/60">OS 05 · CAPTURE STUDIO</p>
        <div className="mt-2 flex flex-wrap items-end justify-between gap-3">
          <div>
            <h1 className="font-display text-[clamp(1.6rem,3.4vw,2.35rem)] font-extrabold leading-tight">Capture Wizard</h1>
            <p className="mt-1 max-w-xl text-sm text-[#B9B0D6]">MICA walks the take with you. Original is never overwritten. Eligible credits only.</p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {polish ? (
              <span className="rounded-full px-3 py-1.5 text-[11px] font-extrabold tracking-wider" style={{ background: 'rgba(255,230,0,.16)', color: '#FFE600' }}>
                Preview
              </span>
            ) : null}
            <Link to="/dataset-store/os04" className="btn-ghost px-3 py-2 text-xs">
              Tasks
            </Link>
          </div>
        </div>

        <div className="mt-4 flex flex-col gap-2 lg:flex-row">
          <div className="relative flex-1">
            <Search className="absolute left-3 top-3 h-4 w-4 text-[#8E86AD]" />
            <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search briefs by task or skill" className="!pl-9" aria-label="Search briefs" />
          </div>
          <div className="flex gap-2 overflow-x-auto pb-1">
            {skills.map((c) => (
              <button
                key={c}
                type="button"
                onClick={() => setCategory(c)}
                className={`whitespace-nowrap rounded-full border px-3 py-2 text-xs font-semibold ${category === c ? 'border-transparent bg-white text-black' : 'border-white/10 bg-white/5'}`}
              >
                {c}
              </button>
            ))}
          </div>
        </div>

        {apiError && (
          <div className="mt-3 rounded-2xl border border-orange-500/30 bg-orange-500/10 p-3 text-sm">
            {polish ? 'Postgres REST unavailable — studio is open on seed preview. ' : ''}
            {apiError}
          </div>
        )}
        {result && <div className="mt-3 rounded-2xl border border-[#FFE600]/40 bg-[#FFE600]/10 p-3 text-sm">{result}</div>}

        <section aria-label="Briefs from OS 04" className="mt-4 grid gap-3 sm:grid-cols-3">
          {filtered.map((b) => {
            const active = b.id === brief.id;
            const s = sessionSrc.find((x) => x.taskId === b.id);
            return (
              <button
                key={b.id}
                type="button"
                onClick={() => setSelectedId(b.id)}
                className={`card p-4 text-left transition ${active ? 'glass ring-2 ring-[#8FFF4A]' : 'glass hover:bg-white/10'}`}
              >
                <div className="flex justify-between gap-2">
                  <span className="font-mono2 text-[11px] text-[#8E86AD]">
                    {b.id} · {b.skill}
                  </span>
                  <span className="font-display font-bold text-[#8FFF4A]">{b.pay} MFC eligible</span>
                </div>
                <h2 className="font-display mt-2 text-xl font-extrabold [overflow-wrap:anywhere]">{b.task}</h2>
                <p className="text-sm text-[#B9B0D6]">
                  {b.mount} · Deadline {b.deadline}
                </p>
                <p className="mt-3 text-xs font-semibold">{s ? `Session: ${s.status} · v${s.version}` : 'Select to film with MICA'}</p>
              </button>
            );
          })}
          {filtered.length === 0 && <p className="text-sm text-[#8E86AD]">No briefs match this search.</p>}
        </section>

        <div className="mt-5">
          <CaptureWizard
            key={brief.id}
            brief={brief}
            lang={lang}
            busy={busy}
            onLang={setLang}
            onSaveNote={(i, n) => void onSaveNote(i, n)}
            onSend={onSend}
            onAnother={() => {
              const next = filtered.find((b) => b.id !== brief.id) || uiBriefs.find((b) => b.id !== brief.id);
              if (next) setSelectedId(next.id);
            }}
          />
        </div>

        <p className="mt-8 text-center text-xs text-[#8E86AD]">OS 05 Capture Wizard · original is never overwritten. Eligible credits only — spend-only, no cash-out.</p>
      </div>
    </div>
  );

  if (polish) return studio;

  return (
    <PipelineTaskGate osNum={5}>
      {(ctx) => (
        <>
          <SystemPipelineRibbon ctx={ctx} osNum={5} />
          {studio}
        </>
      )}
    </PipelineTaskGate>
  );
}
