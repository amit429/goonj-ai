import { Skeleton } from "@/components/ui/skeleton";
import { CardSk, ChartSk, ColumnSk, HeaderSk, RowsSk, SkeletonPage, StatSk } from "./parts";

export function HomeSkeleton() {
  return (
    <SkeletonPage label="Loading your dashboard">
      <div className="space-y-2.5 pb-5 pt-1">
        <Skeleton className="h-4 w-52" />
        <Skeleton className="h-10 w-full max-w-xl" />
        <div className="flex gap-2 pt-1"><Skeleton className="h-10 w-32 rounded-xl" /><Skeleton className="h-10 w-24 rounded-xl" /><Skeleton className="h-10 w-36 rounded-xl" /></div>
      </div>
      <div className="grid grid-cols-2 gap-4 xl:grid-cols-4">{Array.from({ length: 4 }, (_, i) => <StatSk key={i} />)}</div>
      <div className="mt-4 grid grid-cols-12 gap-4">
        <div className="surface col-span-12 p-5 2xl:col-span-5">
          <div className="flex justify-between"><Skeleton className="h-5 w-44" /><Skeleton className="h-8 w-32 rounded-xl" /></div>
          <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4">{Array.from({ length: 4 }, (_, i) => <div key={i} className="space-y-2"><Skeleton className="h-3 w-16" /><Skeleton className="h-6 w-20" /></div>)}</div>
          <ChartSk className="mt-5" bars={16} />
        </div>
        <div className="surface col-span-7 p-5 2xl:col-span-4">
          <Skeleton className="h-5 w-36" />
          <div className="mt-5 grid grid-cols-6 gap-1.5">{Array.from({ length: 42 }, (_, i) => <Skeleton key={i} className="h-7 rounded-md" />)}</div>
        </div>
        <CardSk className="col-span-5 2xl:col-span-3" lines={4} />
      </div>
      <div className="mt-4 grid gap-4 md:grid-cols-2 xl:grid-cols-3"><CardSk lines={4} /><CardSk lines={4} /><CardSk lines={4} className="md:col-span-2 xl:col-span-1" /></div>
    </SkeletonPage>
  );
}

export function AskSkeleton() {
  return (
    <SkeletonPage label="Loading Ask">
      <HeaderSk tabs={3} />
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-[260px_minmax(0,1fr)_260px]">
        <div className="surface hidden p-3 lg:block"><Skeleton className="h-10 w-full rounded-xl" /><div className="mt-3 space-y-3">{Array.from({ length: 5 }, (_, i) => <div key={i} className="space-y-2 px-1"><Skeleton className="h-4 w-4/5" /><Skeleton className="h-3 w-2/3" /></div>)}</div></div>
        <div className="surface flex flex-col items-center p-8"><Skeleton className="size-28 rounded-3xl" /><Skeleton className="mt-6 h-6 w-64 max-w-full" /><Skeleton className="mt-3 h-4 w-80 max-w-full" /><div className="mt-6 grid w-full gap-2.5">{Array.from({ length: 3 }, (_, i) => <Skeleton key={i} className="h-11 w-full rounded-xl" />)}</div></div>
        <CardSk className="hidden lg:block" lines={5} />
      </div>
    </SkeletonPage>
  );
}

export function ThreadSkeleton() {
  return (
    <SkeletonPage label="Loading the conversation">
      <div className="space-y-2.5 pb-4 pt-1"><Skeleton className="h-4 w-20" /><Skeleton className="h-7 w-96 max-w-full" /></div>
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-[minmax(0,1fr)_300px]">
        <div className="space-y-4">
          <div className="ml-auto w-3/5"><Skeleton className="h-16 rounded-2xl" /></div>
          <div className="surface space-y-3 p-5"><Skeleton className="h-4 w-full" /><Skeleton className="h-4 w-11/12" /><Skeleton className="h-4 w-3/4" /><Skeleton className="mt-2 h-32 w-full rounded-xl" /></div>
        </div>
        <div className="hidden space-y-4 lg:block"><CardSk lines={4} /><CardSk lines={3} /></div>
      </div>
    </SkeletonPage>
  );
}

