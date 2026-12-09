import { useMemo } from "react";
import type { ReactNode } from "react";
import { ArrowUpRight, Check, Info } from "lucide-react";
import { barX, barY, defineChart } from "@tanstack/charts";
import { Chart } from "@tanstack/charts/react/core";
import { motion } from "@tanstack/charts/motion";
import { scaleBand } from "@tanstack/charts/scales/band";
import { scaleLinear } from "@tanstack/charts/scales/linear";
import { pie, polar, radialArc } from "@tanstack/charts/polar";
import { tooltip } from "@tanstack/charts/tooltip";
import { useQuery } from "@tanstack/react-query";
import {
  filterAnalysisCounts,
  filterAvailableSamples,
  numberFormat,
  sumUnattributedAnalyses,
  unknownFilterValue,
} from "../dashboard-data";
import type { DashboardFilterValues } from "../dashboard-data";
import { dashboardDataQueryKey, emptyDashboardData, fetchDashboardData } from "../dashboard-data-query";
import { SkeletonBlock } from "./skeleton-block";

const analysisPalette = ["#74a333", "#004c6c", "#e57200", "#6987a3", "#425563", "#a36014"];
const sampleTypePalette = ["#74a333", "#004c6c", "#e57200", "#6987a3", "#425563", "#a36014", "#a5c66c", "#28788f", "#efa34c", "#91a7b5", "#897d6d", "#7c6a9c"];
const chartRenderer = motion({
  initial: "always",
  transition: { type: "tween", duration: 720, easing: "ease-out" },
});

function ChartNote({ children }: { children: ReactNode }) {
  return (
    <aside className="card card-border mt-4 border-primary/20 bg-primary/10 shadow-none" role="note">
      <div className="card-body flex-row items-start gap-3 p-3">
        <span className="mt-0.5 flex size-7 shrink-0 items-center justify-center rounded-full bg-primary/15 text-primary">
          <Info aria-hidden="true" size={15} />
        </span>
        <div>
          <p className="text-xs font-bold uppercase tracking-widest text-secondary/70">How to read this chart</p>
          <p className="mt-1 text-xs leading-relaxed text-base-content/75">{children}</p>
        </div>
      </div>
    </aside>
  );
}

type DashboardChartsProps = {
  filters: DashboardFilterValues;
};

