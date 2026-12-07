import { Archive, Dna, Fish, MapPin } from "lucide-react";
import { useQuery } from "@tanstack/react-query";
import { filterSampleRecords, numberFormat, summarizeSampleRecords } from "../dashboard-data";
import type { DashboardFilterValues } from "../dashboard-data";
import { fetchSampleRecords, sampleRecordsQueryKey, emptySampleRecords } from "../sample-record-query";
import { SkeletonBlock } from "./skeleton-block";

type SummaryMetricsProps = {
  filters: DashboardFilterValues;
};

export function SummaryMetrics({ filters }: SummaryMetricsProps) {
  const sampleQuery = useQuery({ queryKey: sampleRecordsQueryKey, queryFn: fetchSampleRecords });
  const records = filterSampleRecords(sampleQuery.data ?? emptySampleRecords, filters);
  const totals = summarizeSampleRecords(records);
  const analysisTotal = totals.analyses.snp + totals.analyses.str + totals.analyses.metabarcoding;

  if (sampleQuery.isPending) {
    return (
      <section className="stats stats-vertical lg:stats-horizontal w-full mb-4 border border-base-300 bg-base-100 shadow-sm" aria-label="Loading summary metrics">
        {Array.from({ length: 4 }, (_, index) => <div className="stat" key={index}><SkeletonBlock className="h-3 w-24" /><SkeletonBlock className="mt-3 h-8 w-20" /><SkeletonBlock className="mt-2 h-3 w-32" /></div>)}
      </section>
    );
  }

  if (sampleQuery.isError) {
    return <div role="alert" className="alert alert-error alert-soft mb-4">Sample metrics unavailable. <button className="btn btn-error btn-xs" onClick={() => sampleQuery.refetch()}>Retry</button></div>;
  }

  return (
    <section className="stats stats-vertical lg:stats-horizontal w-full mb-4 border border-base-300 bg-base-100 shadow-sm" aria-label="Summary metrics">
      <div className="stat">
        <div className="stat-figure text-primary"><Archive aria-hidden="true" /></div>
        <div className="stat-title">Available samples</div>
        <div className="stat-value text-primary">{numberFormat.format(totals.samples)}</div>
        <div className="stat-desc">In inventory · across {records.length} batches</div>
      </div>
      <div className="stat">
        <div className="stat-figure text-accent"><Dna aria-hidden="true" /></div>
        <div className="stat-title">Analyses performed</div>
        <div className="stat-value text-accent">{numberFormat.format(analysisTotal)}</div>
        <div className="stat-desc">SNP, STR &amp; metabarcoding</div>
      </div>
      <div className="stat">
        <div className="stat-figure text-secondary"><Fish aria-hidden="true" /></div>
        <div className="stat-title">Species</div>
        <div className="stat-value text-secondary">{totals.species.size}</div>
        <div className="stat-desc">In current selection</div>
      </div>
      <div className="stat">
        <div className="stat-figure text-info"><MapPin aria-hidden="true" /></div>
        <div className="stat-title">Sampling locations</div>
        <div className="stat-value text-info">{totals.rivers.size}</div>
        <div className="stat-desc">Rivers with recorded batches</div>
      </div>
    </section>
  );
}
