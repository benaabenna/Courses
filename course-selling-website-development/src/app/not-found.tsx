import { Compass, Search } from "lucide-react";
import Link from "next/link";

export default function NotFound() {
  return (
    <section className="noise relative overflow-hidden bg-ink px-4 py-28 text-paper">
      <div className="grid-paper pointer-events-none absolute inset-0 opacity-70" />
      <div className="relative mx-auto max-w-2xl text-center">
        <span className="mx-auto grid h-14 w-14 place-items-center rounded-2xl border border-white/15 bg-white/5">
          <Compass className="h-6 w-6 text-pine-300" aria-hidden />
        </span>
        <p className="mt-6 font-mono text-xs tracking-[0.3em] text-pine-300 uppercase">Error 404</p>
        <h1 className="mt-3 font-display text-[clamp(2.4rem,7vw,4rem)] leading-[1.02]">
          This page skipped class.
        </h1>
        <p className="mx-auto mt-4 max-w-md text-sm leading-relaxed text-pine-100/75">
          The link may be out of date, or the course moved to a new cohort. Try the catalogue — everything we teach
          is listed there.
        </p>
        <div className="mt-8 flex flex-wrap justify-center gap-3">
          <Link
            href="/courses"
            className="inline-flex items-center gap-2 rounded-full bg-pine-500 px-5 py-3 text-sm font-semibold text-white transition hover:bg-pine-400"
          >
            <Search className="h-4 w-4" aria-hidden />
            Browse the catalogue
          </Link>
          <Link
            href="/"
            className="inline-flex items-center rounded-full border border-white/20 px-5 py-3 text-sm font-semibold transition hover:border-pine-300 hover:text-pine-200"
          >
            Back to the front page
          </Link>
        </div>
      </div>
    </section>
  );
}
