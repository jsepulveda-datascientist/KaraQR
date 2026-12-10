import { Component, DestroyRef, OnInit, inject, signal } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { SafeUrl } from '@angular/platform-browser';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { QRCodeComponent } from 'angularx-qrcode';
import { MenuItem } from 'primeng/api';
import { ButtonModule } from 'primeng/button';
import { MenuModule } from 'primeng/menu';
import { map } from 'rxjs';
import { TenantAuthService } from '../../core/services/tenant-auth.service';
import { UrlService } from '../../core/services/url.service';

@Component({
  imports: [RouterLink, QRCodeComponent, ButtonModule, MenuModule],
  styleUrl: './tenant-home.scss',
  template: `
    <div class="portal">
      <header class="portal-header print:hidden">
        <a routerLink="/cliente" class="portal-brand">
          <span class="portal-brand-icon">
            <i class="pi pi-microphone" aria-hidden="true"></i>
          </span>
          KaraQR
        </a>
        <button pButton type="button" severity="secondary" variant="text"
          class="portal-session" [disabled]="signingOut()"
          [attr.aria-label]="sessionEmail() ? 'Menú de sesión de ' + sessionEmail() : 'Menú de sesión'"
          (click)="sessionMenu.toggle($event)">
          <i class="pi pi-user" aria-hidden="true"></i>
          <span class="portal-session-label">{{ sessionEmail() || 'Mi sesión' }}</span>
          <i class="pi pi-angle-down" aria-hidden="true"></i>
        </button>
        <p-menu #sessionMenu [model]="sessionItems" [popup]="true" appendTo="body" />
      </header>

      <div class="portal-layout">
        <aside class="portal-sidebar print:hidden">
          <nav aria-label="Portal del cliente">
            <a routerLink="/cliente" [attr.aria-current]="section() === 'home' ? 'page' : null">
              <i class="pi pi-home" aria-hidden="true"></i> Inicio
            </a>
            <a routerLink="/cliente" [queryParams]="{ seccion: 'local' }"
              [attr.aria-current]="section() === 'local' ? 'page' : null">
              <i class="pi pi-building" aria-hidden="true"></i> Mi local
            </a>
          </nav>
        </aside>

        <main class="portal-main">
          @if (signOutError()) {
            <p role="alert" class="mb-4 text-red-700 dark:text-red-300 print:hidden">{{ signOutError() }}</p>
          }

          @if (tenant(); as local) {
            @if (section() === 'local') {
              <h1 class="mb-6 text-3xl font-bold">Mi local</h1>
              <dl class="portal-tenant-details">
                <div><dt>Nombre del local</dt><dd>{{ local.display_name }}</dd></div>
                <div><dt>Identificador</dt><dd>{{ local.id }}</dd></div>
                <div><dt>Estado de la fila</dt><dd>{{ local.queue_open ? 'Abierta' : 'Cerrada' }}</dd></div>
              </dl>
            } @else {
              <h1 class="mb-2 break-words text-3xl font-bold print:hidden">{{ local.display_name }}</h1>
              <p class="mb-6 text-muted-color print:hidden">Fila {{ local.queue_open ? 'abierta' : 'cerrada' }}</p>

              <nav class="mb-6 flex flex-wrap gap-3 print:hidden" aria-label="Aplicaciones de tu local">
                <a pButton routerLink="/remote" [queryParams]="{ tenant: local.id }" target="_blank" rel="noopener noreferrer">
                  <i pButtonIcon class="pi pi-sliders-h" aria-hidden="true"></i><span pButtonLabel>Remote</span>
                </a>
                <a pButton [routerLink]="['/queue', local.id]" target="_blank" rel="noopener noreferrer">
                  <i pButtonIcon class="pi pi-desktop" aria-hidden="true"></i><span pButtonLabel>Player</span>
                </a>
                <a pButton [href]="joinUrl" target="_blank" rel="noopener noreferrer">
                  <i pButtonIcon class="pi pi-mobile" aria-hidden="true"></i><span pButtonLabel>Singer</span>
                </a>
              </nav>

              <section class="rounded-2xl border border-surface bg-surface-0 p-6 dark:bg-surface-900 print:bg-white print:text-black">
                <h2 class="m-0 text-xl font-semibold print:hidden">QR para cantantes</h2>
                <h2 class="m-0 hidden text-xl font-semibold print:block">{{ local.display_name }}</h2>
                <p class="mt-2">Escanea el código para entrar a KaraQR Singer.</p>
                <qrcode [qrdata]="joinUrl" [width]="192" elementType="img"
                  alt="Código QR de acceso a KaraQR Singer" (qrCodeURL)="qrDownload.set($event)" />
                <div class="mt-4 flex flex-wrap gap-3 print:hidden">
                  @if (qrDownload(); as download) {
                    <a pButton [href]="download" [attr.download]="'karaqr-' + local.id + '.png'" [outlined]="true">
                      <i pButtonIcon class="pi pi-download" aria-hidden="true"></i><span pButtonLabel>Descargar QR</span>
                    </a>
                    <p-button label="Imprimir QR" icon="pi pi-print" [outlined]="true" (onClick)="printQr()" />
                  }
                </div>
              </section>
            }
          } @else if (loading()) {
            <p role="status">Cargando tu local…</p>
          } @else {
            <h1 class="text-2xl font-bold">Inicio de tu local</h1>
            <p role="status">{{ loadMessage() }}</p>
            @if (loadFailed()) {
              <p-button label="Reintentar" (onClick)="loadTenant()" />
            }
          }
        </main>
      </div>
    </div>
  `
})
export class TenantHome implements OnInit {
  private readonly tenantAuth = inject(TenantAuthService);
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);
  private readonly urls = inject(UrlService);
  private readonly destroyRef = inject(DestroyRef);

  readonly tenant = signal<Awaited<ReturnType<TenantAuthService['loadTenant']>>>(null);
  readonly qrDownload = signal<SafeUrl | null>(null);
  readonly loading = signal(true);
  readonly loadFailed = signal(false);
  readonly loadMessage = signal('');
  readonly signingOut = signal(false);
  readonly signOutError = signal('');
  readonly sessionEmail = signal('');
  readonly sessionItems: MenuItem[] = [
    { label: 'Cerrar sesión', icon: 'pi pi-sign-out', command: () => void this.signOut() }
  ];
  readonly section = toSignal(this.route.queryParamMap.pipe(
    map(params => params.get('seccion') === 'local' ? 'local' : 'home')
  ), { initialValue: 'home' });
  joinUrl = '';

  ngOnInit(): void {
    const { data } = this.tenantAuth.auth.onAuthStateChange((event, session) => {
      this.sessionEmail.set(session?.user.email ?? '');
      if (event === 'SIGNED_OUT') {
        this.tenant.set(null);
        void this.router.navigateByUrl('/cliente/login', { replaceUrl: true });
      }
    });
    this.destroyRef.onDestroy(() => data.subscription.unsubscribe());
    void this.loadTenant();
  }

  async loadTenant(): Promise<void> {
    this.loading.set(true);
    this.loadFailed.set(false);
    this.loadMessage.set('');
    try {
      const local = await this.tenantAuth.loadTenant();
      if (local) this.joinUrl = this.urls.buildJoinUrl(local.id);
      this.tenant.set(local);
      if (!local) this.loadMessage.set('Tu cuenta aún no está vinculada a un local. Contacta con quien administra KaraQR.');
    } catch {
      this.loadFailed.set(true);
      this.loadMessage.set('No se pudieron cargar los datos de tu local.');
    } finally {
      this.loading.set(false);
    }
  }

  async signOut(): Promise<void> {
    if (this.signingOut()) return;

    this.signingOut.set(true);
    this.signOutError.set('');
    try {
      const { error } = await this.tenantAuth.auth.signOut({ scope: 'local' });
      if (error) throw error;
    } catch {
      this.signOutError.set('No se pudo cerrar la sesión. Vuelve a intentarlo.');
    } finally {
      this.signingOut.set(false);
    }
  }

  printQr(): void {
    window.print();
  }
}
