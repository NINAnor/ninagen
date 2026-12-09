import { ListFilter } from "lucide-react";
import { useSelector } from "@tanstack/react-form";
import { useQuery } from "@tanstack/react-query";
import type { DashboardFormApi } from "../dashboard-form";
import { getDashboardFilterOptions, unknownFilterValue } from "../dashboard-data";
import { dashboardDataQueryKey, emptyDashboardData, fetchDashboardData } from "../dashboard-data-query";

type DashboardFiltersProps = {
  form: DashboardFormApi;
};

export function DashboardFilters({ form }: DashboardFiltersProps) {
  const values = useSelector(form.store, (state) => state.values);
  const dashboardQuery = useQuery({ queryKey: dashboardDataQueryKey, queryFn: fetchDashboardData });
  const allSamples = (dashboardQuery.data ?? emptyDashboardData).availableSamples;
  const visibleSamples = values.includeHistorical ? allSamples : allSamples.filter((record) => !record.isHistorical);
  const options = getDashboardFilterOptions(visibleSamples);
  const hasFilters = values.year !== "all" || values.species !== "all" || values.sampleType !== "all" || values.area !== "all" || values.location !== "all" || values.query.length > 0 || values.includeHistorical;

  return (
    <section className="card card-border bg-base-100 shadow-sm mb-4" aria-label="Filter dashboard">
      <div className="card-body grid grid-cols-2 gap-3 p-4 lg:grid-cols-[auto_repeat(5,minmax(0,1fr))_auto_auto]">
        <div className="col-span-full flex items-center gap-2 whitespace-nowrap font-semibold text-secondary lg:col-span-1"><ListFilter className="size-4 text-primary" aria-hidden="true" />Filters</div>
        <form.Field name="year">{(field) => <fieldset className="fieldset min-w-0"><legend className="fieldset-legend">Year</legend><select className="select select-sm w-full" disabled={dashboardQuery.isPending} value={field.state.value} onChange={(event) => field.handleChange(event.currentTarget.value)}><option value="all">All years</option>{options.hasUnknownYear && <option value={unknownFilterValue}>Unknown year</option>}{options.years.map((value) => <option key={value} value={value}>{value}</option>)}</select><p className="fieldset-label">Collection / execution year</p></fieldset>}</form.Field>
        <form.Field name="species">{(field) => <fieldset className="fieldset min-w-0"><legend className="fieldset-legend">Species</legend><select className="select select-sm w-full" disabled={dashboardQuery.isPending} value={field.state.value} onChange={(event) => field.handleChange(event.currentTarget.value)}><option value="all">All species</option>{options.species.map((value) => <option key={value}>{value}</option>)}</select></fieldset>}</form.Field>
        <form.Field name="sampleType">{(field) => <fieldset className="fieldset min-w-0"><legend className="fieldset-legend">Sample type</legend><select className="select select-sm w-full" disabled={dashboardQuery.isPending} value={field.state.value} onChange={(event) => field.handleChange(event.currentTarget.value)}><option value="all">All types</option>{options.hasUnknownSampleType && <option value={unknownFilterValue}>Unknown sample type</option>}{options.sampleTypes.map((value) => <option key={value}>{value}</option>)}</select></fieldset>}</form.Field>
        <form.Field name="area">{(field) => <fieldset className="fieldset min-w-0"><legend className="fieldset-legend">Area</legend><select className="select select-sm w-full" disabled={dashboardQuery.isPending} value={field.state.value} onChange={(event) => field.handleChange(event.currentTarget.value)}><option value="all">All areas</option>{options.hasUnknownArea && <option value={unknownFilterValue}>Unknown area</option>}{options.areas.map((value) => <option key={value}>{value}</option>)}</select></fieldset>}</form.Field>
        <form.Field name="location">{(field) => <fieldset className="fieldset min-w-0"><legend className="fieldset-legend">Location</legend><select className="select select-sm w-full" disabled={dashboardQuery.isPending} value={field.state.value} onChange={(event) => field.handleChange(event.currentTarget.value)}><option value="all">All locations</option>{options.hasUnknownLocation && <option value={unknownFilterValue}>Unknown location</option>}{options.locations.map((value) => <option key={value}>{value}</option>)}</select></fieldset>}</form.Field>
        <form.Field name="includeHistorical">{(field) => <label className="col-span-2 flex cursor-pointer items-center gap-2 px-1 text-sm lg:col-span-1"><input className="checkbox checkbox-sm" type="checkbox" checked={field.state.value} onChange={(event) => field.handleChange(event.currentTarget.checked)} /><span>Include historical samples</span></label>}</form.Field>
        {hasFilters && <button className="btn btn-ghost btn-sm justify-self-start lg:justify-self-center" onClick={() => form.reset()}>Reset</button>}
        {dashboardQuery.isError && <div role="alert" className="alert alert-error alert-soft col-span-full"><span>Could not load dashboard filters.</span><button className="btn btn-error btn-xs" onClick={() => dashboardQuery.refetch()}>Retry</button></div>}
      </div>
    </section>
  );
}
