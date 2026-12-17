import { Link } from 'react-router-dom';
import { pipelineOsHref, type SystemPipelineCtx } from '../../../lib/uprm/systemPipeline';

export default function SystemPipelineRibbon({ ctx, osNum }: { ctx: SystemPipelineCtx; osNum: number }) {
  const qaHref = pipelineOsHref(6, ctx);
  return (
    <div className="mx-auto max-w-[1280px] px-4 pt-4 sm:px-6">
      <div className="glass flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#8FFF4A]/25 px-4 py-3 text-xs">
        <p className="text-[#B9B0D6]">
          <span className="font-extrabold tracking-wide text-[#8FFF4A]">SYSTEM TASK</span>
          <span className="mx-2 text-white/30">·</span>
          <span className="mono">Task {ctx.taskId}</span>
          <span className="mx-2 text-white/30">·</span>
          <span className="mono">Project {ctx.projectRef}</span>
          <span className="mx-2 text-white/30">·</span>
          <span className="mono">{ctx.videoId}</span>
          <span className="mx-2 text-white/30">·</span>
          <span>{ctx.status}</span>
        </p>
        <div className="flex flex-wrap gap-2">
          <Link to={pipelineOsHref(4, ctx)} className="rounded-full border border-white/15 px-3 py-1 font-bold">
            Pipeline
          </Link>
          {osNum === 5 && ctx.status === 'Uploaded' ? (
            <Link to={qaHref} className="rounded-full bg-[#8FFF4A] px-3 py-1 font-extrabold text-[#0B0B1E]">
              Continue QA
            </Link>
          ) : null}
        </div>
      </div>
    </div>
  );
}