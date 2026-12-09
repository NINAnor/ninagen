"use client";

import { useEffect, useRef, useState } from "react";
import { Layers } from "lucide-react";
import { useQuery } from "@tanstack/react-query";
import type { ExpressionSpecification, Map as MapLibreMap, VectorTileSource } from "maplibre-gl";
import type { AvailableSampleRecord, DashboardFilterValues } from "../dashboard-data";
import { dashboardDataQueryKey, emptyDashboardData, fetchAvailableSampleTile, fetchDashboardData } from "../dashboard-data-query";
import { speciesIconAssets } from "../species-icon-assets";

const mapData = {
  fylker: "https://s3-ext-1.nina.no/dms/data/projects/911200/datasets/external/fylker.pmtiles",
  kommuner: "https://s3-ext-1.nina.no/dms/data/projects/911200/datasets/external/kommuner.pmtiles",
  elvenett: "https://s3-ext-1.nina.no/ninagen/public/locations/elvenett.pmtiles",
  hovedelv: "https://s3-ext-1.nina.no/ninagen/public/locations/hovedelv.pmtiles",
} as const;

const layerOptions = [
  { id: "fylker-fill", label: "Fylker", initial: true },
  { id: "kommuner-lines", label: "Kommuner", initial: false },
  { id: "elvenett-lines", label: "Elvenett", initial: false },
  { id: "hovedelv-lines", label: "Hovedelver", initial: true },
] as const;

type LayerId = (typeof layerOptions)[number]["id"];
type LayerVisibility = Record<LayerId, boolean>;

const initialVisibility = Object.fromEntries(layerOptions.map(({ id, initial }) => [id, initial])) as LayerVisibility;
const norwayBounds: [[number, number], [number, number]] = [[4.087524, 57.759005], [31.761593, 71.384879]];
const sampleColorRamp = [
  { value: 1, color: "#f1a355" },
  { value: 100, color: "#e57200" },
  { value: 500, color: "#c86500" },
  { value: 2_000, color: "#a64b00" },
  { value: 7_000, color: "#783600" },
] as const;
const sampleCountColor: ExpressionSpecification = [
  "interpolate",
  ["linear"],
  ["to-number", ["get", "sample_count"]],
  ...sampleColorRamp.flatMap(({ value, color }) => [value, color]),
];

function calculateSpeciesIconOffset(slot: number): [number, number] {
  if (slot === 0) return [0, 0];
  const ring = Math.ceil((Math.sqrt(slot + 1) - 1) / 2);
  const side = ring * 2;
  const stepsFromLast = (ring * 2 + 1) ** 2 - 1 - slot;
  let x: number;
  let y: number;
  if (stepsFromLast < side) {
    x = ring - stepsFromLast;
    y = -ring;
  } else if (stepsFromLast < side * 2) {
    x = -ring;
    y = -ring + stepsFromLast - side;
  } else if (stepsFromLast < side * 3) {
    x = -ring + stepsFromLast - side * 2;
    y = ring;
  } else {
    x = ring;
    y = ring - stepsFromLast + side * 3;
  }
  return [x * 34, y * 34];
}

function speciesIconOffset(iconSize: number): ExpressionSpecification {
  return [
    "match",
    ["get", "icon_slot"],
    ...Array.from({ length: 96 }, (_, slot) => {
      const [x, y] = calculateSpeciesIconOffset(slot);
      return [slot, ["literal", [x / iconSize, y / iconSize]]];
    }).flat(),
    ["literal", [0, 0]],
  ] as unknown as ExpressionSpecification;
}

const markerIconOffset = speciesIconOffset(1.4);
const speciesIconOffsetExpression = speciesIconOffset(0.95);

