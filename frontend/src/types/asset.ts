export type AssetType =
  | "road"
  | "bridge"
  | "drainage"
  | "building"
  | "streetlight"
  | "power_pole"
  | "water_facility"
  | "control_point"
  | "other";

export type AssetCondition = "excellent" | "good" | "fair" | "poor" | "critical";

export interface AssetPhotoSummary {
  id: string;
  image_url: string;
  caption: string;
  kind: string;
}

export interface AssetProperties {
  project: number;
  asset_type: AssetType;
  asset_code: string;
  name: string;
  description: string;
  geometry_type: string;
  condition: AssetCondition;
  owner: string;
  installation_date: string | null;
  last_inspected: string | null;
  created_by: number | null;
  created_at: string;
  updated_at: string;
  photos: AssetPhotoSummary[];
}

export interface AssetFeature {
  id: number;
  type: "Feature";
  geometry: {
    type: string;
    coordinates: unknown;
  };
  properties: AssetProperties;
}

export interface AssetCollection {
  type: "FeatureCollection";
  features: AssetFeature[];
}

export const ASSET_TYPE_LABELS: Record<AssetType, string> = {
  road: "Road",
  bridge: "Bridge",
  drainage: "Drainage",
  building: "Building",
  streetlight: "Streetlight",
  power_pole: "Power Pole",
  water_facility: "Water Facility",
  control_point: "Survey Control Point",
  other: "Other",
};

export const CONDITION_LABELS: Record<AssetCondition, string> = {
  excellent: "Excellent",
  good: "Good",
  fair: "Fair",
  poor: "Poor",
  critical: "Critical",
};

export const CONDITION_COLORS: Record<AssetCondition, string> = {
  excellent: "#16a34a",
  good: "#65a30d",
  fair: "#ca8a04",
  poor: "#ea580c",
  critical: "#dc2626",
};
