export interface Project {
  id: number;
  organization: string;
  organization_detail: {
    id: number;
    name: string;
    slug: string;
  };
  name: string;
  description: string;
  project_code: string;
  default_crs: string;
  status: string;
  status_display: string;
  created_by: number | null;
  created_by_username: string | null;
  created_at: string;
  updated_at: string;
}
