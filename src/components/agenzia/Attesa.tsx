import { Skeleton } from "@/components/ui/skeleton";

/**
 * Plan v5 block 2 (05/12/2026): grey shapes of the page while the data arrives, instead of the "Carico i dati..."
 * line. The text stays for screen readers (and for the tests that look for it).
 */
export const Attesa = ({ righe = 3 }: { righe?: number }) => (
  <div
    role="status"
    aria-live="polite"
    className="flex flex-col gap-4 max-w-6xl mx-auto w-full px-4 py-2 md:px-0"
  >
    <span className="sr-only">Carico i dati...</span>
    <Skeleton className="bg-[#e3e9f1] h-7 w-48 rounded-lg" />
    <Skeleton className="bg-[#e3e9f1] h-36 w-full rounded-2xl" />
    <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
      {Array.from({ length: 4 }, (_, i) => (
        <Skeleton key={i} className="bg-[#e3e9f1] h-28 rounded-2xl" />
      ))}
    </div>
    {Array.from({ length: righe }, (_, i) => (
      <Skeleton key={i} className="bg-[#e3e9f1] h-12 w-full rounded-2xl" />
    ))}
  </div>
);
