import sampleData from "../public/samples.json";
import type { SampleRecord } from "./dashboard-data";

// Compile-time check for the static sample asset fetched by TanStack Query.
export const sampleRecords = sampleData satisfies SampleRecord[];
