import { ListFilter } from "lucide-react";
import { useSelector } from "@tanstack/react-form";
import { useQuery } from "@tanstack/react-query";
import type { DashboardFormApi } from "../dashboard-form";
import { emptySampleRecords, fetchSampleRecords, sampleRecordsQueryKey } from "../sample-record-query";

type DashboardFiltersProps = {
  form: DashboardFormApi;
};

export function DashboardFilters({ form }: DashboardFiltersProps) {
  const values = useSelector(form.store, (state) => state.values);
  const sampleQuery = useQuery({ queryKey: sampleRecordsQueryKey, queryFn: fetchSampleRecords });
  const records = sampleQuery.data ?? emptySampleRecords;
  const years = [...new Set(records.map((record) => record.year))].sort((a, b) => b - a);
  const species = [...new Set(records.map((record) => record.species))].sort();
  const sampleTypes = [...new Set(records.map((record) => record.sampleType))].sort();
  const rivers = [...new Set(records.map((record) => record.river))].sort();
  const hasFilters = values.year !== "all" || values.species !== "all" || values.sampleType !== "all" || values.river !== "all" || values.query.length > 0;

  return (
    <section className="card card-border bg-base-100 shadow-sm mb-4" aria-label="Filter dashboard">
      <div className="card-body grid grid-cols-2 gap-3 p-4 lg:grid-cols-[auto_repeat(4,minmax(0,1fr))_auto]">
        <div className="col-span-full flex items-center gap-2 whitespace-nowrap font-semibold text-secondary lg:col-span-1"><ListFilter className="size-4 text-primary" aria-hidden="true" />Filters</div>
        <form.Field name="year">{(field) => <fieldset className="fieldset min-w-0"><legend className="fieldset-legend">Year</legend><select className="select select-sm w-full" disabled={sampleQuery.isPending} value={field.state.value} onChange={(event) => field.handleChange(event.currentTarget.value)}><option value="all">All years</option>{years.map((value) => <option key={value} value={value}>{value}</option>)}</select></fieldset>}</form.Field>
        <form.Field name="species">{(field) => <fieldset className="fieldset min-w-0"><legend className="fieldset-legend">Species</legend><select className="select select-sm w-full" disabled={sampleQuery.isPending} value={field.state.value} onChange={(event) => field.handleChange(event.currentTarget.value)}><option value="all">All species</option>{species.map((value) => <option key={value}>{value}</option>)}</select></fieldset>}</form.Field>
        <form.Field name="sampleType">{(field) => <fieldset className="fieldset min-w-0"><legend className="fieldset-legend">Sample type</legend><select className="select select-sm w-full" disabled={sampleQuery.isPending} value={field.state.value} onChange={(event) => field.handleChange(event.currentTarget.value)}><option value="all">All types</option>{sampleTypes.map((value) => <option key={value}>{value}</option>)}</select></fieldset>}</form.Field>
        <form.Field name="river">{(field) => <fieldset className="fieldset min-w-0"><legend className="fieldset-legend">River / location</legend><select className="select select-sm w-full" disabled={sampleQuery.isPending} value={field.state.value} onChange={(event) => field.handleChange(event.currentTarget.value)}><option value="all">All locations</option>{rivers.map((value) => <option key={value}>{value}</option>)}</select></fieldset>}</form.Field>
        {hasFilters && <button className="btn btn-ghost btn-sm justify-self-start lg:justify-self-center" onClick={() => form.reset()}>Reset</button>}
        {sampleQuery.isError && <div role="alert" className="alert alert-error alert-soft col-span-full"><span>Could not load filter options.</span><button className="btn btn-error btn-xs" onClick={() => sampleQuery.refetch()}>Retry</button></div>}
      </div>
    </section>
  );
}
