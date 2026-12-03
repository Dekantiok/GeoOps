import { useEffect, useRef } from "react";
import OlMap from "ol/Map";
import View from "ol/View";
import TileLayer from "ol/layer/Tile";
import VectorLayer from "ol/layer/Vector";
import VectorSource from "ol/source/Vector";
import Feature from "ol/Feature";
import Point from "ol/geom/Point";
import LineString from "ol/geom/LineString";
import Polygon from "ol/geom/Polygon";
import Draw from "ol/interaction/Draw";
import GeoJSON from "ol/format/GeoJSON";
import { fromLonLat, toLonLat } from "ol/proj";
import type { FeatureLike } from "ol/Feature";
import { Circle as CircleStyle, Fill, Stroke, Style } from "ol/style";

import { useGeoOpsStore } from "../../app/store";
import { LAYER_IDS, layerKey } from "../layers/types";
import { fetchLayerFeatures } from "../../services/api";
import type { ControlPointCollection } from "../../types/api";
import { createBasemapLayer } from "./basemaps";
import {
  BASE_POINT_STYLE,
  SELECTED_POINT_STYLE,
  SKETCH_POINT_STYLE,
  importedLayerStyle,
  assetStyle,
} from "./styles";
import {
  toUTM32N,
  lengthMeters,
  areaSquareMeters,
  formatDistance,
  formatArea,
} from "./measurement";

const ABUJA_CENTER = fromLonLat([7.4913, 9.0579]);

const MEASURE_STYLE = new Style({
  fill: new Fill({ color: "rgba(37, 99, 235, 0.15)" }),
  stroke: new Stroke({ color: "#2563eb", width: 2, lineDash: [6, 4] }),
  image: new CircleStyle({
    radius: 5,
    fill: new Fill({ color: "#2563eb" }),
    stroke: new Stroke({ color: "#ffffff", width: 2 }),
  }),
});

const GEOJSON_READER = new GeoJSON({
  dataProjection: "EPSG:4326",
  featureProjection: "EPSG:3857",
});

function coordsOfGeometry(geom: LineString | Polygon): number[][] {
  if (geom instanceof Polygon) {
    return geom.getCoordinates()[0];
  }
  return geom.getCoordinates();
}

