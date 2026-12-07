import { useMemo } from "react";
import { ArrowUpRight, Check } from "lucide-react";
import { barX, barY, defineChart } from "@tanstack/charts";
import { Chart } from "@tanstack/charts/react";
import { scaleBand } from "@tanstack/charts/scales/band";
import { scaleLinear } from "@tanstack/charts/scales/linear";
import { pie, polar, radialArc } from "@tanstack/charts/polar";
import { tooltip } from "@tanstack/charts/tooltip";
import { useQuery } from "@tanstack/react-query";
import { filterSampleRecords, monthLabels, numberFormat, summarizeSampleRecords } from "../dashboard-data";
import type { DashboardFilterValues } from "../dashboard-data";
import { emptySampleRecords, fetchSampleRecords, sampleRecordsQueryKey } from "../sample-record-query";
import { SkeletonBlock } from "./skeleton-block";

const analysisTypes = [
  { key: "snp", label: "SNP", color: "#74a333" },
  { key: "str", label: "STR", color: "#004c6c" },
  { key: "metabarcoding", label: "Metabarcoding", color: "#e57200" },
] as const;

type DashboardChartsProps = {
  filters: DashboardFilterValues;
};

export function DashboardCharts({ filters }: DashboardChartsProps) {
  const sampleQuery = useQuery({ queryKey: sampleRecordsQueryKey, queryFn: fetchSampleRecords });
  const records = filterSampleRecords(sampleQuery.data ?? emptySampleRecords, filters);
  const totals = summarizeSampleRecords(records);
  const year = filters.year;
  const analysisTotal = totals.analyses.snp + totals.analyses.str + totals.analyses.metabarcoding;
  const monthlyTotals = useMemo(() => monthLabels.map((_, month) => records.reduce((sum, record) => sum + (record.month === month + 1 ? record.quantity : 0), 0)), [records]);
  const monthlyRows = useMemo(() => monthLabels.map((month, index) => ({ month, samples: monthlyTotals[index] })), [monthlyTotals]);
  const monthlyChart = useMemo(() => defineChart({
    marks: [barY(monthlyRows, { x: "month", y: "samples", key: "month", fill: "#74a333" })],
    scales: {
      x: { scale: () => scaleBand<string>().padding(0.18) },
      y: { scale: scaleLinear, nice: true, grid: true, axis: { ticks: { format: (value) => numberFormat.format(Number(value)) } } },
    },
    tooltip,
  }), [monthlyRows]);
  const analysisRows = useMemo(() => analysisTotal === 0
    ? [{ type: "No data", count: 1 }]
    : analysisTypes.map((analysis) => ({ type: analysis.label, count: totals.analyses[analysis.key] })).filter((analysis) => analysis.count > 0),
  [analysisTotal, totals.analyses]);
  const analysisChart = useMemo(() => defineChart({
    marks: [polar({
      radiusRatio: 0.88,
       marks: [radialArc(pie(analysisRows, { value: "count", gapAngle: 0.04 }), {
         innerRadius: ({ radius }) => radius * 0.62,
         cornerRadius: 4,
         color: "type",
         key: "type",
         stroke: "#ffffff",
         strokeWidth: 2,
      })],
      scales: { angle: null, radius: null },
    })],
    scales: { x: null, y: null },
    color: {
      domain: [...analysisTypes.map((analysis) => analysis.label), "No data"],
      range: [...analysisTypes.map((analysis) => analysis.color), "#e5e5e5"],
    },
  }), [analysisRows]);

  if (sampleQuery.isPending) {
    return (
      <section className="mb-4 grid grid-cols-1 gap-3 lg:grid-cols-[1.42fr_1fr]" aria-label="Loading dashboard charts">
        {[0, 1].map((panel) => <article className="card card-border bg-base-100 shadow-sm" key={panel}><div className="card-body p-4 sm:p-5"><SkeletonBlock className="h-4 w-36" /><SkeletonBlock className="mt-4 h-3 w-24" /><div className="mt-5 flex h-40 items-end justify-around gap-3 border-b border-base-200 bg-[repeating-linear-gradient(to_bottom,transparent_0,transparent_39px,var(--color-base-200)_40px)]"><SkeletonBlock className="h-16 w-5" /><SkeletonBlock className="h-24 w-5" /><SkeletonBlock className="h-20 w-5" /><SkeletonBlock className="h-28 w-5" /><SkeletonBlock className="h-12 w-5" /></div></div></article>)}
      </section>
    );
  }

  if (sampleQuery.isError) {
    return <div role="alert" className="alert alert-error alert-soft">Charts unavailable. <button className="btn btn-error btn-xs" onClick={() => sampleQuery.refetch()}>Retry</button></div>;
  }

  return (
    <section className="mb-4 grid grid-cols-1 gap-3 lg:grid-cols-[1.42fr_1fr]" aria-label="Sample and analysis charts">
      <article className="card card-border bg-base-100 shadow-sm">
        <div className="card-body p-4 sm:p-5">
        <div className="flex items-start justify-between gap-3"><div><h2 className="card-title text-base">Sample intake</h2><p className="text-sm text-base-content/60">Available samples by collection month</p></div><span className="badge badge-outline badge-sm">{year === "all" ? "All years" : year}</span></div>
        <div className="mt-4 flex items-center gap-2 text-xs text-base-content/60"><span className="size-2 rounded-sm bg-primary" /> Samples</div>
        <Chart definition={monthlyChart} aspectRatio={4} ariaLabel={`Sample intake by month. ${numberFormat.format(totals.samples)} samples in current selection.`} className="w-full text-neutral" />
        </div>
      </article>

      <article className="card card-border bg-base-100 shadow-sm" id="analysis">
        <div className="card-body p-4 sm:p-5">
        <div className="flex items-start justify-between gap-3"><div><h2 className="card-title text-base">Analysis mix</h2><p className="text-sm text-base-content/60">Performed by analysis type</p></div><button className="btn btn-ghost btn-xs text-primary" onClick={() => document.getElementById("samples")?.scrollIntoView({ behavior: "smooth" })}>View samples <ArrowUpRight aria-hidden="true" size={12} /></button></div>
        <div className="flex flex-col items-center justify-center gap-4 py-5 xl:flex-row xl:gap-8">
          <div className="relative size-40 shrink-0 sm:size-44">
            <Chart definition={analysisChart} aspectRatio={1} ariaLabel={`Analysis mix by type. ${numberFormat.format(analysisTotal)} total analyses.`} className="w-full text-neutral" />
            <div className="pointer-events-none absolute inset-0 z-[1] m-auto flex size-24 flex-col items-center justify-center rounded-full bg-base-100 text-secondary sm:size-28"><strong className="text-2xl font-bold">{numberFormat.format(analysisTotal)}</strong><span className="text-xs text-base-content/60">total analyses</span></div>
          </div>
          <div className="flex w-full flex-col xl:flex-1">{analysisTypes.map((type) => {
            const count = totals.analyses[type.key];
            const percentage = analysisTotal ? Math.round(count / analysisTotal * 100) : 0;
            return <div className="grid grid-cols-[minmax(0,1fr)_auto_auto] items-center gap-3 border-b border-base-200 py-3 last:border-0" key={type.key}><span className="flex items-center gap-2 text-sm"><i className="size-3 shrink-0 rounded-sm" style={{ backgroundColor: type.color }} />{type.label}</span><strong className="text-sm tabular-nums">{numberFormat.format(count)}</strong><span className="badge badge-ghost badge-sm w-12 tabular-nums">{percentage}%</span></div>;
          })}</div>
        </div>
        <div className="flex items-center gap-2 border-t border-base-200 pt-2 text-xs text-base-content/60"><span className="badge badge-success badge-xs"><Check aria-hidden="true" size={10} /></span> Counts reflect the selected filters</div>
        </div>
      </article>
    </section>
  );
}

