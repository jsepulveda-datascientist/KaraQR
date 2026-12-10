import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { TenantAuthService } from '../../core/services/tenant-auth.service';

export const tenantSessionGuard: CanActivateFn = async () => {
  const router = inject(Router);
  const { data, error } = await inject(TenantAuthService).auth.getSession();
  return (!error && !!data.session) || router.createUrlTree(['/cliente/login']);
};