export function IdeasSkeleton() {
  return (
    <SkeletonPage label="Loading your ideas">
      <HeaderSk />
      <div className="mb-4 flex gap-2"><Skeleton className="h-10 w-48 rounded-lg" /><Skeleton className="h-10 w-36 rounded-lg" /><Skeleton className="h-10 w-36 rounded-xl" /></div>
      <div className="mb-4 flex gap-1 rounded-2xl bg-white p-1 ring-1 ring-border sm:w-fit">{Array.from({ length: 5 }, (_, i) => <Skeleton key={i} className="h-9 w-24 rounded-xl" />)}</div>
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4"><ColumnSk cards={3} /><ColumnSk cards={2} /><ColumnSk cards={1} /><ColumnSk cards={1} /></div>
    </SkeletonPage>
  );
}

export function EditorSkeleton() {
  return (
    <SkeletonPage label="Loading the script">
      <div className="space-y-2.5 pb-4 pt-1"><Skeleton className="h-4 w-24" /><Skeleton className="h-8 w-96 max-w-full" /></div>
      <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_320px]">
        <div className="surface space-y-4 p-6">{Array.from({ length: 6 }, (_, i) => <div key={i} className="space-y-2"><Skeleton className="h-3.5 w-20" /><Skeleton className="h-4 w-full" /><Skeleton className="h-4 w-4/5" /></div>)}</div>
        <div className="hidden space-y-4 lg:block"><CardSk lines={4} /><CardSk lines={3} /></div>
      </div>
    </SkeletonPage>
  );
}

export function LinkLabSkeleton() {
  return (
    <SkeletonPage label="Loading Link Lab">
      <HeaderSk />
      <div className="surface p-5">
        <div className="flex gap-3"><Skeleton className="h-14 flex-1 rounded-2xl" /><Skeleton className="h-14 w-32 rounded-2xl" /></div>
        <Skeleton className="mt-5 h-4 w-32" />
        <div className="mt-3 flex flex-wrap gap-2">{Array.from({ length: 6 }, (_, i) => <Skeleton key={i} className="h-9 w-32 rounded-full" />)}</div>
      </div>
      <div className="mt-4 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">{Array.from({ length: 4 }, (_, i) => <CardSk key={i} lines={3} />)}</div>
    </SkeletonPage>
  );
}

export function ReportSkeleton() {
  return (
    <SkeletonPage label="Loading the report">
      <HeaderSk />
      <div className="surface p-5"><Skeleton className="h-14 w-full rounded-2xl" /></div>
      <div className="mt-4 grid gap-4 lg:grid-cols-[280px_minmax(0,1fr)]">
        <div className="surface p-3"><Skeleton className="aspect-[9/14] w-full rounded-xl" /><div className="mt-3 grid grid-cols-2 gap-2">{Array.from({ length: 4 }, (_, i) => <Skeleton key={i} className="h-14 rounded-xl" />)}</div></div>
        <div>
          <div className="flex gap-1 rounded-2xl bg-white p-1 ring-1 ring-border sm:w-fit">{Array.from({ length: 5 }, (_, i) => <Skeleton key={i} className="h-9 w-24 rounded-xl" />)}</div>
          <div className="mt-3 rounded-2xl bg-ink/90 p-6"><Skeleton className="h-4 w-24 bg-white/20" /><div className="mt-4 space-y-3"><Skeleton className="h-5 w-full bg-white/15" /><Skeleton className="h-5 w-11/12 bg-white/15" /><Skeleton className="h-5 w-2/3 bg-white/15" /></div></div>
          <div className="mt-4 grid gap-4 md:grid-cols-2"><CardSk lines={4} /><CardSk lines={4} /></div>
        </div>
      </div>
    </SkeletonPage>
  );
}

export function ResearchSkeleton() {
  return (
    <SkeletonPage label="Loading Web research">
      <HeaderSk tabs={3} />
      <div className="grid gap-4 lg:grid-cols-[272px_1fr]">
        <div className="surface space-y-3 p-2.5"><Skeleton className="h-10 w-full rounded-xl" />{Array.from({ length: 4 }, (_, i) => <div key={i} className="space-y-2 px-2.5 py-1"><Skeleton className="h-4 w-full" /><Skeleton className="h-3 w-2/3" /></div>)}</div>
        <div className="surface flex flex-col items-center p-8"><Skeleton className="h-28 w-56 rounded-2xl" /><Skeleton className="mt-6 h-6 w-80 max-w-full" /><Skeleton className="mt-3 h-4 w-96 max-w-full" /><div className="mt-6 grid w-full gap-2.5">{Array.from({ length: 4 }, (_, i) => <Skeleton key={i} className="h-11 w-full rounded-xl" />)}</div></div>
      </div>
    </SkeletonPage>
  );
}

