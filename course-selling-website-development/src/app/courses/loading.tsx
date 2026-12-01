import { Skeleton } from "@/components/ui";

export default function CoursesLoading() {
  return (
    <div aria-busy="true" aria-live="polite">
      <section className="border-b border-line bg-surface/70">
        <div className="grid-paper-light mx-auto max-w-[86rem] px-4 py-12 sm:px-6 lg:px-8">
          <Skeleton className="h-3 w-24" />
          <Skeleton className="mt-5 h-10 w-2/3 max-w-xl" />
          <Skeleton className="mt-3 h-10 w-1/2 max-w-md" />
          <Skeleton className="mt-5 h-4 w-3/4 max-w-2xl" />
        </div>
      </section>

      <section className="mx-auto max-w-[86rem] px-4 py-10 sm:px-6 lg:px-8">
        <div className="grid gap-10 lg:grid-cols-[16.5rem_1fr]">
          <div className="hidden lg:block">
            <Skeleton className="h-6 w-24" />
            <Skeleton className="mt-4 h-10 w-full" />
            <div className="mt-6 space-y-2">
              {Array.from({ length: 7 }).map((_, index) => (
                <Skeleton key={index} className="h-8 w-full" />
              ))}
            </div>
          </div>
          <div>
            <Skeleton className="h-9 w-full" />
            <div className="mt-8 grid gap-5 sm:grid-cols-2 xl:grid-cols-3">
              {Array.from({ length: 6 }).map((_, index) => (
                <div key={index} className="overflow-hidden rounded-2xl border border-line bg-surface">
                  <Skeleton className="aspect-[16/10] w-full rounded-none" />
                  <div className="space-y-2 p-4">
                    <Skeleton className="h-5 w-4/5" />
                    <Skeleton className="h-3 w-full" />
                    <Skeleton className="h-3 w-2/3" />
                    <div className="flex items-center justify-between pt-3">
                      <Skeleton className="h-7 w-16" />
                      <Skeleton className="h-9 w-24 rounded-full" />
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
