"use client";

import { useSelector } from "@tanstack/react-form";
import { DashboardCharts, SpeciesChart } from "./components/dashboard-charts";
import { DashboardFilters } from "./components/dashboard-filters";
import { DashboardHeader } from "./components/dashboard-header";
import { DashboardIntro } from "./components/dashboard-intro";
import { InventoryTable } from "./components/inventory-table";
import { LocationBreakdown } from "./components/location-breakdown";
import { SummaryMetrics } from "./components/summary-metrics";
import { useDashboardForm } from "./dashboard-form";

export default function Home() {
  const form = useDashboardForm();
  const filters = useSelector(form.store, (state) => state.values);

  return (
    <div className="min-h-screen">
      <main id="overview">
        <DashboardHeader />
        <div className="mx-auto w-full max-w-screen-2xl px-4 py-8 sm:px-8 sm:py-12">
          <DashboardIntro />
          <DashboardFilters form={form} />
          <SummaryMetrics filters={filters} />
          <DashboardCharts filters={filters} />
          <section className="mb-4 grid grid-cols-1 gap-3 lg:grid-cols-[1.15fr_1fr]">
            <LocationBreakdown filters={filters} />
            <SpeciesChart filters={filters} />
          </section>
          <InventoryTable form={form} filters={filters} />
          <footer className="flex justify-between gap-3 px-1 text-xs text-base-content/60"><span className="font-semibold uppercase tracking-widest">NINAGEN · Sample overview</span></footer>
        </div>
      </main>
    </div>
  );
}
