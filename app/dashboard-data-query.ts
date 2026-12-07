import type { AsyncDuckDB, AsyncDuckDBConnection } from "@duckdb/duckdb-wasm";
import type {
  AnalysisCountRecord,
  AnalysisDateGapRecord,
  AvailableSampleRecord,
  DashboardData,
} from "./dashboard-data";

export const dashboardDataQueryKey = ["dashboard-data"] as const;
export const emptyDashboardData: DashboardData = {
  availableSamples: [],
  analysisCounts: [],
  analysisDateGaps: [],
};

const dashboardDataBaseUrl = "https://s3-ext-1.nina.no/ninagen/public/dashboard";
const parquetTables = [
  { file: "available_samples.parquet", table: "available_samples" },
  { file: "analysis_counts.parquet", table: "analysis_counts" },
  { file: "analysis_date_gaps.parquet", table: "analysis_date_gaps" },
] as const;

type DuckDBSession = {
  database: AsyncDuckDB;
  tablesPromise: Promise<void> | null;
};

type DuckDBRow = Record<string, unknown>;

let duckDBSessionPromise: Promise<DuckDBSession> | null = null;

function valueAsNumber(value: unknown) {
  return value == null ? 0 : Number(value);
}

function valueAsNullableNumber(value: unknown) {
  return value == null ? null : Number(value);
}

function valueAsNullableString(value: unknown) {
  return value == null ? null : String(value);
}

function mapAvailableSample(row: DuckDBRow): AvailableSampleRecord {
  return {
    speciesId: valueAsNumber(row.species_id),
    species: String(row.species),
    speciesCode: valueAsNullableString(row.species_code),
    collectionYear: valueAsNullableNumber(row.collection_year),
    sampleTypeId: valueAsNullableNumber(row.sample_type_id),
    sampleType: valueAsNullableString(row.sample_type),
    areaId: valueAsNullableNumber(row.area_id),
    area: valueAsNullableString(row.area),
    locationId: valueAsNullableNumber(row.location_id),
    location: valueAsNullableString(row.location),
    riverId: valueAsNullableString(row.river_id),
    locationCode: valueAsNullableString(row.location_code),
    locationFylke: valueAsNullableString(row.location_fylke),
    sampleCount: valueAsNumber(row.sample_count),
  };
}

function mapAnalysisCount(row: DuckDBRow): AnalysisCountRecord {
  return {
    executionYear: valueAsNumber(row.execution_year),
    speciesId: valueAsNumber(row.species_id),
    species: String(row.species),
    speciesCode: valueAsNullableString(row.species_code),
    analysisTypeId: valueAsNumber(row.analysis_type_id),
    analysisType: String(row.analysis_type),
    sampleTypeId: valueAsNullableNumber(row.sample_type_id),
    sampleType: valueAsNullableString(row.sample_type),
    areaId: valueAsNullableNumber(row.area_id),
    area: valueAsNullableString(row.area),
    locationId: valueAsNullableNumber(row.location_id),
    location: valueAsNullableString(row.location),
    riverId: valueAsNullableString(row.river_id),
    locationCode: valueAsNullableString(row.location_code),
    locationFylke: valueAsNullableString(row.location_fylke),
    analysisCount: valueAsNumber(row.analysis_count),
  };
}

function mapAnalysisDateGap(row: DuckDBRow): AnalysisDateGapRecord {
  return {
    gapReason: String(row.gap_reason),
    speciesId: valueAsNumber(row.species_id),
    species: String(row.species),
    speciesCode: valueAsNullableString(row.species_code),
    analysisTypeId: valueAsNumber(row.analysis_type_id),
    analysisType: String(row.analysis_type),
    sampleTypeId: valueAsNullableNumber(row.sample_type_id),
    sampleType: valueAsNullableString(row.sample_type),
    areaId: valueAsNullableNumber(row.area_id),
    area: valueAsNullableString(row.area),
    locationId: valueAsNullableNumber(row.location_id),
    location: valueAsNullableString(row.location),
    riverId: valueAsNullableString(row.river_id),
    locationCode: valueAsNullableString(row.location_code),
    locationFylke: valueAsNullableString(row.location_fylke),
    unattributedCount: valueAsNumber(row.unattributed_count),
  };
}

async function createDuckDBSession(): Promise<DuckDBSession> {
  const duckdb = await import("@duckdb/duckdb-wasm");
  const bundle = await duckdb.selectBundle(duckdb.getJsDelivrBundles());
  if (!bundle.mainWorker) throw new Error("DuckDB-WASM worker bundle is unavailable.");

  const workerUrl = URL.createObjectURL(new Blob(
    [`importScripts(${JSON.stringify(bundle.mainWorker)});`],
    { type: "text/javascript" },
  ));
  const worker = new Worker(workerUrl);
  const database = new duckdb.AsyncDuckDB(new duckdb.VoidLogger(), worker);

  try {
    await database.instantiate(bundle.mainModule, bundle.pthreadWorker);
    await database.open({ path: ":memory:", query: { castBigIntToDouble: true } });
    return { database, tablesPromise: null };
  } catch (error) {
    try {
      await database.terminate();
    } catch {
      worker.terminate();
    }
    throw error;
  } finally {
    URL.revokeObjectURL(workerUrl);
  }
}

function getDuckDBSession() {
  if (!duckDBSessionPromise) {
    duckDBSessionPromise = createDuckDBSession().catch((error: unknown) => {
      duckDBSessionPromise = null;
      throw error;
    });
  }
  return duckDBSessionPromise;
}

async function fetchParquetFile(file: string) {
  const response = await fetch(`${dashboardDataBaseUrl}/${file}`);
  if (!response.ok) throw new Error(`Could not load ${file} (${response.status}).`);
  return new Uint8Array(await response.arrayBuffer());
}

async function loadDashboardTables(session: DuckDBSession) {
  const buffers = await Promise.all(parquetTables.map(async ({ file }) => [file, await fetchParquetFile(file)] as const));
  for (const { file } of parquetTables) {
    try {
      await session.database.dropFile(file);
    } catch {}
  }
  for (const [file, buffer] of buffers) await session.database.registerFileBuffer(file, buffer);

  const connection = await session.database.connect();
  try {
    for (const { file, table } of parquetTables) {
      await connection.query(`CREATE OR REPLACE TABLE ${table} AS SELECT * FROM read_parquet('${file}')`);
    }
  } finally {
    await connection.close();
  }
}

async function ensureDashboardTables(session: DuckDBSession) {
  if (!session.tablesPromise) {
    session.tablesPromise = loadDashboardTables(session).catch((error: unknown) => {
      session.tablesPromise = null;
      throw error;
    });
  }
  await session.tablesPromise;
}

async function readTable<T>(connection: AsyncDuckDBConnection, tableName: string, mapRow: (row: DuckDBRow) => T) {
  const result = await connection.query(`SELECT * FROM ${tableName}`);
  return result.toArray().map((row) => mapRow(row.toJSON() as unknown as DuckDBRow));
}

export async function fetchDashboardData(): Promise<DashboardData> {
  const session = await getDuckDBSession();
  await ensureDashboardTables(session);

  const connection = await session.database.connect();
  try {
    const availableSamples = await readTable<AvailableSampleRecord>(connection, "available_samples", mapAvailableSample);
    const analysisCounts = await readTable<AnalysisCountRecord>(connection, "analysis_counts", mapAnalysisCount);
    const analysisDateGaps = await readTable<AnalysisDateGapRecord>(connection, "analysis_date_gaps", mapAnalysisDateGap);
    return { availableSamples, analysisCounts, analysisDateGaps };
  } finally {
    await connection.close();
  }
}
