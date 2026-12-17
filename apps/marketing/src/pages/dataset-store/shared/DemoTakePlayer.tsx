import { useEffect, useRef, useState } from 'react';
import { Pause, Play } from 'lucide-react';
import { fmt } from '../os05/captureCopy';

type Props = {
  sources: string[];
  playing: boolean;
  onPlayingChange: (p: boolean) => void;
  onTime?: (current: number, duration: number) => void;
  onEnded?: () => void;
  className?: string;
  label?: string;
};

export default function DemoTakePlayer({ sources, playing, onPlayingChange, onTime, onEnded, className, label }: Props) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const [clip, setClip] = useState(0);
  const [durations, setDurations] = useState<number[]>(() => sources.map(() => 0));
  const [localTime, setLocalTime] = useState(0);

  const totalDur = durations.reduce((a, b) => a + b, 0) || sources.length * 11;
  const prefix = durations.slice(0, clip).reduce((a, b) => a + b, 0);
  const current = prefix + localTime;

  useEffect(() => {
    setClip(0);
    setDurations(sources.map(() => 0));
    setLocalTime(0);
  }, [sources.join('|')]);

  useEffect(() => {
    const el = videoRef.current;
    if (!el) return;
    if (playing) void el.play().catch(() => onPlayingChange(false));
    else el.pause();
  }, [playing, clip, onPlayingChange]);

  function emit(nextLocal: number, clipIndex = clip, durs = durations) {
    const pre = durs.slice(0, clipIndex).reduce((a, b) => a + b, 0);
    const tot = durs.reduce((a, b) => a + b, 0) || sources.length * 11;
    onTime?.(pre + nextLocal, tot);
  }

  return (
    <div className={`overflow-hidden rounded-2xl bg-black ${className || ''}`}>
      <div className="relative">
        <video
          ref={videoRef}
          src={sources[clip]}
          playsInline
          className="aspect-video w-full bg-black object-cover"
          onLoadedMetadata={(e) => {
            const d = e.currentTarget.duration || 0;
            setDurations((prev) => {
              const next = [...prev];
              next[clip] = d;
              return next;
            });
          }}
          onTimeUpdate={(e) => {
            const t = e.currentTarget.currentTime;
            setLocalTime(t);
            emit(t);
          }}
          onEnded={() => {
            if (clip + 1 < sources.length) {
              setClip(clip + 1);
              setLocalTime(0);
              return;
            }
            onPlayingChange(false);
            onEnded?.();
          }}
        />
        <div className="pointer-events-none absolute left-3 top-3 rounded-full bg-black/60 px-2.5 py-1 text-[11px] font-bold">
          {playing ? '● LIVE' : 'PREVIEW'} · {label || 'AI demo take'}
        </div>
        <div className="pointer-events-none absolute right-3 top-3 rounded-full bg-black/60 px-2.5 py-1 text-[11px] font-bold tabular-nums">
          {fmt(current)} / {fmt(totalDur)}
        </div>
        <button
          type="button"
          onClick={() => onPlayingChange(!playing)}
          className="absolute inset-0 m-auto grid h-14 w-14 place-items-center rounded-full bg-[#8FFF4A] text-[#0b0b1e]"
          aria-label={playing ? 'Pause' : 'Play'}
        >
          {playing ? <Pause size={22} /> : <Play size={22} className="ml-0.5" />}
        </button>
      </div>
      <div className="flex items-center gap-3 p-3">
        <button
          type="button"
          onClick={() => onPlayingChange(!playing)}
          className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-[#8FFF4A] text-[#0b0b1e]"
          aria-label={playing ? 'Pause video' : 'Play video'}
        >
          {playing ? <Pause size={18} /> : <Play size={18} className="ml-0.5" />}
        </button>
        <input
          type="range"
          min={0}
          max={Math.max(1, totalDur)}
          step={0.1}
          value={current}
          onChange={(e) => {
            const want = Number(e.target.value);
            let acc = 0;
            let idx = 0;
            for (let i = 0; i < durations.length; i++) {
              const d = durations[i] || 11;
              if (want <= acc + d) {
                idx = i;
                break;
              }
              acc += d;
              idx = i;
            }
            const local = Math.max(0, want - acc);
            if (idx !== clip) setClip(idx);
            const el = videoRef.current;
            if (el) el.currentTime = local;
            setLocalTime(local);
            emit(local, idx);
          }}
        />
        <span className="whitespace-nowrap text-[12px] font-bold tabular-nums">
          {fmt(current)} / {fmt(totalDur)}
        </span>
      </div>
    </div>
  );
}
