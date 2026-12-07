"use client";

import { useEffect, useRef, useState } from "react";
import type { GeoJSONSource, Map as MapLibreMap } from "maplibre-gl";
import type { RiverCoordinate } from "../river-locations";
import { numberFormat } from "../dashboard-data";
import { SkeletonBlock } from "./skeleton-block";

export type MapRiverLocation = RiverCoordinate & {
  river: string;
  region: string;
  samples: number;
};

type MapLibreMapViewProps = {
  locations: MapRiverLocation[];
};

const sourceId = "sample-rivers";
const layerId = "sample-river-points";
const mapStyleUrl = "https://tiles.openfreemap.org/styles/liberty";

function locationsToGeoJson(locations: MapRiverLocation[]) {
  return {
    type: "FeatureCollection" as const,
    features: locations.map((location) => ({
      type: "Feature" as const,
      properties: {
        river: location.river,
        region: location.region,
        samples: location.samples,
      },
      geometry: {
        type: "Point" as const,
        coordinates: [location.longitude, location.latitude] as [number, number],
      },
    })),
  };
}

function fitToLocations(map: MapLibreMap, locations: MapRiverLocation[], maplibre: typeof import("maplibre-gl")) {
  if (locations.length === 1) {
    const [location] = locations;
    map.easeTo({ center: [location.longitude, location.latitude], zoom: 7, duration: 450 });
    return;
  }

  if (locations.length > 1) {
    const [first, ...rest] = locations;
    const bounds = new maplibre.LngLatBounds(
      [first.longitude, first.latitude],
      [first.longitude, first.latitude],
    );
    for (const location of rest) bounds.extend([location.longitude, location.latitude]);
    map.fitBounds(bounds, { padding: 32, maxZoom: 5.5, duration: 450 });
  }
}

function createPopupContent(location: MapRiverLocation) {
  const content = document.createElement("div");
  content.className = "space-y-1 font-sans";

  const title = document.createElement("strong");
  title.className = "block text-sm font-semibold text-secondary";
  title.textContent = location.river;

  const detail = document.createElement("p");
  detail.className = "m-0 text-xs text-base-content/70";
  detail.textContent = `${location.region} · ${numberFormat.format(location.samples)} samples`;

  content.append(title, detail);
  return content;
}

export function MapLibreMapView({ locations }: MapLibreMapViewProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<MapLibreMap | null>(null);
  const maplibreRef = useRef<typeof import("maplibre-gl") | null>(null);
  const locationsRef = useRef(locations);
  const locationKeyRef = useRef("");
  const appliedLocationKeyRef = useRef("");
  const popupRef = useRef<{ remove: () => void } | null>(null);
  const [status, setStatus] = useState<"loading" | "ready" | "error">("loading");
  const locationKey = locations.map((location) => location.river).join("|");

  useEffect(() => {
    locationsRef.current = locations;
    locationKeyRef.current = locationKey;

    const map = mapRef.current;
    const source = map?.getSource(sourceId) as GeoJSONSource | undefined;
    if (map && source) {
      source.setData(locationsToGeoJson(locations));
      if (appliedLocationKeyRef.current !== locationKey && maplibreRef.current) {
        appliedLocationKeyRef.current = locationKey;
        fitToLocations(map, locations, maplibreRef.current);
      }
      popupRef.current?.remove();
      popupRef.current = null;
    }
  }, [locations, locationKey]);

  useEffect(() => {
    let disposed = false;
    let map: MapLibreMap | null = null;
    void import("maplibre-gl").then((maplibre) => {
      if (disposed || !containerRef.current) return;

      maplibreRef.current = maplibre;
      maplibre.setWorkerUrl(new URL("maplibre-gl/dist/maplibre-gl-worker.mjs", import.meta.url).toString());
      const mapInstance = new maplibre.Map({
        container: containerRef.current,
        style: mapStyleUrl,
        center: [14, 65],
        zoom: 3,
        minZoom: 2,
        maxZoom: 12,
        dragRotate: false,
      });
      map = mapInstance;
      mapInstance.scrollZoom.disable();
      mapInstance.addControl(new maplibre.NavigationControl({ showCompass: false }), "top-right");
      mapRef.current = mapInstance;

      let loaded = false;
      mapInstance.on("error", () => {
        if (!loaded && !disposed) setStatus("error");
      });

      mapInstance.once("load", () => {
        if (disposed) return;

        loaded = true;
        mapInstance.addSource(sourceId, { type: "geojson", data: locationsToGeoJson(locationsRef.current) });
        mapInstance.addLayer({
          id: layerId,
          type: "circle",
          source: sourceId,
          paint: {
            "circle-radius": 7,
            "circle-color": "#74a333",
            "circle-opacity": 0.95,
            "circle-stroke-color": "#ffffff",
            "circle-stroke-width": 2,
          },
        });
        mapInstance.on("mouseenter", layerId, () => {
          mapInstance.getCanvas().style.cursor = "pointer";
        });
        mapInstance.on("mouseleave", layerId, () => {
          mapInstance.getCanvas().style.cursor = "";
        });
        mapInstance.on("click", layerId, (event) => {
          const feature = event.features?.[0];
          const river = feature?.properties?.river;
          const location = locationsRef.current.find((entry) => entry.river === river);
          if (!location) return;

          popupRef.current?.remove();
          popupRef.current = new maplibre.Popup({ closeButton: true, closeOnClick: true, offset: 12 })
            .setLngLat([location.longitude, location.latitude])
            .setDOMContent(createPopupContent(location))
            .addTo(mapInstance);
        });

        appliedLocationKeyRef.current = locationKeyRef.current;
        fitToLocations(mapInstance, locationsRef.current, maplibre);
        setStatus("ready");
      });
    }).catch(() => {
      if (!disposed) setStatus("error");
    });

    return () => {
      disposed = true;
      popupRef.current?.remove();
      popupRef.current = null;
      map?.remove();
      mapRef.current = null;
      maplibreRef.current = null;
    };
  }, []);

  return (
    <div className="relative h-56 overflow-hidden rounded-box border border-base-300 bg-base-200 sm:h-64">
      <div className="absolute inset-0"><div ref={containerRef} className="size-full" role="region" aria-label="Interactive map of sample rivers in Norway" /></div>
      {status === "loading" && <div className="absolute inset-0 z-10" role="status"><SkeletonBlock className="size-full rounded-none" /><span className="sr-only">Loading map</span></div>}
      {status === "error" && <div className="absolute inset-0 z-10 grid place-items-center bg-base-200 p-4"><div role="alert" className="alert alert-warning alert-soft text-sm">Map tiles could not be loaded. Check your connection and reload.</div></div>}
      <span className="badge badge-ghost pointer-events-none absolute bottom-2 left-2 z-10 gap-1 bg-base-100/90 text-xs"><span className="size-2 rounded-full bg-primary" /> Approximate river locations</span>
      <ul className="sr-only" aria-label="Mapped sample rivers">
        {locations.map((location) => <li key={location.river}>{location.river}, {location.region}: {numberFormat.format(location.samples)} samples</li>)}
      </ul>
    </div>
  );
}
