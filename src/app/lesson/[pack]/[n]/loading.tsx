// Pendant que la leçon arrive : l'écran s'affiche tout de suite (même barre bordeaux, cercle qui tourne).
export default function LessonLoading() {
  return (
    <main className="flex h-dvh flex-col bg-[#f8f2f1]">
      <div className="border-b-4 border-accent bg-[linear-gradient(135deg,#4a0620,#7a082e_45%,#9c0b3b)] px-4 pb-3 pt-[max(0.8rem,env(safe-area-inset-top))]">
        <div className="mx-auto flex w-full max-w-5xl items-center gap-3">
          <span className="size-10 shrink-0 animate-pulse rounded-full bg-white/15" />
          <div className="flex-1 space-y-1.5">
            <span className="block h-2.5 w-28 animate-pulse rounded-full bg-accent/60" />
            <span className="block h-4 w-44 animate-pulse rounded-full bg-white/30" />
          </div>
        </div>
      </div>
      <div role="status" className="m-auto flex flex-col items-center gap-3 text-[#7a082e]">
        <span aria-hidden className="size-10 animate-spin rounded-full border-4 border-[#7a082e]/20 border-t-[#7a082e]" />
        <p className="text-sm font-bold">Opening the lesson...</p>
      </div>
    </main>
  );
}
