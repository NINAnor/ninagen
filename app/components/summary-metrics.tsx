import { Boxes, Dna, MapPin, Microscope } from "lucide-react";
import { useQuery } from "@tanstack/react-query";
import { filterAnalysisCounts, filterAvailableSamples, numberFormat, sumUnattributedAnalyses, summarizeDashboardData } from "../dashboard-data";
import type { DashboardFilterValues } from "../dashboard-data";
import { dashboardDataQueryKey, emptyDashboardData, fetchDashboardData } from "../dashboard-data-query";
import { SkeletonBlock } from "./skeleton-block";

type SummaryMetricsProps = {
  filters: DashboardFilterValues;
};

export function SummaryMetrics({ filters }: SummaryMetricsProps) {
  const dashboardQuery = useQuery({ queryKey: dashboardDataQueryKey, queryFn: fetchDashboardData });
  const data = dashboardQuery.data ?? emptyDashboardData;
  const availableSamples = filterAvailableSamples(data.availableSamples, filters);
  const analyses = filterAnalysisCounts(data.analysisCounts, filters);
  const totals = summarizeDashboardData(availableSamples, analyses);
  const unattributedAnalyses = sumUnattributedAnalyses(data.analysisDateGaps);

  if (dashboardQuery.isPending) {
    return (
      <section className="stats stats-vertical lg:stats-horizontal w-full mb-4 border border-base-300 bg-base-100 shadow-sm" aria-label="Loading summary metrics">
        {Array.from({ length: 4 }, (_, index) => <div className="stat" key={index}><SkeletonBlock className="h-3 w-24" /><SkeletonBlock className="mt-3 h-8 w-20" /><SkeletonBlock className="mt-2 h-3 w-32" /></div>)}
      </section>
    );
  }

  if (dashboardQuery.isError) {
    return <div role="alert" className="alert alert-error alert-soft mb-4">Sample metrics unavailable. <button className="btn btn-error btn-xs" onClick={() => dashboardQuery.refetch()}>Retry</button></div>;
  }

  return (
    <section className="stats stats-vertical lg:stats-horizontal w-full mb-4 border border-base-300 bg-base-100 shadow-sm" aria-label="Summary metrics">
      <div className="stat">
        <div className="stat-figure"><span className="flex size-11 items-center justify-center rounded-2xl bg-primary/10 text-primary"><Boxes aria-hidden="true" size={21} strokeWidth={1.8} /></span></div>
        <div className="stat-title">Available samples</div>
        <div className="stat-value text-primary">{numberFormat.format(totals.samples)}</div>
        <div className="stat-desc">Across {numberFormat.format(availableSamples.length)} grouped records</div>
      </div>
      <div className="stat">
        <div className="stat-figure"><span className="flex size-11 items-center justify-center rounded-2xl bg-accent/10 text-accent"><Microscope aria-hidden="true" size={21} strokeWidth={1.8} /></span></div>
        <div className="stat-title">Dated analyses</div>
        <div className="stat-value text-accent">{numberFormat.format(totals.analyses)}</div>
        <div className="stat-desc">{numberFormat.format(unattributedAnalyses)} unattributed · all years</div>
      </div>
      <div className="stat">
        <div className="stat-figure"><span className="flex size-11 items-center justify-center rounded-2xl bg-secondary/10 text-secondary"><Dna aria-hidden="true" size={21} strokeWidth={1.8} /></span></div>
        <div className="stat-title">Species</div>
        <div className="stat-value text-secondary">{totals.species.size}</div>
        <div className="stat-desc">In selected sample rows</div>
      </div>
      <div className="stat">
        <div className="stat-figure"><span className="flex size-11 items-center justify-center rounded-2xl bg-info/10 text-info"><MapPin aria-hidden="true" size={21} strokeWidth={1.8} /></span></div>
        <div className="stat-title">Sampling locations</div>
        <div className="stat-value text-info">{totals.locations.size}</div>
        <div className="stat-desc">Distinct location codes</div>
      </div>
    </section>
  );
}
