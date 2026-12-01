import { ChevronLeft, ChevronRight } from "lucide-react";

export function Pagination({
  page,
  totalPages,
  buildHref,
}: {
  page: number;
  totalPages: number;
  buildHref: (page: number) => string;
}) {
  if (totalPages <= 1) return null;
  const pages = Array.from({ length: totalPages }, (_, index) => index + 1);

  const linkClass =
    "inline-flex items-center gap-1 rounded-full border border-line bg-surface px-3 py-2 text-sm transition hover:border-ink";
  const disabledClass =
    "inline-flex cursor-not-allowed items-center gap-1 rounded-full border border-line bg-paper px-3 py-2 text-sm text-ink-muted/60";

  return (
    <nav className="mt-10 flex items-center justify-center gap-1.5" aria-label="Pagination">
      {page > 1 ? (
        <a href={buildHref(page - 1)} className={linkClass}>
          <ChevronLeft className="h-4 w-4" aria-hidden />
          Previous
        </a>
      ) : (
        <span className={disabledClass}>
          <ChevronLeft className="h-4 w-4" aria-hidden />
          Previous
        </span>
      )}

      {pages.map((number) => (
        <a
          key={number}
          href={buildHref(number)}
          aria-current={number === page ? "page" : undefined}
          className={`grid h-9 w-9 place-items-center rounded-full border text-sm font-medium transition ${
            number === page
              ? "border-ink bg-ink text-paper"
              : "border-line bg-surface text-ink-soft hover:border-pine-600 hover:text-pine-700"
          }`}
        >
          {number}
        </a>
      ))}

      {page < totalPages ? (
        <a href={buildHref(page + 1)} className={linkClass}>
          Next
          <ChevronRight className="h-4 w-4" aria-hidden />
        </a>
      ) : (
        <span className={disabledClass}>
          Next
          <ChevronRight className="h-4 w-4" aria-hidden />
        </span>
      )}
    </nav>
  );
}