function sampleTileUrl(filters: DashboardFilterValues) {
  const search = new URLSearchParams({
    year: filters.year,
    species: filters.species,
    sampleType: filters.sampleType,
    area: filters.area,
    location: filters.location,
    query: filters.query.trim(),
    includeHistorical: filters.includeHistorical ? "true" : "false",
  });
  return `ninagen-samples://tiles/{z}/{x}/{y}.mvt?${search}`;
}

function speciesIconId(record: AvailableSampleRecord) {
  return `species-${record.speciesId}`;
}

async function addSpeciesIcons(
  map: MapLibreMap,
  records: AvailableSampleRecord[],
  isCancelled: () => boolean,
) {
  const species = new Map<number, AvailableSampleRecord>();
  for (const record of records) species.set(record.speciesId, record);
  const assetImages = new Map<string, Promise<HTMLImageElement>>();

  await Promise.all([...species.values()].map(async (record) => {
    const id = speciesIconId(record);
    if (map.hasImage(id)) return;
    const asset = speciesIconAssets[record.speciesId] ?? "unknown";
    let imagePromise = assetImages.get(asset);
    if (!imagePromise) {
      const image = new Image();
      image.src = `${process.env.NEXT_PUBLIC_BASE_PATH}/species-icons/${asset}.svg`;
      imagePromise = image.decode().then(() => image);
      assetImages.set(asset, imagePromise);
    }
    const image = await imagePromise;
    if (!isCancelled() && !map.hasImage(id)) map.addImage(id, image, { pixelRatio: 2, sdf: true });
  }));
}

async function addSampleCountMarker(map: MapLibreMap, isCancelled: () => boolean) {
  if (map.hasImage("sample-count-circle")) return;
  const image = new Image();
  image.src = `${process.env.NEXT_PUBLIC_BASE_PATH}/species-icons/marker-circle.svg`;
  await image.decode();
  if (!isCancelled() && !map.hasImage("sample-count-circle")) {
    map.addImage("sample-count-circle", image, { pixelRatio: 2, sdf: true });
  }
}

function parseSampleTileUrl(url: string) {
  const parsed = new URL(url);
  const match = parsed.pathname.match(/^\/(\d+)\/(\d+)\/(\d+)\.mvt$/);
  if (!match) throw new Error("Ugyldig URL for prøvekartflis.");
  return {
    z: Number(match[1]),
    x: Number(match[2]),
    y: Number(match[3]),
    filters: {
      year: parsed.searchParams.get("year") ?? "all",
      species: parsed.searchParams.get("species") ?? "all",
      sampleType: parsed.searchParams.get("sampleType") ?? "all",
      area: parsed.searchParams.get("area") ?? "all",
      location: parsed.searchParams.get("location") ?? "all",
      query: parsed.searchParams.get("query") ?? "",
      includeHistorical: parsed.searchParams.get("includeHistorical") === "true",
    },
  };
}

type LocationMapProps = {
  filters: DashboardFilterValues;
};

