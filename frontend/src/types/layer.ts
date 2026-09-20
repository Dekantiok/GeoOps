export interface Layer {
  id: number;
  project: number;
  project_detail: {
    id: number;
    name: string;
    project_code: string;
  };
  name: string;
  description: string;
  layer_type: string;
  layer_type_display: string;
  geometry_type: string;
  geometry_type_display: string;
  source: string;
  crs: string;
  feature_count: number;
  visible: boolean;
  opacity: number;
  style_configuration: Record<string, unknown>;
  created_at: string;
  updated_at: string;
}

export interface LayerFeature {
  id: number;
  type: "Feature";
  geometry: {
    type:
      | "Point"
      | "LineString"
      | "Polygon"
      | "MultiPoint"
      | "MultiLineString"
      | "MultiPolygon";
    coordinates: unknown;
  };
  properties: Record<string, unknown>;
}

export interface LayerFeatureCollection {
  type: "FeatureCollection";
  features: LayerFeature[];
}
