import { Injectable } from '@angular/core';
import { createClient } from '@supabase/supabase-js';
import { environment } from '../../../environments/environment';
import type { Database } from '../interfaces/database.interface';

@Injectable({ providedIn: 'root' })
export class TenantAuthService {
  // Remote y Player conservan su cliente actual. El portal tiene su propia sesión.
  private readonly client = createClient<Database>(environment.supabaseUrl, environment.supabaseAnonKey, {
    auth: {
      storageKey: 'karaqr-tenant-auth',
      persistSession: true,
      autoRefreshToken: true,
      flowType: 'pkce',
      detectSessionInUrl: false
    }
  });

  readonly auth = this.client.auth;

  async loadTenant() {
    const { data: account, error: accountError } = await this.client
      .from('tenant_accounts')
      .select('tenant_id')
      .maybeSingle();
    if (accountError) throw accountError;
    if (!account) return null;

    const { data: tenant, error: tenantError } = await this.client
      .from('tenants')
      .select('id, display_name, queue_open')
      .eq('id', account.tenant_id)
      .single();
    if (tenantError) throw tenantError;
    return tenant;
  }
}