export function LocationMap({ filters }: LocationMapProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<MapLibreMap | null>(null);
  const filtersRef = useRef(filters);
  const sampleRecordsQuery = useQuery({ queryKey: dashboardDataQueryKey, queryFn: fetchDashboardData });
  const sampleRecords = sampleRecordsQuery.data?.availableSamples ?? emptyDashboardData.availableSamples;
  const sampleRecordsRef = useRef(sampleRecords);
  const [visibility, setVisibility] = useState(initialVisibility);
  const [isReady, setIsReady] = useState(false);
  const [mapError, setMapError] = useState<string | null>(null);

  useEffect(() => {
    filtersRef.current = filters;
  }, [filters]);

  useEffect(() => {
    sampleRecordsRef.current = sampleRecords;
  }, [sampleRecords]);

  useEffect(() => {
    let cancelled = false;
    let removeProtocol: (() => void) | undefined;

    async function createMap() {
      if (!containerRef.current) return;

      try {
        const [maplibreModule, pmtilesModule] = await Promise.all([
          import("maplibre-gl"),
          import("pmtiles"),
        ]);
        if (cancelled || !containerRef.current) return;

        const maplibre = maplibreModule;
        maplibre.setWorkerUrl(`${process.env.NEXT_PUBLIC_BASE_PATH}/maplibre-gl-worker.mjs`);
        const protocol = new pmtilesModule.Protocol();
        maplibre.addProtocol("pmtiles", protocol.tile);
        maplibre.addProtocol("ninagen-samples", async (request, abortController) => {
          try {
            const tile = parseSampleTileUrl(request.url);
            const data = await fetchAvailableSampleTile(tile.z, tile.x, tile.y, tile.filters, abortController.signal);
            return { data };
          } catch (error) {
            if (!cancelled && !abortController.signal.aborted) {
              setMapError("Kunne ikke laste inn prøvedata i kartet.");
            }
            throw error;
          }
        });
        removeProtocol = () => {
          maplibre.removeProtocol("pmtiles");
          maplibre.removeProtocol("ninagen-samples");
        };

        const map = new maplibre.Map({
          container: containerRef.current,
          style: {
            version: 8,
            sources: {
              kartverket: {
                type: "raster",
                tiles: ["https://cache.kartverket.no/v1/wmts/1.0.0/topo/default/webmercator/{z}/{y}/{x}.png"],
                tileSize: 256,
                maxzoom: 18,
                attribution: "© Kartverket",
              },
            },
            layers: [
              {
                id: "background",
                type: "background",
                paint: { "background-color": "#f2f2f2" },
              },
              {
                id: "kartverket-base",
                type: "raster",
                source: "kartverket",
              },
            ],
          },
          cooperativeGestures: true,
          attributionControl: false,
          maxZoom: 13,
          locale: {
            "AttributionControl.ToggleAttribution": "Vis kartinformasjon",
            "AttributionControl.MapFeedback": "Send tilbakemelding om kartet",
            "CooperativeGesturesHandler.WindowsHelpText": "Bruk Ctrl og rullehjulet for å zoome kartet",
            "CooperativeGesturesHandler.MacHelpText": "Bruk ⌘ og rullehjulet for å zoome kartet",
            "CooperativeGesturesHandler.MobileHelpText": "Bruk to fingre for å flytte kartet",
            "Map.Title": "Kart",
            "NavigationControl.ZoomIn": "Zoom inn",
            "NavigationControl.ZoomOut": "Zoom ut",
            "Popup.Close": "Lukk",
          },
          });
        mapRef.current = map;
        map.addControl(new maplibre.NavigationControl({ showCompass: false }), "top-right");
        map.addControl(new maplibre.AttributionControl({ compact: true }), "bottom-right");

        map.once("style.load", async () => {
          if (cancelled) return;

          map.addSource("fylker", { type: "vector", url: `pmtiles://${mapData.fylker}` });
          map.addSource("kommuner", { type: "vector", url: `pmtiles://${mapData.kommuner}` });
          map.addSource("elvenett", { type: "vector", url: `pmtiles://${mapData.elvenett}` });
          map.addSource("hovedelv", { type: "vector", url: `pmtiles://${mapData.hovedelv}` });
          await addSampleCountMarker(map, () => cancelled);
          if (cancelled) return;
          map.addSource("available-samples", {
            type: "vector",
            tiles: [sampleTileUrl(filtersRef.current)],
            minzoom: 0,
            maxzoom: 13,
          });

          map.addLayer({
            id: "fylker-fill",
            type: "fill",
            source: "fylker",
            "source-layer": "fylker",
            paint: {
              "fill-color": "#74a333",
              "fill-opacity": 0.13,
              "fill-outline-color": "#718e50",
            },
          });
          map.addLayer({
            id: "hovedelv-lines",
            type: "line",
            source: "hovedelv",
            "source-layer": "hovedelv",
            paint: {
              "line-color": "#007c9b",
              "line-opacity": 0.9,
              "line-width": ["interpolate", ["linear"], ["zoom"], 2, 0.65, 8, 1.8],
            },
          });
          map.addLayer({
            id: "elvenett-lines",
            type: "line",
            source: "elvenett",
            "source-layer": "elvenett",
            layout: { visibility: "none" },
            paint: {
              "line-color": "#6987a3",
              "line-opacity": 0.62,
              "line-width": ["interpolate", ["linear"], ["zoom"], 2, 0.35, 8, 1.2],
            },
          });
          map.addLayer({
            id: "kommuner-lines",
            type: "line",
            source: "kommuner",
            "source-layer": "kommuner",
            minzoom: 4,
            layout: { visibility: "none" },
            paint: {
              "line-color": "#425563",
              "line-opacity": 0.55,
              "line-width": ["interpolate", ["linear"], ["zoom"], 4, 0.35, 10, 0.9],
            },
          });

          map.addLayer({
            id: "available-sample-count-markers",
            type: "symbol",
            source: "available-samples",
            "source-layer": "samples",
            layout: {
              "icon-image": "sample-count-circle",
              "icon-size": 1.4,
              "icon-offset": markerIconOffset,
              "icon-allow-overlap": true,
              "icon-ignore-placement": true,
            },
            paint: {
              "icon-color": sampleCountColor,
              "icon-halo-color": "#173b2b",
              "icon-halo-width": 2,
            },
          });
          map.addLayer({
            id: "available-sample-species-icons",
            type: "symbol",
            source: "available-samples",
            "source-layer": "samples",
            layout: {
              "icon-image": ["get", "species_icon"],
              "icon-size": 0.95,
              "icon-offset": speciesIconOffsetExpression,
              "icon-allow-overlap": true,
              "icon-ignore-placement": true,
            },
            paint: {
              "icon-color": "#ffffff",
              "icon-halo-color": "#173b2b",
              "icon-halo-width": 0.5,
            },
          });

          map.on("click", "available-sample-species-icons", (event) => {
            const feature = event.features?.[0];
            if (!feature) return;
            const properties = feature.properties ?? {};
            const speciesName = String(properties.species ?? "Ukjent art");
            const locationName = String(properties.location ?? "Ukjent lokalitet");
            const sampleCount = Number(properties.sample_count).toLocaleString("nb-NO");
            const content = document.createElement("div");
            content.className = "min-w-56 max-w-64 p-4 text-secondary";
            content.setAttribute("aria-label", `Prøveinformasjon for ${speciesName}`);

            const eyebrow = document.createElement("p");
            eyebrow.className = "mb-1 text-xs font-bold uppercase tracking-widest text-primary";
            eyebrow.textContent = "Art";
            const species = document.createElement("h3");
            species.className = "break-words text-base font-bold leading-snug text-secondary";
            species.textContent = speciesName;

            const locationBlock = document.createElement("div");
            locationBlock.className = "mt-3";
            const locationLabel = document.createElement("p");
            locationLabel.className = "text-xs text-base-content/60";
            locationLabel.textContent = "Lokalitet";
            const location = document.createElement("p");
            location.className = "mt-0.5 break-words text-sm font-semibold text-secondary";
            location.textContent = locationName;
            locationBlock.append(locationLabel, location);

            const count = document.createElement("div");
            count.className = "mt-4";
            const countValue = document.createElement("strong");
            countValue.className = "block text-xl font-bold tabular-nums text-primary";
            countValue.textContent = sampleCount;
            const countLabel = document.createElement("span");
            countLabel.className = "text-xs text-base-content/70";
            countLabel.textContent = "tilgjengelige prøver";
            count.append(countLabel, countValue);

            content.append(eyebrow, species, locationBlock, count);
            new maplibre.Popup({ closeButton: true, closeOnClick: true, maxWidth: "300px", className: "sample-map-popup" })
              .setLngLat(event.lngLat)
              .setDOMContent(content)
              .addTo(map);
          });
          map.on("mouseenter", "available-sample-species-icons", () => { map.getCanvas().style.cursor = "pointer"; });
          map.on("mouseleave", "available-sample-species-icons", () => { map.getCanvas().style.cursor = ""; });

          map.fitBounds(norwayBounds, { padding: 28, duration: 0 });
          setIsReady(true);
          void addSpeciesIcons(map, sampleRecordsRef.current, () => cancelled).catch(() => {
            if (!cancelled) setMapError("Kunne ikke laste inn artsikonene.");
          });
        });

      } catch {
        if (!cancelled) setMapError("Kunne ikke starte kartet.");
      }
    }

    void createMap();

    return () => {
      cancelled = true;
      mapRef.current?.remove();
      mapRef.current = null;
      removeProtocol?.();
    };
  }, []);

  useEffect(() => {
    const source = mapRef.current?.getSource("available-samples") as VectorTileSource | undefined;
    source?.setTiles([sampleTileUrl(filters)]);
  }, [filters]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map || !isReady) return;
    let active = true;
    void addSpeciesIcons(map, sampleRecords, () => !active).catch(() => {
      if (active) setMapError("Kunne ikke laste inn artsikonene.");
    });
    return () => { active = false; };
  }, [sampleRecords, isReady]);

  function toggleLayer(id: LayerId) {
    const nextVisible = !visibility[id];
    setVisibility((current) => ({ ...current, [id]: nextVisible }));
    mapRef.current?.setLayoutProperty(id, "visibility", nextVisible ? "visible" : "none");
  }

  return (
    <article className="card card-border bg-base-100 shadow-sm">
      <div className="card-body gap-3 p-4 sm:p-5">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h2 className="card-title text-base">Elver, fylker og prøver i Norge</h2>
            <p className="text-sm text-base-content/60">Utforsk elver og administrative grenser sammen med registrerte prøver</p>
          </div>
          <span className="badge badge-ghost badge-sm"><Layers aria-hidden="true" size={12} /> Kartlag</span>
        </div>

        <div className="flex flex-wrap gap-2" aria-label="Kartlag">
          {layerOptions.map(({ id, label }) => (
            <button
              aria-pressed={visibility[id]}
              className={`btn btn-xs ${visibility[id] ? "btn-primary" : "btn-ghost border border-base-300"}`}
              disabled={!isReady}
              key={id}
              onClick={() => toggleLayer(id)}
              type="button"
            >
              <span aria-hidden="true" className={`size-2 rounded-full ${visibility[id] ? "bg-primary-content" : "bg-base-content/30"}`} />
              {label}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-2 text-xs text-base-content/60" aria-label="Fargeskala for antall tilgjengelige prøver">
          <span>Tilgjengelige prøver</span>
          {sampleColorRamp.map(({ value, color }) => <span className="size-3 rounded-sm" key={value} style={{ backgroundColor: color }} title={`${value.toLocaleString("nb-NO")} prøver`} />)}
          <span>Få → mange per art/lokalitet</span>
        </div>

        <div className="relative isolate h-112 overflow-hidden rounded-box border border-base-300 bg-base-200 sm:h-144">
          <div aria-label="Interaktivt kart over Norge" className="h-full w-full" ref={containerRef} role="application" />
          {!isReady && !mapError && <div className="absolute inset-0 grid place-items-center bg-base-200/80 text-sm text-base-content/60">Laster inn kart …</div>}
          {mapError && <div className="alert alert-error alert-soft absolute bottom-3 left-3 right-3 z-10 text-sm">Kartet er ikke tilgjengelig: {mapError}</div>}
        </div>

        <p className="text-xs text-base-content/60">Bakgrunnskart og fylker: <a className="link link-hover" href="https://www.kartverket.no/" rel="noreferrer" target="_blank">© Kartverket</a> · Elvelag: NVE · prøver: NINAGEN.</p>
      </div>
    </article>
  );
}
