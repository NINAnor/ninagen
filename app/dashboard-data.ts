export type AnalysisCounts = {
  snp: number;
  str: number;
  metabarcoding: number;
};

export type SampleRecord = {
  id: string;
  species: string;
  sampleType: string;
  river: string;
  region: string;
  year: number;
  month: number;
  quantity: number;
  analyses: AnalysisCounts;
};

export type DashboardTotals = {
  samples: number;
  analyses: AnalysisCounts;
  species: Set<string>;
  rivers: Set<string>;
};

export type DashboardFilterValues = {
  year: string;
  species: string;
  sampleType: string;
  river: string;
  query: string;
};

export const numberFormat = new Intl.NumberFormat("en-GB");
export const monthLabels = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

export function filterSampleRecords(records: SampleRecord[], filters: DashboardFilterValues) {
  return records.filter((record) => {
    const matchesYear = filters.year === "all" || record.year === Number(filters.year);
    const matchesSpecies = filters.species === "all" || record.species === filters.species;
    const matchesType = filters.sampleType === "all" || record.sampleType === filters.sampleType;
    const matchesRiver = filters.river === "all" || record.river === filters.river;
    const matchesQuery = `${record.id} ${record.species} ${record.river} ${record.region}`.toLowerCase().includes(filters.query.toLowerCase());
    return matchesYear && matchesSpecies && matchesType && matchesRiver && matchesQuery;
  });
}

export function summarizeSampleRecords(records: SampleRecord[]): DashboardTotals {
  return records.reduce<DashboardTotals>((summary, record) => {
    summary.samples += record.quantity;
    summary.analyses.snp += record.analyses.snp;
    summary.analyses.str += record.analyses.str;
    summary.analyses.metabarcoding += record.analyses.metabarcoding;
    summary.species.add(record.species);
    summary.rivers.add(record.river);
    return summary;
  }, { samples: 0, analyses: { snp: 0, str: 0, metabarcoding: 0 }, species: new Set<string>(), rivers: new Set<string>() });
}
