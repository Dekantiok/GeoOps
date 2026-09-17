export interface ControlPointProperties {
  project: number;
  project_code: string;
  name: string;
  code: string;
  elevation: number | null;
  horizontal_accuracy: number | null;
  vertical_accuracy: number | null;
  description: string;
  created_by: number | null;
  created_by_username: string | null;
  created_at: string;
  updated_at: string;
}

export interface ControlPointFeature {
  type: "Feature";
  id: number;
  geometry: {
    type: "Point";
    coordinates: [number, number];
  };
  properties: ControlPointProperties;
}

export interface ControlPointCollection {
  type: "FeatureCollection";
  features: ControlPointFeature[];
}
