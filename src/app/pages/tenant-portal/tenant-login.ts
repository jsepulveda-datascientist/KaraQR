import { Component, OnInit, inject, signal } from '@angular/core';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { ButtonModule } from 'primeng/button';
import { TenantAuthService } from '../../core/services/tenant-auth.service';

@Component({
  imports: [RouterLink, ButtonModule],
  template: `
    <main class="grid min-h-screen place-items-center bg-surface-50 px-4 py-8 dark:bg-surface-950">
      <section class="w-full max-w-md rounded-2xl border border-surface bg-surface-0 p-6 shadow-sm dark:bg-surface-900 sm:p-8">
        <a routerLink="/" class="inline-flex items-center gap-2 font-bold text-primary">
          <i class="pi pi-microphone" aria-hidden="true"></i>
          KaraQR
        </a>
        <h1 class="mt-4 text-2xl font-bold">Iniciar sesión</h1>
        <p class="mb-6 text-muted-color">Usa la cuenta de Google vinculada a tu local.</p>

        @if (message()) {
          <p role="alert" class="mb-4 text-red-700 dark:text-red-300">{{ message() }}</p>
        }
        <p-button label="Continuar con Google" icon="pi pi-google"
          [fluid]="true" [loading]="busy()" [disabled]="busy()" (onClick)="signInWithGoogle()" />
      </section>
    </main>
  `
})
export class TenantLogin implements OnInit {
  private readonly auth = inject(TenantAuthService).auth;
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);

  readonly busy = signal(true);
  readonly message = signal('');

  async ngOnInit(): Promise<void> {
    const params = this.route.snapshot.queryParamMap;
    const fragment = new URLSearchParams(this.route.snapshot.fragment ?? '');
    const code = params.get('code');
    try {
      if (params.has('error') || params.has('error_code') || fragment.has('error')) {
        throw new Error('Google devolvió un error de autorización');
      }
      if (code) {
        const { error } = await this.auth.exchangeCodeForSession(code);
        if (error) throw error;
        await this.router.navigateByUrl('/cliente', { replaceUrl: true });
        return;
      }

      const { data } = await this.auth.getSession();
      if (data.session) await this.router.navigateByUrl('/cliente', { replaceUrl: true });
    } catch {
      this.message.set('No se pudo completar el inicio de sesión con Google. Vuelve a intentarlo.');
      await this.router.navigateByUrl('/cliente/login', { replaceUrl: true });
    } finally {
      this.busy.set(false);
    }
  }

  async signInWithGoogle(): Promise<void> {
    if (this.busy()) return;

    this.busy.set(true);
    this.message.set('');
    try {
      const { data, error } = await this.auth.signInWithOAuth({
        provider: 'google',
        options: {
          redirectTo: new URL('/cliente/login', window.location.origin).href,
          skipBrowserRedirect: true,
          queryParams: { prompt: 'select_account' }
        }
      });
      if (error || !data.url) throw error ?? new Error('Supabase no devolvió la URL de autorización');
      window.location.assign(data.url);
    } catch {
      this.message.set('No se pudo abrir el inicio de sesión con Google. Vuelve a intentarlo.');
      this.busy.set(false);
    }
  }
}