type SpeciesChartProps = {
  filters: DashboardFilterValues;
};

export function SpeciesChart({ filters }: SpeciesChartProps) {
  const sampleQuery = useQuery({ queryKey: sampleRecordsQueryKey, queryFn: fetchSampleRecords });
  const records = filterSampleRecords(sampleQuery.data ?? emptySampleRecords, filters);
  const species = summarizeSampleRecords(records).species;
  const speciesRows = useMemo(() => [...species].map((name) => ({
    species: name,
    samples: records.filter((record) => record.species === name).reduce((sum, record) => sum + record.quantity, 0),
  })).sort((a, b) => b.samples - a.samples), [records, species]);
  const speciesChart = useMemo(() => defineChart({
    marks: [barX(speciesRows, { x: "samples", y: "species", key: "species", fill: "#437ab2" })],
    scales: {
      x: { scale: scaleLinear, nice: true, grid: true, axis: { ticks: { format: (value) => numberFormat.format(Number(value)) } } },
      y: { scale: () => scaleBand<string>().padding(0.2) },
    },
    tooltip,
  }), [speciesRows]);

  if (sampleQuery.isPending) {
    return <article className="card card-border bg-base-100 shadow-sm min-h-56"><div className="card-body p-4 sm:p-5"><SkeletonBlock className="h-4 w-36" /><div className="mt-6 flex flex-col gap-5">{[0, 1, 2, 3].map((index) => <SkeletonBlock className="h-3 w-full" key={index} />)}</div></div></article>;
  }

  if (sampleQuery.isError) {
    return <article className="card card-border bg-base-100 shadow-sm min-h-56"><div className="card-body p-4 sm:p-5"><div role="alert" className="alert alert-error alert-soft">Species chart unavailable.</div></div></article>;
  }

  return (
    <article className="card card-border bg-base-100 shadow-sm min-h-56">
      <div className="card-body p-4 sm:p-5">
      <div className="flex items-start justify-between gap-3"><div><h2 className="card-title text-base">Samples by species</h2><p className="text-sm text-base-content/60">Inventory in current selection</p></div><span className="badge badge-ghost badge-sm">{species.size} species</span></div>
      {speciesRows.length > 0
        ? <Chart definition={speciesChart} aspectRatio={2.6} ariaLabel="Available samples by species" className="w-full text-neutral" />
        : <p className="text-center text-sm text-base-content/60">No samples match these filters.</p>}
      </div>
    </article>
  );
}
