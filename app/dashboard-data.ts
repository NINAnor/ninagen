export type AvailableSampleRecord = {
  speciesId: number;
  species: string;
  speciesCode: string | null;
  collectionYear: number | null;
  sampleTypeId: number | null;
  sampleType: string | null;
  areaId: number | null;
  area: string | null;
  locationId: number | null;
  location: string | null;
  riverId: string | null;
  locationCode: string | null;
  locationFylke: string | null;
  geometry: string | null;
  isHistorical: boolean;
  sampleCount: number;
};

export type AnalysisCountRecord = {
  executionYear: number;
  speciesId: number;
  species: string;
  speciesCode: string | null;
  analysisTypeId: number;
  analysisType: string;
  sampleTypeId: number | null;
  sampleType: string | null;
  areaId: number | null;
  area: string | null;
  locationId: number | null;
  location: string | null;
  riverId: string | null;
  locationCode: string | null;
  locationFylke: string | null;
  analysisCount: number;
};

export type AnalysisDateGapRecord = {
  gapReason: string;
  speciesId: number;
  species: string;
  speciesCode: string | null;
  analysisTypeId: number;
  analysisType: string;
  sampleTypeId: number | null;
  sampleType: string | null;
  areaId: number | null;
  area: string | null;
  locationId: number | null;
  location: string | null;
  riverId: string | null;
  locationCode: string | null;
  locationFylke: string | null;
  unattributedCount: number;
};

export type DashboardData = {
  availableSamples: AvailableSampleRecord[];
  analysisCounts: AnalysisCountRecord[];
  analysisDateGaps: AnalysisDateGapRecord[];
};

export type DashboardFilterValues = {
  year: string;
  species: string;
  sampleType: string;
  area: string;
  location: string;
  query: string;
  includeHistorical: boolean;
};

export type DashboardSummary = {
  samples: number;
  analyses: number;
  species: Set<string>;
  locations: Set<number>;
};

export const unknownFilterValue = "__unknown__";
export const numberFormat = new Intl.NumberFormat("nb-NO");

export function normalizeRegionName(value: string) {
  return value.trim().replace(/\s+/g, " ").toLocaleLowerCase("nb-NO");
}

function matchesOptionalValue(value: string | null, filterValue: string) {
  if (filterValue === "all") return true;
  if (filterValue === unknownFilterValue) return value === null || value.length === 0;
  return value === filterValue;
}

function matchesYear(year: number | null, filterValue: string) {
  if (filterValue === "all") return true;
  if (filterValue === unknownFilterValue) return year === null || year === 0;
  return year === Number(filterValue);
}

function matchesSearch(values: (string | null)[], query: string) {
  if (query.length === 0) return true;
  return values.some((value) => value?.toLocaleLowerCase().includes(query));
}

export function filterAvailableSamples(records: AvailableSampleRecord[], filters: DashboardFilterValues) {
  const query = filters.query.trim().toLocaleLowerCase();
  return records.filter((record) =>
    (filters.includeHistorical || !record.isHistorical)
    && matchesYear(record.collectionYear, filters.year)
    && (filters.species === "all" || record.species === filters.species)
    && matchesOptionalValue(record.sampleType, filters.sampleType)
    && matchesOptionalValue(record.area, filters.area)
    && matchesOptionalValue(record.location, filters.location)
    && matchesSearch([
      record.species,
      record.speciesCode,
      record.sampleType,
      record.area,
      record.location,
      record.riverId,
      record.locationCode,
      record.locationFylke,
    ], query),
  );
}

export function filterAnalysisCounts(records: AnalysisCountRecord[], filters: DashboardFilterValues) {
  const query = filters.query.trim().toLocaleLowerCase();
  return records.filter((record) =>
    matchesYear(record.executionYear, filters.year)
    && (filters.species === "all" || record.species === filters.species)
    && matchesOptionalValue(record.sampleType, filters.sampleType)
    && matchesOptionalValue(record.area, filters.area)
    && matchesOptionalValue(record.location, filters.location)
    && matchesSearch([
      record.species,
      record.speciesCode,
      record.analysisType,
      record.sampleType,
      record.area,
      record.location,
      record.riverId,
      record.locationCode,
      record.locationFylke,
    ], query),
  );
}

export function summarizeDashboardData(
  availableSamples: AvailableSampleRecord[],
  analysisCounts: AnalysisCountRecord[],
): DashboardSummary {
  return {
    samples: availableSamples.reduce((total, record) => total + record.sampleCount, 0),
    analyses: analysisCounts.reduce((total, record) => total + record.analysisCount, 0),
    species: new Set(availableSamples.map((record) => record.species)),
    locations: new Set(availableSamples.flatMap((record) => record.locationId === null ? [] : [record.locationId])),
  };
}

export function sumUnattributedAnalyses(records: AnalysisDateGapRecord[]) {
  return records.reduce((total, record) => total + record.unattributedCount, 0);
}

export function getDashboardFilterOptions(records: AvailableSampleRecord[]) {
  const unique = (values: (string | null)[]) => [...new Set(values.filter((value): value is string => value !== null && value.length > 0))].sort((a, b) => a.localeCompare(b));
  const years = [...new Set(records.map((record) => record.collectionYear).filter((year): year is number => year !== null && year !== 0))].sort((a, b) => b - a);

  return {
    years,
    hasUnknownYear: records.some((record) => record.collectionYear === null || record.collectionYear === 0),
    species: unique(records.map((record) => record.species)),
    sampleTypes: unique(records.map((record) => record.sampleType)),
    hasUnknownSampleType: records.some((record) => record.sampleType === null || record.sampleType === ""),
    areas: unique(records.map((record) => record.area)),
    hasUnknownArea: records.some((record) => record.area === null || record.area === ""),
    locations: unique(records.map((record) => record.location)),
    hasUnknownLocation: records.some((record) => record.location === null || record.location === ""),
  };
}
