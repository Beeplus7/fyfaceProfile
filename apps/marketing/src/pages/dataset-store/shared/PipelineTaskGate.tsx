import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { fetchPipelineGate } from '../../../lib/pipeline/api';
import { canAccessOs, resolveSystemPipeline, type SystemPipelineCtx } from '../../../lib/uprm/systemPipeline';
import { readSessionCookie } from '../../../lib/production/session';

export default function PipelineTaskGate({
  osNum,
  children,
  onContext,
}: {
  osNum: number;
  children: (ctx: SystemPipelineCtx) => React.ReactNode;
  onContext?: (ctx: SystemPipelineCtx | null) => void;
}) {
  const [sp] = useSearchParams();
  const [ctx, setCtx] = useState<SystemPipelineCtx | null | undefined>(undefined);
  const [block, setBlock] = useState('');

  useEffect(() => {
    let cancelled = false;
    const session = readSessionCookie();
    const mfCode = sp.get('user') || sp.get('contributor') || session?.code || '';
    (async () => {
      try {
        const resolved = await resolveSystemPipeline(sp, mfCode);
        if (cancelled) return;
        const pipelineId = sp.get('pipeline');
        let gate = canAccessOs(osNum, resolved?.video ?? null);
        if (!pipelineId) {
          gate = {
            ok: false,
            message: 'No pipeline on this link.',
            instruction: 'Accept an admin task in UPRM, then open My Journey and tap Continue.',
          };
        } else {
          try {
            const apiGate = await fetchPipelineGate(pipelineId, String(osNum).padStart(2, '0'));
            if (!apiGate.allowed) gate = { ok: false, message: apiGate.reason, instruction: gate.instruction };
          } catch {
            gate = { ok: false, message: 'Pipeline API unavailable.', instruction: gate.instruction };
          }
        }
        if (!resolved) gate = { ok: false, message: gate.message || 'No pipeline task.', instruction: gate.instruction };
        setCtx(resolved);
        setBlock(gate.ok ? '' : gate.message);
        onContext?.(resolved);
      } catch (e) {
        if (cancelled) return;
        setCtx(null);
        setBlock(e instanceof Error ? e.message : 'Could not load pipeline task');
        onContext?.(null);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [sp, osNum, onContext]);

  if (ctx === undefined) {
    return (
      <div className="mx-auto max-w-[720px] px-4 py-16 text-center text-sm text-[#B9B0D6]">
        Loading system task from pipeline…
      </div>
    );
  }

  if (!ctx || block) {
    const instruction = canAccessOs(osNum, ctx?.video ?? null).instruction;
    return (
      <div className="mx-auto max-w-[720px] px-4 py-16">
        <div className="glass rounded-2xl border border-[#FFE600]/30 p-8 text-center">
          <p className="font-head text-xl font-bold">System task required</p>
          <p className="mt-3 text-sm text-[#B9B0D6]">
            {block ||
              'Accept a Main-system admin task from UPRM. Capture → QA → Pack → Delivery → Wallet → Legal only runs on pipeline rows with Task ID + project ref.'}
          </p>
          {instruction ? <p className="mt-4 text-xs text-[#8E86AD]">{instruction}</p> : null}
          <div className="mt-6 flex flex-wrap justify-center gap-3">
            <Link
              to="/dataset-store/uprm?role=contributor"
              className="rounded-full bg-[#8FFF4A] px-5 py-2.5 text-sm font-extrabold text-[#0B0B1E]"
            >
              Open UPRM
            </Link>
            <Link to="/dataset-store/os04?role=contributor" className="rounded-full border border-white/20 px-5 py-2.5 text-sm font-semibold">
              Task pipeline (OS 04)
            </Link>
          </div>
        </div>
      </div>
    );
  }

  return <>{children(ctx)}</>;
}