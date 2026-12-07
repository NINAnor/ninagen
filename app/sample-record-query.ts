import type { SampleRecord } from "./dashboard-data";
import type { AsyncDuckDB } from "@duckdb/duckdb-wasm";

export const sampleRecordsQueryKey = ["samples"] as const;
export const emptySampleRecords: SampleRecord[] = [];

type DuckDBSession = {
  database: AsyncDuckDB;
  sampleTablePromise: Promise<void> | null;
};

type DuckDBSampleRow = {
  id: string;
  species: string;
  sample_type: string;
  river: string;
  region: string;
  year: number;
  month: number;
  quantity: number;
  snp: number;
  str: number;
  metabarcoding: number;
};

const sampleFilePath = "samples.json";
const sampleTableName = "sample_records";
let duckDBSessionPromise: Promise<DuckDBSession> | null = null;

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
    return { database, sampleTablePromise: null };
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

async function loadSampleTable(session: DuckDBSession) {
  const response = await fetch("/samples.json");
  if (!response.ok) throw new Error("Could not load sample records.");

  await session.database.registerFileText(sampleFilePath, await response.text());
  const connection = await session.database.connect();
  try {
    await connection.query(`DROP TABLE IF EXISTS ${sampleTableName}`);
    await connection.insertJSONFromPath(sampleFilePath, { name: sampleTableName });
  } finally {
    await connection.close();
  }
}

async function ensureSampleTable(session: DuckDBSession) {
  if (!session.sampleTablePromise) {
    session.sampleTablePromise = loadSampleTable(session).catch((error: unknown) => {
      session.sampleTablePromise = null;
      throw error;
    });
  }
  await session.sampleTablePromise;
}

export async function fetchSampleRecords(): Promise<SampleRecord[]> {
  const session = await getDuckDBSession();
  await ensureSampleTable(session);

  const connection = await session.database.connect();
  try {
    const table = await connection.query(`
      SELECT
        id,
        species,
        sampleType AS sample_type,
        river,
        region,
        year,
        month,
        quantity,
        analyses.snp AS snp,
        analyses.str AS str,
        analyses.metabarcoding AS metabarcoding
      FROM ${sampleTableName}
      ORDER BY year DESC, month ASC
    `);

    return table.toArray().map((row) => {
      const record = row.toJSON() as unknown as DuckDBSampleRow;
      return {
        id: record.id,
        species: record.species,
        sampleType: record.sample_type,
        river: record.river,
        region: record.region,
        year: Number(record.year),
        month: Number(record.month),
        quantity: Number(record.quantity),
        analyses: {
          snp: Number(record.snp),
          str: Number(record.str),
          metabarcoding: Number(record.metabarcoding),
        },
      };
    });
  } finally {
    await connection.close();
  }
}