export function DashboardCharts({ filters }: DashboardChartsProps) {
  const dashboardQuery = useQuery({ queryKey: dashboardDataQueryKey, queryFn: fetchDashboardData });
  const data = dashboardQuery.data ?? emptyDashboardData;
  const availableSamples = filterAvailableSamples(data.availableSamples, filters);
  const analysisCounts = filterAnalysisCounts(data.analysisCounts, filters);
  const yearRows = useMemo(() => {
    const totals = new Map<string, number>();
    for (const record of availableSamples) {
      const year = record.collectionYear === null || record.collectionYear === 0 ? "Unknown" : String(record.collectionYear);
      totals.set(year, (totals.get(year) ?? 0) + record.sampleCount);
    }
    return [...totals].map(([year, samples]) => ({ year, samples })).sort((a, b) => {
      if (a.year === "Unknown") return 1;
      if (b.year === "Unknown") return -1;
      return Number(a.year) - Number(b.year);
    });
  }, [availableSamples]);
  const annualChart = useMemo(() => {
    const chartRows = yearRows.length > 0 ? yearRows : [{ year: "No data", samples: 0 }];
    return defineChart({
      marks: [barY(chartRows, { x: "year", y: "samples", key: "year", fill: "#74a333" })],
      scales: {
        x: { scale: () => scaleBand<string>().padding(0.12) },
        y: { scale: scaleLinear, nice: true, grid: true, axis: { ticks: { format: (value) => numberFormat.format(Number(value)) } } },
      },
      tooltip,
    });
  }, [yearRows]);
  const analysisRows = useMemo(() => {
    const totals = new Map<string, number>();
    for (const record of analysisCounts) totals.set(record.analysisType, (totals.get(record.analysisType) ?? 0) + record.analysisCount);
    return [...totals]
      .map(([type, count]) => ({ type, count }))
      .sort((a, b) => b.count - a.count || a.type.localeCompare(b.type))
      .map((analysis, index) => ({ ...analysis, color: analysisPalette[index % analysisPalette.length] }));
  }, [analysisCounts]);
  const analysisTotal = analysisRows.reduce((total, analysis) => total + analysis.count, 0);
  const analysisChart = useMemo(() => {
    const chartRows = analysisRows.length > 0 ? analysisRows : [{ type: "No data", count: 1, color: "#e5e5e5" }];
    return defineChart({
      marks: [polar({
        radiusRatio: 0.88,
        marks: [radialArc(pie(chartRows, { value: "count", gapAngle: 0.04 }), {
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
        domain: chartRows.map((analysis) => analysis.type),
        range: chartRows.map((analysis) => analysis.color),
      },
    });
  }, [analysisRows]);
  const gapTotal = sumUnattributedAnalyses(data.analysisDateGaps);
  const gapsByReason = useMemo(() => {
    const totals = new Map<string, number>();
    for (const gap of data.analysisDateGaps) totals.set(gap.gapReason, (totals.get(gap.gapReason) ?? 0) + gap.unattributedCount);
    return [...totals].sort((a, b) => b[1] - a[1]);
  }, [data.analysisDateGaps]);
  const yearLabel = filters.year === "all" ? "All years" : filters.year === unknownFilterValue ? "Unknown year" : filters.year;

  if (dashboardQuery.isPending) {
    return (
      <section className="mb-4 grid grid-cols-1 gap-3 lg:grid-cols-[1.42fr_1fr]" aria-label="Loading dashboard charts">
        {[0, 1].map((panel) => <article className="card card-border bg-base-100 shadow-sm" key={panel}><div className="card-body p-4 sm:p-5"><SkeletonBlock className="h-4 w-36" /><SkeletonBlock className="mt-4 h-3 w-24" /><div className="mt-5 flex h-40 items-end justify-around gap-3 border-b border-base-200 bg-[repeating-linear-gradient(to_bottom,transparent_0,transparent_39px,var(--color-base-200)_40px)]"><SkeletonBlock className="h-16 w-5" /><SkeletonBlock className="h-24 w-5" /><SkeletonBlock className="h-20 w-5" /><SkeletonBlock className="h-28 w-5" /><SkeletonBlock className="h-12 w-5" /></div></div></article>)}
      </section>
    );
  }

  if (dashboardQuery.isError) {
    return <div role="alert" className="alert alert-error alert-soft">Charts unavailable. <button className="btn btn-error btn-xs" onClick={() => dashboardQuery.refetch()}>Retry</button></div>;
  }

  return (
    <section className="mb-4 grid grid-cols-1 gap-3 lg:grid-cols-[1.42fr_1fr]" aria-label="Sample and analysis charts">
      <article className="card card-border dashboard-panel bg-base-100 shadow-sm">
        <div className="card-body p-4 sm:p-5">
          <div className="flex items-start justify-between gap-3"><div><h2 className="card-title text-base">Sample availability</h2><p className="text-sm text-base-content/60">Available samples by collection year</p></div><span className="badge badge-outline badge-sm">{yearLabel}</span></div>
          <div className="mt-4 flex items-center gap-2 text-xs text-base-content/60"><span className="size-2 rounded-sm bg-primary" /> Samples</div>
          {yearRows.length > 0
            ? <Chart definition={annualChart} renderer={chartRenderer} aspectRatio={4} ariaLabel={`Available samples by collection year. ${numberFormat.format(availableSamples.reduce((sum, record) => sum + record.sampleCount, 0))} samples in current selection.`} className="w-full text-neutral" />
            : <p className="py-10 text-center text-sm text-base-content/60">No samples match these filters.</p>}
          {yearRows.length > 0 && <ChartNote>Each bar totals samples by collection year. Records without a year remain grouped as “Unknown”.</ChartNote>}
        </div>
      </article>

      <article className="card card-border dashboard-panel scroll-mt-24 bg-base-100 shadow-sm" id="analysis">
        <div className="card-body p-4 sm:p-5">
          <div className="flex items-start justify-between gap-3"><div><h2 className="card-title text-base">Analysis mix</h2><p className="text-sm text-base-content/60">Recorded analyses by type</p></div><button className="btn btn-ghost btn-xs text-primary" onClick={() => document.getElementById("samples")?.scrollIntoView({ behavior: "smooth" })}>View samples <ArrowUpRight aria-hidden="true" size={12} /></button></div>
          <div className="flex flex-col items-center justify-center gap-4 py-5 xl:flex-row xl:gap-8">
            <div className="relative size-40 shrink-0 sm:size-44">
              <Chart definition={analysisChart} renderer={chartRenderer} aspectRatio={1} ariaLabel={`Analysis mix by type. ${numberFormat.format(analysisTotal)} dated analyses in current selection.`} className="w-full text-neutral" />
              <div className="pointer-events-none absolute inset-0 z-[1] m-auto flex size-24 flex-col items-center justify-center rounded-full bg-base-100 text-secondary sm:size-28"><strong className="text-2xl font-bold">{numberFormat.format(analysisTotal)}</strong><span className="text-center text-xs text-base-content/60">dated analyses</span></div>
            </div>
            <div className="flex w-full flex-col xl:flex-1">{analysisRows.length > 0 ? analysisRows.map((analysis) => {
              const percentage = analysisTotal ? Math.round(analysis.count / analysisTotal * 100) : 0;
              return <div className="grid grid-cols-[minmax(0,1fr)_auto_auto] items-center gap-3 border-b border-base-200 py-3 last:border-0" key={analysis.type}><span className="flex items-center gap-2 text-sm"><i className="size-3 shrink-0 rounded-sm" style={{ backgroundColor: analysis.color }} />{analysis.type}</span><strong className="text-sm tabular-nums">{numberFormat.format(analysis.count)}</strong><span className="badge badge-ghost badge-sm w-12 tabular-nums">{percentage}%</span></div>;
            }) : <p className="text-center text-sm text-base-content/60">No dated analyses match these filters.</p>}</div>
          </div>
          <ChartNote>This mix includes analyses with a recorded execution year that match the selected filters. Analyses without a usable date are excluded.</ChartNote>
          <div className="border-t border-base-200 pt-2 text-xs text-base-content/60"><div className="flex items-center gap-2"><span className="badge badge-success badge-xs"><Check aria-hidden="true" size={10} /></span> Counts reflect the selected filters</div>{gapTotal > 0 && <p className="mt-2">Source gap report, all years: {numberFormat.format(gapTotal)} unattributed analyses ({gapsByReason.map(([reason, count]) => `${numberFormat.format(count)} ${reason.replaceAll("_", " ")}`).join(" · ")}).</p>}</div>
        </div>
      </article>
    </section>
  );
}

type SpeciesChartProps = {
  filters: DashboardFilterValues;
};

export function SpeciesChart({ filters }: SpeciesChartProps) {
  const dashboardQuery = useQuery({ queryKey: dashboardDataQueryKey, queryFn: fetchDashboardData });
  const records = filterAvailableSamples((dashboardQuery.data ?? emptyDashboardData).availableSamples, filters);
  const speciesCount = new Set(records.map((record) => record.species)).size;
  const speciesRows = useMemo(() => {
    const totals = new Map<string, number>();
    for (const record of records) totals.set(record.species, (totals.get(record.species) ?? 0) + record.sampleCount);
    const sorted = [...totals].map(([species, samples]) => ({ species, samples })).sort((a, b) => b.samples - a.samples);
    const top = sorted.slice(0, 10);
    const remaining = sorted.slice(10).reduce((total, record) => total + record.samples, 0);
    return remaining > 0 ? [...top, { species: "Other species", samples: remaining }] : top;
  }, [records]);
  const speciesChart = useMemo(() => defineChart({
    marks: [barX(speciesRows, { x: "samples", y: "species", key: "species", fill: "#6987a3" })],
    scales: {
      x: { scale: scaleLinear, nice: true, grid: true, axis: { ticks: { format: (value) => numberFormat.format(Number(value)) } } },
      y: { scale: () => scaleBand<string>().padding(0.2) },
    },
    tooltip,
  }), [speciesRows]);

  if (dashboardQuery.isPending) {
    return <article className="card card-border dashboard-panel bg-base-100 shadow-sm min-h-56"><div className="card-body p-4 sm:p-5"><SkeletonBlock className="h-4 w-36" /><div className="mt-6 flex flex-col gap-5">{[0, 1, 2, 3].map((index) => <SkeletonBlock className="h-3 w-full" key={index} />)}</div></div></article>;
  }

  if (dashboardQuery.isError) {
    return <article className="card card-border dashboard-panel bg-base-100 shadow-sm min-h-56"><div className="card-body p-4 sm:p-5"><div role="alert" className="alert alert-error alert-soft">Species chart unavailable.</div></div></article>;
  }

  return (
    <article className="card card-border dashboard-panel bg-base-100 shadow-sm min-h-56">
      <div className="card-body p-4 sm:p-5">
        <div className="flex items-start justify-between gap-3"><div><h2 className="card-title text-base">Samples by species</h2><p className="text-sm text-base-content/60">Top species in current selection</p></div><span className="badge badge-ghost badge-sm">{speciesCount} species</span></div>
        {speciesRows.length > 0
          ? <Chart definition={speciesChart} renderer={chartRenderer} aspectRatio={2.6} ariaLabel={`Top species by available sample count, across ${speciesCount} species`} className="w-full text-neutral" />
          : <p className="text-center text-sm text-base-content/60">No samples match these filters.</p>}
        {speciesRows.length > 0 && <ChartNote>The ten most represented species are shown individually; remaining species are combined.</ChartNote>}
      </div>
    </article>
  );
}

type SampleTypeChartProps = {
  filters: DashboardFilterValues;
};

export function SampleTypeChart({ filters }: SampleTypeChartProps) {
  const dashboardQuery = useQuery({ queryKey: dashboardDataQueryKey, queryFn: fetchDashboardData });
  const records = filterAvailableSamples((dashboardQuery.data ?? emptyDashboardData).availableSamples, filters);
  const sampleTypeRows = useMemo(() => {
    const totals = new Map<string, number>();
    let unrecordedTotal = 0;
    for (const record of records) {
      const sampleType = record.sampleType?.trim();
      if (!sampleType) {
        unrecordedTotal += record.sampleCount;
        continue;
      }
      totals.set(sampleType, (totals.get(sampleType) ?? 0) + record.sampleCount);
    }
    const sorted = [...totals]
      .map(([type, samples]) => ({ type, samples }))
      .sort((a, b) => b.samples - a.samples || a.type.localeCompare(b.type));
    const topTypes = sorted.slice(0, 10);
    const otherTotal = sorted.slice(10).reduce((total, row) => total + row.samples, 0);
    const visibleTypes = [
      ...topTypes,
      ...(otherTotal > 0 ? [{ type: "Other sample types", samples: otherTotal }] : []),
      ...(unrecordedTotal > 0 ? [{ type: "No sample type recorded", samples: unrecordedTotal }] : []),
    ];
    return visibleTypes.map((row, index) => ({ ...row, color: sampleTypePalette[index % sampleTypePalette.length] }));
  }, [records]);
  const sampleTypeCount = new Set(records.flatMap((record) => {
    const type = record.sampleType?.trim();
    return type ? [type] : [];
  })).size + (records.some((record) => !record.sampleType?.trim()) ? 1 : 0);
  const totalSamples = sampleTypeRows.reduce((total, row) => total + row.samples, 0);
  const sampleTypeChart = useMemo(() => {
    const chartRows = sampleTypeRows.length > 0 ? sampleTypeRows : [{ type: "No samples", samples: 1, color: "#e5e5e5" }];
    return defineChart({
      marks: [polar({
        radiusRatio: 0.88,
        marks: [radialArc(pie(chartRows, { value: "samples", gapAngle: 0.04 }), {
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
        domain: chartRows.map((row) => row.type),
        range: chartRows.map((row) => row.color),
      },
    });
  }, [sampleTypeRows]);

  if (dashboardQuery.isPending) {
    return <article className="card card-border dashboard-panel bg-base-100 shadow-sm min-h-56"><div className="card-body p-4 sm:p-5"><SkeletonBlock className="h-4 w-36" /><div className="mt-5 flex items-center gap-5"><SkeletonBlock className="size-40 shrink-0 rounded-full" /><div className="flex flex-1 flex-col gap-4">{[0, 1, 2, 3].map((row) => <SkeletonBlock className="h-4 w-full" key={row} />)}</div></div></div></article>;
  }

  if (dashboardQuery.isError) {
    return <article className="card card-border dashboard-panel bg-base-100 shadow-sm min-h-56"><div className="card-body p-4 sm:p-5"><div role="alert" className="alert alert-error alert-soft">Sample-type chart unavailable.</div></div></article>;
  }

  return (
    <article className="card card-border dashboard-panel bg-base-100 shadow-sm min-h-56">
      <div className="card-body p-4 sm:p-5">
        <div className="flex items-start justify-between gap-3"><div><h2 className="card-title text-base">Samples by sample type</h2><p className="text-sm text-base-content/60">Available samples in current selection</p></div><span className="badge badge-ghost badge-sm">{sampleTypeCount} types</span></div>
        {sampleTypeRows.length > 0
          ? <div className="flex flex-col items-center justify-center gap-4 py-4 xl:flex-row xl:gap-6">
            <div className="relative size-40 shrink-0 sm:size-44">
              <Chart definition={sampleTypeChart} renderer={chartRenderer} aspectRatio={1} ariaLabel={`Available samples by sample type. ${numberFormat.format(totalSamples)} samples in current selection.`} className="w-full text-neutral" />
              <div className="pointer-events-none absolute inset-0 z-[1] m-auto flex size-24 flex-col items-center justify-center rounded-full bg-base-100 text-secondary sm:size-28"><strong className="text-xl font-bold tabular-nums">{numberFormat.format(totalSamples)}</strong><span className="text-center text-xs text-base-content/60">samples</span></div>
            </div>
            <div className="flex w-full flex-col xl:flex-1">{sampleTypeRows.map((row) => {
              const percentage = totalSamples ? Math.round(row.samples / totalSamples * 100) : 0;
              return <div className="grid grid-cols-[minmax(0,1fr)_auto_auto] items-center gap-3 border-b border-base-200 py-3 last:border-0" key={row.type}><span className="flex items-center gap-2 text-sm"><i className="size-3 shrink-0 rounded-sm" style={{ backgroundColor: row.color }} />{row.type}</span><strong className="text-sm tabular-nums">{numberFormat.format(row.samples)}</strong><span className="badge badge-ghost badge-sm w-12 tabular-nums">{percentage}%</span></div>;
            })}</div>
          </div>
          : <p className="py-10 text-center text-sm text-base-content/60">No samples match these filters.</p>}
        {sampleTypeRows.length > 0 && <ChartNote>Slices represent sample counts. Samples without a recorded type stay visible as a separate category.</ChartNote>}
      </div>
    </article>
  );
}