export default function MapView({
  collection,
}: {
  collection: ControlPointCollection;
}) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<OlMap | null>(null);
  const sourceRef = useRef<VectorSource | null>(null);
  const vectorLayerRef = useRef<VectorLayer<VectorSource> | null>(null);
  const basemapLayerRef = useRef<TileLayer | null>(null);

  const measureSourceRef = useRef<VectorSource | null>(null);
  const measureLayerRef = useRef<VectorLayer<VectorSource> | null>(null);
  const sketchSourceRef = useRef<VectorSource | null>(null);
  const sketchLayerRef = useRef<VectorLayer<VectorSource> | null>(null);
  const drawInteractionRef = useRef<Draw | null>(null);
  const assetsLayerRef = useRef<VectorLayer<VectorSource> | null>(null);

  // Imported layers: one OL layer per API layer id, plus a features cache.
  const importedOlLayersRef = useRef<Map<number, VectorLayer<VectorSource>>>(
    new Map(),
  );

  const token = useGeoOpsStore((s) => s.token);
  const setCursorLngLat = useGeoOpsStore((s) => s.setCursorLngLat);
  const setZoom = useGeoOpsStore((s) => s.setZoom);
  const controlPointsLayer = useGeoOpsStore(
    (s) => s.layers[LAYER_IDS.CONTROL_POINTS],
  );
  const assetsLayerState = useGeoOpsStore((s) => s.layers[LAYER_IDS.ASSETS]);
  const basemap = useGeoOpsStore((s) => s.basemap);
  const selectedFeature = useGeoOpsStore((s) => s.selectedFeature);
  const selectFeature = useGeoOpsStore((s) => s.selectFeature);
  const activeTool = useGeoOpsStore((s) => s.activeTool);
  const setMeasurementReadout = useGeoOpsStore((s) => s.setMeasurementReadout);
  const setPendingAssetCoordinates = useGeoOpsStore((s) => s.setPendingAssetCoordinates);
  const importedLayers = useGeoOpsStore((s) => s.importedLayers);
  const assets = useGeoOpsStore((s) => s.assets);

  // ------------------------------------------------------------------
  // Create the map once.
  // ------------------------------------------------------------------
  useEffect(() => {
    if (!containerRef.current) return;

    const source = new VectorSource();
    sourceRef.current = source;

    const vectorLayer = new VectorLayer({
      source,
      style: (feature: FeatureLike) => {
        const selectedId = useGeoOpsStore.getState().selectedFeature?.id ?? null;
        return feature.getId() === selectedId
          ? SELECTED_POINT_STYLE
          : BASE_POINT_STYLE;
      },
    });
    vectorLayerRef.current = vectorLayer;

    const measureSource = new VectorSource();
    measureSourceRef.current = measureSource;
    const measureLayer = new VectorLayer({
      source: measureSource,
      style: MEASURE_STYLE,
    });
    measureLayerRef.current = measureLayer;

    const sketchSource = new VectorSource();
    sketchSourceRef.current = sketchSource;
    const sketchLayer = new VectorLayer({
      source: sketchSource,
      style: SKETCH_POINT_STYLE,
    });
    sketchLayerRef.current = sketchLayer;

    const assetsSource = new VectorSource();
    const assetsLayer = new VectorLayer({
      source: assetsSource,
      style: (feature: FeatureLike) => {
        const condition =
          (feature.get("condition") as string | undefined) ?? "good";
        return assetStyle(condition)(feature);
      },
    });
    assetsLayerRef.current = assetsLayer;

    const initialBasemap = createBasemapLayer(
      useGeoOpsStore.getState().basemap,
    );
    basemapLayerRef.current = initialBasemap;

    const view = new View({ center: ABUJA_CENTER, zoom: 13 });

    const map = new OlMap({
      target: containerRef.current,
      layers: [initialBasemap, assetsLayer, vectorLayer, measureLayer, sketchLayer],
      view,
    });

    mapRef.current = map;

    map.on("pointermove", (evt) => {
      if (evt.dragging) return;
      const [lng, lat] = toLonLat(evt.coordinate);
      setCursorLngLat([lng, lat]);
    });

    const clearCursor = () => setCursorLngLat(null);
    const viewport = map.getViewport();
    viewport.addEventListener("mouseleave", clearCursor);

    const reportZoom = () => {
      const z = view.getZoom();
      if (z !== undefined) setZoom(z);
    };
    view.on("change:resolution", reportZoom);
    reportZoom();

    map.on("singleclick", (evt) => {
      const tool = useGeoOpsStore.getState().activeTool;
      if (tool === "create-asset") {
        const [lng, lat] = toLonLat(evt.coordinate);
        setPendingAssetCoordinates([lng, lat]);
        return;
      }
      if (tool !== "none") return;

      let hit: FeatureLike | null = null;
      map.forEachFeatureAtPixel(evt.pixel, (feature) => {
        hit = feature;
        return true;
      });
      if (hit) {
        const f = hit as FeatureLike;
        const id = f.getId();
        if (typeof id === "number") {
          selectFeature({
            id,
            properties: (f.getProperties() ?? {}) as Record<string, unknown>,
          });
        }
      } else {
        selectFeature(null);
      }
    });

    return () => {
      viewport.removeEventListener("mouseleave", clearCursor);
      if (drawInteractionRef.current) {
        map.removeInteraction(drawInteractionRef.current);
        drawInteractionRef.current = null;
      }
      importedOlLayersRef.current.forEach((layer) => map.removeLayer(layer));
      importedOlLayersRef.current.clear();
      map.setTarget(undefined);
      mapRef.current = null;
      sourceRef.current = null;
      vectorLayerRef.current = null;
      basemapLayerRef.current = null;
      measureSourceRef.current = null;
      measureLayerRef.current = null;
      sketchSourceRef.current = null;
      sketchLayerRef.current = null;
      assetsLayerRef.current = null;
    };
  }, [setCursorLngLat, setZoom, selectFeature, setPendingAssetCoordinates]);

  // ------------------------------------------------------------------
  // Populate control point features.
  // ------------------------------------------------------------------
  useEffect(() => {
    const source = sourceRef.current;
    if (!source) return;

    source.clear();
    const features = collection.features.map((f) => {
      const feat = new Feature({
        geometry: new Point(fromLonLat(f.geometry.coordinates)),
        code: f.properties.code,
        name: f.properties.name,
        elevation: f.properties.elevation,
        horizontal_accuracy: f.properties.horizontal_accuracy,
        vertical_accuracy: f.properties.vertical_accuracy,
        description: f.properties.description,
        project_code: f.properties.project_code,
        created_by_username: f.properties.created_by_username,
        created_at: f.properties.created_at,
        updated_at: f.properties.updated_at,
      });
      feat.setId(f.id);
      return feat;
    });
    source.addFeatures(features);
  }, [collection]);

  // ------------------------------------------------------------------
  // Control point layer visibility / opacity.
  // ------------------------------------------------------------------
  useEffect(() => {
    const layer = vectorLayerRef.current;
    if (!layer) return;
    layer.setVisible(controlPointsLayer?.visible ?? true);
    layer.setOpacity(controlPointsLayer?.opacity ?? 1);
  }, [controlPointsLayer]);

  // ------------------------------------------------------------------
  // Asset layer visibility / opacity.
  // ------------------------------------------------------------------
  useEffect(() => {
    const layer = assetsLayerRef.current;
    if (!layer) return;
    layer.setVisible(assetsLayerState?.visible ?? true);
    layer.setOpacity(assetsLayerState?.opacity ?? 1);
  }, [assetsLayerState]);

  // ------------------------------------------------------------------
  // Basemap swap.
  // ------------------------------------------------------------------
  useEffect(() => {
    const map = mapRef.current;
    const oldLayer = basemapLayerRef.current;
    if (!map || !oldLayer) return;
    if (oldLayer.get("basemapId") === basemap) return;

    const newLayer = createBasemapLayer(basemap);
    newLayer.set("basemapId", basemap);

    const layers = map.getLayers();
    layers.insertAt(0, newLayer);
    layers.remove(oldLayer);

    basemapLayerRef.current = newLayer;
  }, [basemap]);

  // ------------------------------------------------------------------
  // Selection redraw.
  // ------------------------------------------------------------------
  useEffect(() => {
    vectorLayerRef.current?.changed();
  }, [selectedFeature]);

  // ------------------------------------------------------------------
  // Ensure one OL layer per imported API layer, and remove stale layers.
  // ------------------------------------------------------------------
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    const currentIds = new Set(importedLayers.map((l) => l.id));

    // Remove OL layers whose API layer is gone.
    importedOlLayersRef.current.forEach((olLayer, id) => {
      if (!currentIds.has(id)) {
        map.removeLayer(olLayer);
        importedOlLayersRef.current.delete(id);
      }
    });

    // Add OL layers for new API layers.
    importedLayers.forEach((apiLayer) => {
      if (importedOlLayersRef.current.has(apiLayer.id)) return;
      const source = new VectorSource();
      const olLayer = new VectorLayer({
        source,
        style: importedLayerStyle(apiLayer.id),
      });
      map.addLayer(olLayer);
      importedOlLayersRef.current.set(apiLayer.id, olLayer);
    });
  }, [importedLayers]);

  // ------------------------------------------------------------------
  // Fetch features for visible imported layers and populate their sources.
  // ------------------------------------------------------------------
  useEffect(() => {
    if (!token) return;

    importedLayers.forEach((apiLayer) => {
      const olLayer = importedOlLayersRef.current.get(apiLayer.id);
      if (!olLayer) return;
      const source = olLayer.getSource();
      if (!source) return;
      // If the source already has features, this layer has been loaded
      // during this mount. Skip the fetch.
      if (source.getFeatures().length > 0) return;

      fetchLayerFeatures(token, apiLayer.id)
        .then((fc) => {
          const currentLayer = importedOlLayersRef.current.get(apiLayer.id);
          if (!currentLayer) return;
          const currentSource = currentLayer.getSource();
          if (!currentSource) return;
          if (currentSource.getFeatures().length > 0) return;
          const features = GEOJSON_READER.readFeatures(fc) as Feature[];
          currentSource.addFeatures(features);
        })
        .catch(() => {
          // No cache to clear; a future render will retry.
        });
    });
  }, [importedLayers, token]);

  // ------------------------------------------------------------------
  // Apply visibility and opacity to imported OL layers.
  // ------------------------------------------------------------------
  const layerStateSignature = useGeoOpsStore((s) =>
    JSON.stringify(s.layers),
  );

  useEffect(() => {
    importedLayers.forEach((apiLayer) => {
      const olLayer = importedOlLayersRef.current.get(apiLayer.id);
      if (!olLayer) return;
      const key = layerKey(apiLayer.id);
      const state = useGeoOpsStore.getState().layers[key];
      olLayer.setVisible(state?.visible ?? true);
      olLayer.setOpacity(state?.opacity ?? 1);
    });
  }, [importedLayers, layerStateSignature]);

  // ------------------------------------------------------------------
  // Populate the asset layer from the store.
  // ------------------------------------------------------------------
  useEffect(() => {
    const layer = assetsLayerRef.current;
    if (!layer) return;
    const source = layer.getSource();
    if (!source) return;

    source.clear();
    if (!assets) return;

    const features = new GeoJSON({
      dataProjection: "EPSG:4326",
      featureProjection: "EPSG:3857",
    }).readFeatures(assets) as Feature[];
    features.forEach((f, idx) => {
      const src = assets.features[idx];
      f.setProperties({ ...f.getProperties(), condition: src.properties.condition });
    });
    source.addFeatures(features);
  }, [assets]);

  // ------------------------------------------------------------------
  // Draw interaction for measurement and sketch tools.
  // ------------------------------------------------------------------
  useEffect(() => {
    const map = mapRef.current;
    const measureSource = measureSourceRef.current;
    const sketchSource = sketchSourceRef.current;
    if (!map || !measureSource || !sketchSource) return;

    if (drawInteractionRef.current) {
      map.removeInteraction(drawInteractionRef.current);
      drawInteractionRef.current = null;
    }
    measureSource.clear();
    sketchSource.clear();
    setMeasurementReadout(null);

    if (activeTool === "none" || activeTool === "create-asset") return;

    const type =
      activeTool === "measure-distance"
        ? "LineString"
        : activeTool === "measure-area"
          ? "Polygon"
          : "Point";

    const targetSource =
      activeTool === "draw-point" ? sketchSource : measureSource;

    const draw = new Draw({ source: targetSource, type });
    drawInteractionRef.current = draw;
    map.addInteraction(draw);

    if (activeTool === "measure-distance" || activeTool === "measure-area") {
      const updateReadout = (geom: LineString | Polygon | null) => {
        if (!geom) {
          setMeasurementReadout(null);
          return;
        }
        const utm = toUTM32N(coordsOfGeometry(geom));
        if (activeTool === "measure-distance") {
          setMeasurementReadout(formatDistance(lengthMeters(utm)));
        } else {
          setMeasurementReadout(formatArea(areaSquareMeters(utm)));
        }
      };

      draw.on("drawstart", (evt) => {
        updateReadout(evt.feature.getGeometry() as LineString | Polygon);
      });

      draw.on("drawend", (evt) => {
        updateReadout(evt.feature.getGeometry() as LineString | Polygon);
      });
    }

    return () => {
      if (drawInteractionRef.current) {
        map.removeInteraction(drawInteractionRef.current);
        drawInteractionRef.current = null;
      }
      setMeasurementReadout(null);
    };
  }, [activeTool, setMeasurementReadout]);

  // ------------------------------------------------------------------
  // Live measurement readout.
  // ------------------------------------------------------------------
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    const handlePointerMove = () => {
      const draw = drawInteractionRef.current;
      if (!draw) return;
      const tool = useGeoOpsStore.getState().activeTool;
      if (tool !== "measure-distance" && tool !== "measure-area") return;
      const source = measureSourceRef.current;
      if (!source) return;
      const features = source.getFeatures();
      const last = features[features.length - 1];
      if (!last) return;
      const geom = last.getGeometry();
      if (!geom) return;
      const utm = toUTM32N(coordsOfGeometry(geom as LineString | Polygon));
      if (tool === "measure-distance") {
        setMeasurementReadout(formatDistance(lengthMeters(utm)));
      } else {
        setMeasurementReadout(formatArea(areaSquareMeters(utm)));
      }
    };

    map.on("pointermove", handlePointerMove);
    return () => {
      map.un("pointermove", handlePointerMove);
    };
  }, [setMeasurementReadout]);

  return <div ref={containerRef} className="map" />;
}
