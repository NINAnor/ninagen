import { useMemo } from "react";
import { MapPin } from "lucide-react";
import { useQuery } from "@tanstack/react-query";
import { filterAvailableSamples, normalizeRegionName, numberFormat } from "../dashboard-data";
import type { DashboardFilterValues } from "../dashboard-data";
import { dashboardDataQueryKey, emptyDashboardData, fetchDashboardData } from "../dashboard-data-query";
import { SkeletonBlock } from "./skeleton-block";

type LocationBreakdownProps = {
  filters: DashboardFilterValues;
};

type RegionTotal = {
  name: string;
  sampleCount: number;
  locations: Set<string>;
};

const regionLabels: Record<string, string> = {
  agder: "Agder",
  akershus: "Akershus",
  buskerud: "Buskerud",
  finnmark: "Finnmark",
  innlandet: "Innlandet",
  "møre og romsdal": "Møre og Romsdal",
  nordland: "Nordland",
  oslo: "Oslo",
  rogaland: "Rogaland",
  svalbard: "Svalbard",
  sverige: "Sverige",
  telemark: "Telemark",
  troms: "Troms",
  trøndelag: "Trøndelag",
  vestfold: "Vestfold",
  vestland: "Vestland",
  østfold: "Østfold",
};

export function LocationBreakdown({ filters }: LocationBreakdownProps) {
  const dashboardQuery = useQuery({ queryKey: dashboardDataQueryKey, queryFn: fetchDashboardData });
  const records = filterAvailableSamples((dashboardQuery.data ?? emptyDashboardData).availableSamples, filters);
  const { rows, regionCount, totalLocations } = useMemo(() => {
    const groups = new Map<string, RegionTotal>();
    for (const record of records) {
      const key = record.locationFylke ? normalizeRegionName(record.locationFylke) : "__unassigned__";
      const name = key === "__unassigned__" ? "No county recorded" : regionLabels[key] ?? record.locationFylke ?? "No county recorded";
      const group = groups.get(key) ?? { name, sampleCount: 0, locations: new Set<string>() };
      group.sampleCount += record.sampleCount;
      if (record.locationId !== null) group.locations.add(`id:${record.locationId}`);
      else if (record.location) group.locations.add(`name:${record.location}`);
      groups.set(key, group);
    }

    const sorted = [...groups.entries()]
      .filter(([key]) => key !== "__unassigned__")
      .map(([, group]) => group)
      .sort((a, b) => b.sampleCount - a.sampleCount);
    const unassigned = groups.get("__unassigned__");
    const topRegions = sorted.slice(0, 8);
    const otherRegions = sorted.slice(8);
    const otherTotal = otherRegions.reduce((total, region) => total + region.sampleCount, 0);
    const displayRows = [...topRegions];
    if (otherTotal > 0) displayRows.push({ name: "Other regions", sampleCount: otherTotal, locations: new Set() });
    if (unassigned) displayRows.push(unassigned);

    return {
      rows: displayRows,
      regionCount: sorted.length,
      totalLocations: new Set(records.flatMap((record) => record.locationId === null ? [] : [record.locationId])).size,
    };
  }, [records]);
  const maxSamples = Math.max(...rows.map((row) => row.sampleCount), 1);

  if (dashboardQuery.isPending) {
    return <article className="card card-border bg-base-100 shadow-sm min-h-56"><div className="card-body p-4 sm:p-5"><SkeletonBlock className="h-4 w-36" /><div className="mt-5 flex flex-col gap-4">{[0, 1, 2, 3, 4].map((row) => <SkeletonBlock className="h-6 w-full" key={row} />)}</div></div></article>;
  }

  if (dashboardQuery.isError) {
    return <article className="card card-border bg-base-100 shadow-sm min-h-56"><div className="card-body p-4 sm:p-5"><div role="alert" className="alert alert-error alert-soft">Location summary unavailable.</div></div></article>;
  }

  return (
    <article className="card card-border bg-base-100 shadow-sm min-h-56">
      <div className="card-body p-4 sm:p-5">
        <div className="flex items-start justify-between gap-3"><div><h2 className="card-title text-base">Samples by county</h2><p className="text-sm text-base-content/60">Availability grouped by recorded fylke</p></div><span className="badge badge-ghost badge-sm"><MapPin aria-hidden="true" size={12} /> {regionCount} regions · {numberFormat.format(totalLocations)} locations</span></div>
        {rows.length > 0 ? <div className="mt-3 flex flex-col gap-3">{rows.map((row) => <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-3 gap-y-1" key={row.name}>
          <span className="truncate text-xs text-base-content/80" title={row.name}>{row.name}</span>
          <strong className="text-xs tabular-nums">{numberFormat.format(row.sampleCount)}</strong>
          <progress className="progress progress-primary col-span-full h-2 w-full" value={row.sampleCount} max={maxSamples} aria-label={`${row.name}: ${numberFormat.format(row.sampleCount)} samples`} />
        </div>)}</div> : <p className="py-10 text-center text-sm text-base-content/60">No locations match these filters.</p>}
        <p className="mt-2 border-t border-base-200 pt-2 text-xs text-base-content/60">No map coordinates are included in these datasets. Rows without a county stay in “No county recorded”.</p>
      </div>
    </article>
  );
}
