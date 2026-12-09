import { Dna, MapPin, Microscope } from "lucide-react";

export function DashboardIntro() {
  return (
    <section className="relative isolate mb-6 overflow-hidden rounded-box bg-secondary text-secondary-content shadow-sm">
      <div aria-hidden="true" className="pointer-events-none absolute -right-14 -top-24 size-72 rounded-full border-8 border-primary/15 sm:-right-8 sm:size-96" />
      <div aria-hidden="true" className="pointer-events-none absolute -bottom-28 right-36 size-48 rounded-full border border-secondary-content/10 sm:right-64 sm:size-64" />
      <div className="relative flex min-h-56 items-center justify-between gap-6 px-6 py-8 sm:px-9 sm:py-10 lg:px-12">
        <div className="max-w-3xl">
          <p className="mb-3 text-xs font-bold uppercase tracking-widest text-primary-content/90">NINAGEN <span className="mx-1 text-secondary-content/50">/</span> Genetic laboratory</p>
          <h1 className="text-3xl font-bold tracking-tight sm:text-4xl">Sample overview</h1>
          <p className="mt-3 max-w-2xl text-sm leading-relaxed text-secondary-content/80 sm:text-base">Explore sample availability, analysis activity and recorded locations. Use the filters below to focus on the records that matter.</p>
          <div className="mt-6 flex flex-wrap gap-2 text-xs font-semibold">
            <span className="inline-flex items-center gap-2 rounded-full border border-secondary-content/15 bg-secondary-content/5 px-3 py-1.5"><Dna aria-hidden="true" size={14} className="text-primary" /> Samples</span>
            <span className="inline-flex items-center gap-2 rounded-full border border-secondary-content/15 bg-secondary-content/5 px-3 py-1.5"><Microscope aria-hidden="true" size={14} className="text-primary" /> Analyses</span>
            <span className="inline-flex items-center gap-2 rounded-full border border-secondary-content/15 bg-secondary-content/5 px-3 py-1.5"><MapPin aria-hidden="true" size={14} className="text-primary" /> Locations</span>
          </div>
        </div>
        <div aria-hidden="true" className="hidden size-32 shrink-0 items-center justify-center rounded-full border border-secondary-content/15 bg-secondary-content/5 text-primary lg:flex">
          <Dna size={64} strokeWidth={1.2} />
        </div>
      </div>
    </section>
  );
}
