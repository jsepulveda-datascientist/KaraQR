import type { Database } from '../interfaces/database.interface';

export type Tenant = Database['public']['Tables']['tenants']['Row'];

export interface CreateTenantRequest {
  id: string;
  display_name: string;
  primary_hex?: string | null;
  accent_hex?: string | null;
  logo_url?: string | null;
}

export interface UpdateTenantRequest {
  display_name?: string;
  primary_hex?: string | null;
  accent_hex?: string | null;
  logo_url?: string | null;
  queue_open?: boolean;
}

export interface TenantStats {
  total_entries: number;
  active_entries: number;
  completed_today: number;
  last_activity: string;
}
