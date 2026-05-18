export interface GridPoint {
  lat: number;
  lng: number;
  label?: string;
  active: boolean;
  rank?: number | string | null; // Added for visualization
}

export interface Grid {
  id: string;
  name: string;
  keywords: string[];
  radius_meters: number;
  grid_size: number;
  center_lat: number;
  center_lng: number;
  points: GridPoint[];
  settings: Record<string, unknown>;
  created_at?: string;
  updated_at?: string;
}

export interface RankingItem {
  position: number;
  business_name: string;
  review_score?: number;
  review_count?: number;
  category?: string;
  additional_categories?: string[];
  category_ids?: string[];
  url?: string;
  website?: string;
  place_id?: string;
  cid?: string;
  address?: string;
  address_info?: Record<string, string | null>;
  phone?: string;
  total_photos?: number;
  is_claimed?: boolean;
  work_hours?: Record<string, unknown>;
  latitude?: number;
  longitude?: number;
  feature_id?: string;
  main_image?: string;
  is_target_business?: boolean;
}

export interface ScanResult {
  id: string;
  scan_id: string;
  point_index: number;
  lat: number;
  lng: number;
  keyword: string;
  rankings: RankingItem[];
  created_at?: string;
}

export type ScanStatus = 'pending' | 'processing' | 'completed' | 'failed';

export interface Scan {
  id: string;
  grid_id: string;
  status: ScanStatus;
  started_at?: string;
  completed_at?: string;
  visibility_score?: number;
  error_message?: string;
}
