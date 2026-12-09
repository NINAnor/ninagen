import type { AsyncDuckDB, AsyncDuckDBConnection, AsyncPreparedStatement } from "@duckdb/duckdb-wasm";
import { unknownFilterValue } from "./dashboard-data";
import type {
  AnalysisCountRecord,
  AnalysisDateGapRecord,
  AvailableSampleRecord,
  DashboardData,
  DashboardFilterValues,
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
  tileQueryPromise: Promise<{ connection: AsyncDuckDBConnection; statement: AsyncPreparedStatement }> | null;
  tileQueryQueue: Promise<void>;
};

type DuckDBRow = Record<string, unknown>;

let duckDBSessionPromise: Promise<DuckDBSession> | null = null;

const availableSampleTileSql = `
  WITH tile AS (
    SELECT ST_TileEnvelope(CAST(? AS INTEGER), CAST(? AS INTEGER), CAST(? AS INTEGER)) AS envelope
  ), tile_bounds AS (
    SELECT envelope, ST_Extent(envelope) AS bounds
    FROM tile
  ), grouped AS (
    SELECT
      samples.species_id,
      any_value(samples.species) AS species,
      any_value(samples.species_code) AS species_code,
      samples.location_id,
      any_value(samples.location) AS location,
      any_value(geometries.geometry_3857) AS geometry_3857,
      SUM(samples.sample_count)::BIGINT AS sample_count
    FROM available_samples AS samples
    INNER JOIN dashboard_sample_geometries AS geometries USING (location_id)
    WHERE
      (? = 'all' OR (? = '${unknownFilterValue}' AND (samples.collection_year IS NULL OR samples.collection_year = 0)) OR samples.collection_year = TRY_CAST(? AS INTEGER))
      AND (? = 'all' OR samples.species = ?)
      AND (? = 'all' OR (? = '${unknownFilterValue}' AND (samples.sample_type IS NULL OR samples.sample_type = '')) OR samples.sample_type = ?)
      AND (? = 'all' OR (? = '${unknownFilterValue}' AND (samples.area IS NULL OR samples.area = '')) OR samples.area = ?)
      AND (? = 'all' OR (? = '${unknownFilterValue}' AND (samples.location IS NULL OR samples.location = '')) OR samples.location = ?)
      AND (? OR samples.is_historical IS NOT TRUE)
      AND (? = '' OR contains(lower(concat_ws(' ', samples.species, samples.species_code, samples.sample_type, samples.area, samples.location, samples.river_id, samples.location_code, samples.location_fylke)), ?))
    GROUP BY samples.species_id, samples.location_id
  ), ranked AS (
    SELECT
      grouped.*,
      ROW_NUMBER() OVER (PARTITION BY grouped.location_id ORDER BY grouped.species_id) - 1 AS icon_slot
    FROM grouped
  ), tile_features AS (
    SELECT
      ST_AsMVTGeom(ranked.geometry_3857, tile_bounds.bounds, 4096, 64, true) AS geom,
      ranked.species_id,
      ranked.species,
      ranked.species_code,
      ranked.location_id,
      ranked.location,
      ranked.sample_count,
      ranked.icon_slot,
      'species-' || CAST(ranked.species_id AS VARCHAR) AS species_icon
    FROM ranked
    CROSS JOIN tile_bounds
    WHERE ST_Intersects(ranked.geometry_3857, tile_bounds.envelope)
  )
  SELECT ST_AsMVT({
    'geom': geom,
    'species_id': species_id,
    'species': species,
    'species_code': species_code,
    'location_id': location_id,
    'location': location,
    'sample_count': sample_count,
    'icon_slot': icon_slot,
    'species_icon': species_icon
  }, 'samples', 4096, 'geom') AS tile
  FROM tile_features
  WHERE geom IS NOT NULL AND NOT ST_IsEmpty(geom)
`;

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
    geometry: valueAsNullableString(row.geometry),
    isHistorical: Boolean(row.is_historical),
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
  if (!bundle.mainWorker) throw new Error("DuckDB-WASM-arbeideren er ikke tilgjengelig.");

  const workerUrl = URL.createObjectURL(new Blob(
    [`importScripts(${JSON.stringify(bundle.mainWorker)});`],
    { type: "text/javascript" },
  ));
  const worker = new Worker(workerUrl);
  const database = new duckdb.AsyncDuckDB(new duckdb.VoidLogger(), worker);

  try {
    await database.instantiate(bundle.mainModule, bundle.pthreadWorker);
    await database.open({ path: ":memory:", query: { castBigIntToDouble: true } });
    return { database, tablesPromise: null, tileQueryPromise: null, tileQueryQueue: Promise.resolve() };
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
  if (!response.ok) throw new Error(`Kunne ikke laste inn ${file} (HTTP ${response.status}).`);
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
    // Load spatial before read_parquet so Arrow geometry metadata becomes DuckDB GEOMETRY values.
    await connection.query("INSTALL spatial;");
    await connection.query("LOAD spatial;");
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

async function getAvailableSampleTileQuery(session: DuckDBSession) {
  if (!session.tileQueryPromise) {
    session.tileQueryPromise = (async () => {
      await ensureDashboardTables(session);
      const connection = await session.database.connect();
      try {
        await connection.query(`
          CREATE TEMP TABLE dashboard_sample_geometries AS
          WITH location_geometries AS (
            SELECT location_id, any_value(geometry) AS geometry
            FROM available_samples
            WHERE location_id IS NOT NULL AND geometry IS NOT NULL
            GROUP BY location_id
          ), decoded AS (
            SELECT location_id, ST_Force2D(ST_GeomFromWKB(geometry)) AS geom
            FROM location_geometries
          )
          SELECT
            location_id,
            geom AS geometry_3857
          FROM decoded
        `);
        const statement = await connection.prepare(availableSampleTileSql);
        return { connection, statement };
      } catch (error) {
        await connection.close();
        throw error;
      }
    })().catch((error: unknown) => {
      session.tileQueryPromise = null;
      throw error;
    });
  }
  return session.tileQueryPromise;
}

export async function fetchAvailableSampleTile(
  z: number,
  x: number,
  y: number,
  filters: DashboardFilterValues,
  signal?: AbortSignal,
): Promise<ArrayBuffer> {
  if (!Number.isInteger(z) || z < 0 || z > 22 || !Number.isInteger(x) || !Number.isInteger(y)) {
    throw new Error("Ugyldige koordinater for kartflis.");
  }
  const tileCount = 2 ** z;
  if (x < 0 || y < 0 || x >= tileCount || y >= tileCount) throw new Error("Kartflisen ligger utenfor zoomgrensene.");

  const session = await getDuckDBSession();
  await ensureDashboardTables(session);
  signal?.throwIfAborted();

  const runQuery = session.tileQueryQueue.then(async () => {
    signal?.throwIfAborted();
    const { statement } = await getAvailableSampleTileQuery(session);
    const year = filters.year;
    const species = filters.species;
    const sampleType = filters.sampleType;
    const area = filters.area;
    const location = filters.location;
    const query = filters.query.trim().toLocaleLowerCase();
    const result = await statement.query(
      z,
      x,
      y,
      year, year, year,
      species, species,
      sampleType, sampleType, sampleType,
      area, area, area,
      location, location, location,
      filters.includeHistorical,
      query, query,
    );
    signal?.throwIfAborted();
    const tile = result.getChild("tile")?.get(0) as Uint8Array | null | undefined;
    return tile ? new Uint8Array(tile).buffer : new ArrayBuffer(0);
  });
  session.tileQueryQueue = runQuery.then(() => undefined, () => undefined);
  return runQuery;
}
