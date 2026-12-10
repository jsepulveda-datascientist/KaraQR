import { fakeAsync, TestBed, tick } from '@angular/core/testing';
import { ActivatedRoute, convertToParamMap } from '@angular/router';
import { of } from 'rxjs';
import type { QueueEntry } from '../../core/interfaces';
import { QueueService } from '../../core/services/queue.service';
import { ReactionsService } from '../../core/services/reactions.service';
import { TenantService } from '../../core/services/tenant.service';
import { UrlService } from '../../core/services/url.service';
import { QueueComponent } from './queue.component';

describe('QueueComponent: video del turno activo', () => {
  it('reemplaza el video al editar su enlace sin cambiar de turno', fakeAsync(() => {
    let entry: QueueEntry = {
      id: '8a7728cb-8c2c-4d9e-b6ee-235374a59191',
      tenant_id: 'local-a',
      name: 'Cantante',
      title_raw: 'Artista - Canción',
      youtube_url: 'https://youtu.be/abcdefghijk',
      status: 'performing',
      created_at: '2026-01-01T00:00:00Z'
    };
    const destroyPlayer = jasmine.createSpy('destroy');
    const player = jasmine.createSpy('YT.Player').and.callFake(function (mount: HTMLElement) {
      // La API de YouTube reemplaza el contenedor del reproductor por un iframe.
      const iframe = document.createElement('iframe');
      mount.replaceWith(iframe);
      return {
        destroy: () => {
          iframe.remove();
          destroyPlayer();
        }
      };
    });
    const originalYT = Object.getOwnPropertyDescriptor(window, 'YT');
    Object.defineProperty(window, 'YT', { configurable: true, value: { Player: player } });

    TestBed.configureTestingModule({
      imports: [QueueComponent],
      providers: [
        { provide: ActivatedRoute, useValue: { paramMap: of(convertToParamMap({ tenantId: 'local-a' })) } },
        { provide: QueueService, useValue: { list: () => of({ data: [entry], total: 1 }) } },
        { provide: TenantService, useValue: { getTenant: () => of(null) } },
        { provide: UrlService, useValue: { buildJoinUrl: () => '/join?tenant=local-a' } },
        { provide: ReactionsService, useValue: { connection$: of(false) } }
      ]
    }).overrideComponent(QueueComponent, {
      set: {
        imports: [],
        template: '@if (presentationMode) { <div id="presentation-youtube-player"></div> }'
      }
    });
    const fixture = TestBed.createComponent(QueueComponent);
    try {
      fixture.detectChanges();
      tick(500);
      expect(player.calls.mostRecent().args[1].videoId).toBe('abcdefghijk');

      entry = { ...entry, title_raw: 'Artista - Canción corregida', youtube_url: 'https://youtu.be/lmnopqrstuv' };
      tick(5000);
      expect(player.calls.mostRecent().args[1].videoId).toBe('lmnopqrstuv');
      expect(player).toHaveBeenCalledTimes(2);
      expect(destroyPlayer).toHaveBeenCalledTimes(1);
      expect(fixture.componentInstance.current()).toEqual(entry);

      tick(5000);
      expect(player).toHaveBeenCalledTimes(2);
    } finally {
      fixture.destroy();
      if (originalYT) Object.defineProperty(window, 'YT', originalYT);
      else Reflect.deleteProperty(window, 'YT');
    }
  }));
});
