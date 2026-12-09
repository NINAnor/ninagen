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
    <section className="card card-border bg-base-100 shadow-sm mb-4" aria-label="Filtrer oversikten">
      <div className="card-body grid grid-cols-2 gap-3 p-4 lg:grid-cols-[auto_repeat(5,minmax(0,1fr))_auto_auto]">
        <div className="col-span-full flex items-center gap-2 whitespace-nowrap font-semibold text-secondary lg:col-span-1"><ListFilter className="size-4 text-primary" aria-hidden="true" />Filtre</div>
        <form.Field name="year">{(field) => <fieldset className="fieldset min-w-0"><legend className="fieldset-legend">År</legend><select className="select select-sm w-full" disabled={dashboardQuery.isPending} value={field.state.value} onChange={(event) => field.handleChange(event.currentTarget.value)}><option value="all">Alle år</option>{options.hasUnknownYear && <option value={unknownFilterValue}>Ukjent år</option>}{options.years.map((value) => <option key={value} value={value}>{value}</option>)}</select><p className="fieldset-label">Innsamlings-/analyseår</p></fieldset>}</form.Field>
        <form.Field name="species">{(field) => <fieldset className="fieldset min-w-0"><legend className="fieldset-legend">Art</legend><select className="select select-sm w-full" disabled={dashboardQuery.isPending} value={field.state.value} onChange={(event) => field.handleChange(event.currentTarget.value)}><option value="all">Alle arter</option>{options.species.map((value) => <option key={value}>{value}</option>)}</select></fieldset>}</form.Field>
        <form.Field name="sampleType">{(field) => <fieldset className="fieldset min-w-0"><legend className="fieldset-legend">Prøvetype</legend><select className="select select-sm w-full" disabled={dashboardQuery.isPending} value={field.state.value} onChange={(event) => field.handleChange(event.currentTarget.value)}><option value="all">Alle prøvetyper</option>{options.hasUnknownSampleType && <option value={unknownFilterValue}>Ukjent prøvetype</option>}{options.sampleTypes.map((value) => <option key={value}>{value}</option>)}</select></fieldset>}</form.Field>
        <form.Field name="area">{(field) => <fieldset className="fieldset min-w-0"><legend className="fieldset-legend">Område</legend><select className="select select-sm w-full" disabled={dashboardQuery.isPending} value={field.state.value} onChange={(event) => field.handleChange(event.currentTarget.value)}><option value="all">Alle områder</option>{options.hasUnknownArea && <option value={unknownFilterValue}>Ukjent område</option>}{options.areas.map((value) => <option key={value}>{value}</option>)}</select></fieldset>}</form.Field>
        <form.Field name="location">{(field) => <fieldset className="fieldset min-w-0"><legend className="fieldset-legend">Lokalitet</legend><select className="select select-sm w-full" disabled={dashboardQuery.isPending} value={field.state.value} onChange={(event) => field.handleChange(event.currentTarget.value)}><option value="all">Alle lokaliteter</option>{options.hasUnknownLocation && <option value={unknownFilterValue}>Ukjent lokalitet</option>}{options.locations.map((value) => <option key={value}>{value}</option>)}</select></fieldset>}</form.Field>
        <form.Field name="includeHistorical">{(field) => <label className="col-span-2 flex cursor-pointer items-center gap-2 px-1 text-sm lg:col-span-1"><input className="checkbox checkbox-sm" type="checkbox" checked={field.state.value} onChange={(event) => field.handleChange(event.currentTarget.checked)} /><span>Ta med historiske prøver</span></label>}</form.Field>
        {hasFilters && <button className="btn btn-ghost btn-sm justify-self-start lg:justify-self-center" onClick={() => form.reset()}>Nullstill</button>}
        {dashboardQuery.isError && <div role="alert" className="alert alert-error alert-soft col-span-full"><span>Kunne ikke laste inn filtrene.</span><button className="btn btn-error btn-xs" onClick={() => dashboardQuery.refetch()}>Prøv igjen</button></div>}
      </div>
    </section>
  );
}
