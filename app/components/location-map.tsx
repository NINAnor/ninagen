import { useMemo } from "react";
import { MapPin } from "lucide-react";
import { useQuery } from "@tanstack/react-query";
import { filterSampleRecords } from "../dashboard-data";
import type { DashboardFilterValues } from "../dashboard-data";
import { riverCoordinates } from "../river-locations";
import { emptySampleRecords, fetchSampleRecords, sampleRecordsQueryKey } from "../sample-record-query";
import { MapLibreMapView } from "./maplibre-map";
import type { MapRiverLocation } from "./maplibre-map";
import { SkeletonBlock } from "./skeleton-block";

type LocationMapProps = {
  filters: DashboardFilterValues;
};

export function LocationMap({ filters }: LocationMapProps) {
  const sampleQuery = useQuery({ queryKey: sampleRecordsQueryKey, queryFn: fetchSampleRecords });
  const records = filterSampleRecords(sampleQuery.data ?? emptySampleRecords, filters);
  const locations = useMemo(() => {
    const rivers = new Map<string, { region: string; samples: number }>();
    for (const record of records) {
      const location = rivers.get(record.river) ?? { region: record.region, samples: 0 };
      location.samples += record.quantity;
      rivers.set(record.river, location);
    }

    return [...rivers.entries()].flatMap(([river, location]) => {
      const coordinates = riverCoordinates[river];
      return coordinates ? [{ river, ...location, ...coordinates }] : [];
    }).sort((a, b) => a.river.localeCompare(b.river)) satisfies MapRiverLocation[];
  }, [records]);

  if (sampleQuery.isPending) {
    return <article className="card card-border bg-base-100 shadow-sm min-h-56"><div className="card-body p-4 sm:p-5"><SkeletonBlock className="h-4 w-36" /><SkeletonBlock className="mt-3 h-56 w-full sm:h-64" /></div></article>;
  }

  if (sampleQuery.isError) {
    return <article className="card card-border bg-base-100 shadow-sm min-h-56"><div className="card-body p-4 sm:p-5"><div role="alert" className="alert alert-error alert-soft">Locations unavailable.</div></div></article>;
  }

  return (
    <article className="card card-border bg-base-100 shadow-sm min-h-56">
      <div className="card-body p-4 sm:p-5">
      <div className="flex items-start justify-between gap-3"><div><h2 className="card-title text-base">Sampling locations</h2><p className="text-sm text-base-content/60">Rivers represented in the current selection</p></div><span className="badge badge-ghost badge-sm"><MapPin aria-hidden="true" size={12} /> {locations.length} locations</span></div>
      <div className="mt-3"><MapLibreMapView locations={locations} /></div>
      </div>
    </article>
  );
}
