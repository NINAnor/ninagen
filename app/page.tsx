"use client";

import { useSelector } from "@tanstack/react-form";
import { DashboardCharts, SampleTypeChart, SpeciesChart } from "./components/dashboard-charts";
import { DashboardFilters } from "./components/dashboard-filters";
import { DashboardHeader } from "./components/dashboard-header";
import { DashboardIntro } from "./components/dashboard-intro";
import { InventoryTable } from "./components/inventory-table";
import { LocationBreakdown } from "./components/location-breakdown";
import { LocationMap } from "./components/location-map";
import { SummaryMetrics } from "./components/summary-metrics";
import { useDashboardForm } from "./dashboard-form";

export default function Home() {
  const form = useDashboardForm();
  const filters = useSelector(form.store, (state) => state.values);

  return (
    <div className="min-h-screen">
      <main id="overview">
        <DashboardHeader />
        <div className="mx-auto w-full max-w-screen-2xl px-4 py-6 sm:px-8 sm:py-9">
          <DashboardIntro />
          <DashboardFilters form={form} />
          <div className="mb-3 mt-8">
            <p className="text-xs font-bold uppercase tracking-widest text-primary">At a glance</p>
            <h2 className="mt-1 text-xl font-bold tracking-tight text-secondary">Your dashboard snapshot</h2>
          </div>
          <SummaryMetrics filters={filters} />
          <div className="mb-3 mt-8">
            <p className="text-xs font-bold uppercase tracking-widest text-primary">Patterns and activity</p>
            <h2 className="mt-1 text-xl font-bold tracking-tight text-secondary">Samples and analyses</h2>
            <p className="mt-1 text-sm text-base-content/65">Compare collection trends with the mix of recorded laboratory analyses.</p>
          </div>
          <DashboardCharts filters={filters} />
          <div className="mb-3 mt-8">
            <p className="text-xs font-bold uppercase tracking-widest text-primary">Spatial overview</p>
            <h2 className="mt-1 text-xl font-bold tracking-tight text-secondary">Where samples are recorded</h2>
          </div>
          <section className="mb-4 grid grid-cols-1 gap-3 lg:grid-cols-[1.6fr_1fr]" aria-label="Spatial overview">
            <LocationMap filters={filters} />
            <LocationBreakdown filters={filters} />
          </section>
          <div className="mb-3 mt-8">
            <p className="text-xs font-bold uppercase tracking-widest text-primary">Collection profile</p>
            <h2 className="mt-1 text-xl font-bold tracking-tight text-secondary">Explore the sample mix</h2>
            <p className="mt-1 text-sm text-base-content/65">See which species and sample types make up the current selection.</p>
          </div>
          <section className="mb-4 grid grid-cols-1 gap-3 lg:grid-cols-[1fr_1fr]">
            <SpeciesChart filters={filters} />
            <SampleTypeChart filters={filters} />
          </section>
          <InventoryTable form={form} filters={filters} />
          <footer className="flex justify-between gap-3 px-1 text-xs text-base-content/60"><span className="font-semibold uppercase tracking-widest">NINAGEN · Sample overview</span></footer>
        </div>
      </main>
    </div>
  );
}