export function BriefSkeleton() {
  return (
    <SkeletonPage label="Loading the brief">
      <HeaderSk tabs={3} />
      <div className="grid gap-4 lg:grid-cols-[272px_1fr]">
        <div className="surface space-y-3 p-2.5">{Array.from({ length: 4 }, (_, i) => <div key={i} className="space-y-2 px-2.5 py-1"><Skeleton className="h-4 w-full" /><Skeleton className="h-3 w-2/3" /></div>)}</div>
        <div className="space-y-4"><div className="surface space-y-3 p-6"><Skeleton className="h-6 w-2/3" /><Skeleton className="h-4 w-full" /><Skeleton className="h-4 w-11/12" /><Skeleton className="h-4 w-3/4" /></div><CardSk lines={5} /><CardSk lines={4} /></div>
      </div>
    </SkeletonPage>
  );
}

export function DealsSkeleton() {
  return (
    <SkeletonPage label="Loading your brand deals">
      <HeaderSk actions={3} />
      <div className="flex gap-6 border-b border-border pb-2.5">{Array.from({ length: 5 }, (_, i) => <Skeleton key={i} className="h-5 w-16" />)}</div>
      <div className="mt-4 grid grid-cols-2 gap-3 lg:grid-cols-4">{Array.from({ length: 4 }, (_, i) => <StatSk key={i} />)}</div>
      <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-5"><ColumnSk cards={2} /><ColumnSk cards={2} /><ColumnSk cards={2} /><ColumnSk cards={1} /><ColumnSk cards={2} /></div>
    </SkeletonPage>
  );
}

export function InvoiceSkeleton() {
  return (
    <SkeletonPage label="Loading the invoice" className="max-w-3xl">
      <div className="surface space-y-6 p-8"><div className="flex justify-between"><Skeleton className="h-9 w-40" /><Skeleton className="h-9 w-28" /></div><RowsSk rows={3} /><Skeleton className="ml-auto h-8 w-32" /></div>
    </SkeletonPage>
  );
}

export function DiagnosticsSkeleton() {
  return (
    <SkeletonPage label="Loading diagnostics">
      <HeaderSk />
      <div className="grid grid-cols-2 gap-3 md:grid-cols-3 2xl:grid-cols-6">{Array.from({ length: 5 }, (_, i) => <StatSk key={i} />)}</div>
      <div className="mt-5 flex gap-2">{Array.from({ length: 6 }, (_, i) => <Skeleton key={i} className="h-8 w-20 rounded-full" />)}</div>
      <div className="surface mt-4 p-4"><RowsSk rows={6} /></div>
    </SkeletonPage>
  );
}

/** For any page that has no skeleton of its own. */
export function GenericSkeleton() {
  return (
    <SkeletonPage>
      <HeaderSk />
      <div className="grid gap-4 md:grid-cols-2"><CardSk lines={4} /><CardSk lines={4} /></div>
    </SkeletonPage>
  );
}

export function CalendarSkeleton() {
  return (
    <SkeletonPage label="Loading your calendar" className="max-w-[1200px]">
      <div className="flex items-start gap-3 pt-1">
        <div className="flex-1 space-y-2.5"><Skeleton className="h-8 w-44" /><Skeleton className="h-4 w-40" /></div>
        <Skeleton className="size-12 rounded-2xl" />
      </div>
      <Skeleton className="mt-4 h-12 w-full rounded-2xl lg:max-w-sm" />
      <div className="mt-4 grid grid-cols-7 gap-1.5">{Array.from({ length: 7 }, (_, i) => <Skeleton key={i} className="h-[84px] rounded-2xl" />)}</div>
      <div className="mt-3.5 flex gap-2"><Skeleton className="h-8 w-20 rounded-full" /><Skeleton className="h-8 w-20 rounded-full" /><Skeleton className="h-8 w-24 rounded-full" /></div>
      <Skeleton className="mt-5 h-5 w-40" />
      <div className="mt-3 space-y-2.5">{Array.from({ length: 3 }, (_, i) => <div key={i} className="grid grid-cols-[52px_1fr] gap-3"><Skeleton className="mt-4 h-3 w-10" /><Skeleton className="h-[74px] rounded-2xl" /></div>)}</div>
    </SkeletonPage>
  );
}
