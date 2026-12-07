"use client";

import { useEffect, useRef, useState } from "react";
import { Layers } from "lucide-react";
import type { Map as MapLibreMap } from "maplibre-gl";

const mapData = {
  fylker: "https://s3-ext-1.nina.no/dms/data/projects/911200/datasets/external/fylker.pmtiles",
  kommuner: "https://s3-ext-1.nina.no/dms/data/projects/911200/datasets/external/kommuner.pmtiles",
  elvenett: "https://s3-ext-1.nina.no/ninagen/public/locations/elvenett.pmtiles",
  hovedelv: "https://s3-ext-1.nina.no/ninagen/public/locations/hovedelv.pmtiles",
} as const;

const layerOptions = [
  { id: "fylker-fill", label: "Counties", initial: true },
  { id: "kommuner-lines", label: "Municipalities", initial: false },
  { id: "elvenett-lines", label: "River network", initial: false },
  { id: "hovedelv-lines", label: "Main rivers", initial: true },
] as const;

type LayerId = (typeof layerOptions)[number]["id"];
type LayerVisibility = Record<LayerId, boolean>;

const initialVisibility = Object.fromEntries(layerOptions.map(({ id, initial }) => [id, initial])) as LayerVisibility;
const norwayBounds: [[number, number], [number, number]] = [[4.087524, 57.759005], [31.761593, 71.384879]];

export function LocationMap() {
  const containerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<MapLibreMap | null>(null);
  const [visibility, setVisibility] = useState(initialVisibility);
  const [isReady, setIsReady] = useState(false);
  const [mapError, setMapError] = useState<string | null>(null);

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
        removeProtocol = () => maplibre.removeProtocol("pmtiles");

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
        });
        mapRef.current = map;
        map.addControl(new maplibre.NavigationControl({ showCompass: false }), "top-right");
        map.addControl(new maplibre.AttributionControl({ compact: true }), "bottom-right");

        map.once("style.load", () => {
          if (cancelled) return;

          map.addSource("fylker", { type: "vector", url: `pmtiles://${mapData.fylker}` });
          map.addSource("kommuner", { type: "vector", url: `pmtiles://${mapData.kommuner}` });
          map.addSource("elvenett", { type: "vector", url: `pmtiles://${mapData.elvenett}` });
          map.addSource("hovedelv", { type: "vector", url: `pmtiles://${mapData.hovedelv}` });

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

          map.fitBounds(norwayBounds, { padding: 28, duration: 0 });
          setIsReady(true);
        });

      } catch (error) {
        if (!cancelled) setMapError(error instanceof Error ? error.message : "Unexpected map setup error.");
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
            <h2 className="card-title text-base">Norway rivers and regions</h2>
            <p className="text-sm text-base-content/60">Explore river and administrative boundary layers</p>
          </div>
          <span className="badge badge-ghost badge-sm"><Layers aria-hidden="true" size={12} /> Map layers</span>
        </div>

        <div className="flex flex-wrap gap-2" aria-label="Map layers">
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

        <div className="relative isolate h-112 overflow-hidden rounded-box border border-base-300 bg-base-200 sm:h-144">
          <div aria-label="Interactive map of Norway" className="h-full w-full" ref={containerRef} role="application" />
          {!isReady && !mapError && <div className="absolute inset-0 grid place-items-center bg-base-200/80 text-sm text-base-content/60">Loading map…</div>}
          {mapError && <div className="alert alert-error alert-soft absolute bottom-3 left-3 right-3 z-10 text-sm">Map could not be initialized: {mapError}</div>}
        </div>

        <p className="text-xs text-base-content/60">Base map: <a className="link link-hover" href="https://www.kartverket.no/" rel="noreferrer" target="_blank">© Kartverket</a> · River layers: NVE · boundaries: NINA DMS. Sample records have no coordinates, so no sample points are shown.</p>
      </div>
    </article>
  );
}
