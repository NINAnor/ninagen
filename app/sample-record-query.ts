import type { SampleRecord } from "./dashboard-data";

export const sampleRecordsQueryKey = ["samples"] as const;
export const emptySampleRecords: SampleRecord[] = [];

export async function fetchSampleRecords(): Promise<SampleRecord[]> {
  const response = await fetch("/samples.json");
  if (!response.ok) throw new Error("Could not load sample records.");
  return response.json();
}
