"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Pause, Play, PlayCircle } from "lucide-react";
import { Thumb } from "@/components/ui";

/**
 * Visible lesson preview. The hosted preview iframe is often short and does
 * not reliably trigger lazy-loaded images, so this paints the poster
 * immediately and plays a short in-place preview instead of a blank frame.
 */
export function PreviewPoster({
  title,
  subtitle,
  thumbnailUrl,
  minutes,
  href,
  monogram,
}: {
  title: string;
  subtitle?: string;
  thumbnailUrl?: string | null;
  minutes: number;
  href: string;
  monogram: string;
}) {
  const [playing, setPlaying] = useState(false);
  const [elapsed, setElapsed] = useState(0);
  const duration = Math.max(30, Math.min(minutes, 8) * 60);

  useEffect(() => {
    if (!playing) return;
    const timer = window.setInterval(() => {
      setElapsed((prev) => {
        if (prev >= duration) {
          setPlaying(false);
          return duration;
        }
        return prev + 1;
      });
    }, 1000);
    return () => window.clearInterval(timer);
  }, [playing, duration]);

  const ratio = duration ? Math.min(100, (elapsed / duration) * 100) : 0;
  const clock = (value: number) =>
    `${String(Math.floor(value / 60)).padStart(2, "0")}:${String(value % 60).padStart(2, "0")}`;

  return (
    <div className="overflow-hidden rounded-3xl border border-white/15 bg-ink shadow-[0_30px_70px_-36px_rgba(0,0,0,0.8)]">
      <div className="relative aspect-video">
        <Thumb
          src={thumbnailUrl}
          alt=""
          monogram={monogram}
          className="absolute inset-0 h-full w-full"
          imgClassName={playing ? "scale-105 brightness-75 transition duration-700" : "transition duration-700"}
        />
        <span className="pointer-events-none absolute inset-0 bg-gradient-to-t from-ink via-ink/20 to-ink/10" />
        <span className="absolute left-3 top-3 rounded-full bg-paper/95 px-2.5 py-1 text-[10px] font-bold tracking-wide text-ink uppercase">
          Free preview
        </span>
        <button
          type="button"
          onClick={() => setPlaying((on) => !on)}
          className="absolute inset-0 grid place-items-center"
          aria-label={playing ? "Pause preview" : "Play preview"}
        >
          <span
            className={`grid h-16 w-16 place-items-center rounded-full bg-paper text-ink shadow-lift transition ${
              playing ? "scale-90 opacity-80" : "scale-100"
            }`}
          >
            {playing ? <Pause className="h-6 w-6" aria-hidden /> : <Play className="ml-1 h-6 w-6" aria-hidden />}
          </span>
        </button>
        <div className="absolute inset-x-0 bottom-0 px-4 pb-3">
          <p className="line-clamp-2 font-display text-lg leading-tight text-paper">{title}</p>
          <div className="mt-2 flex items-center gap-2 text-[11px] text-pine-100">
            <span className="font-mono">{clock(elapsed)}</span>
            <span className="h-1 flex-1 overflow-hidden rounded-full bg-white/20">
              <span className="block h-full rounded-full bg-pine-300" style={{ width: `${ratio}%` }} />
            </span>
            <span className="font-mono">{clock(duration)}</span>
          </div>
        </div>
      </div>
      <div className="flex items-center justify-between gap-3 bg-ink px-4 py-3 text-paper">
        <p className="min-w-0 truncate text-xs text-pine-100/80">{subtitle || "Watch the opening lesson, no account needed."}</p>
        <Link
          href={href}
          className="inline-flex shrink-0 items-center gap-1.5 rounded-full bg-pine-500 px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-pine-400"
        >
          <PlayCircle className="h-3.5 w-3.5" aria-hidden />
          Full lesson
        </Link>
      </div>
    </div>
  );
}
