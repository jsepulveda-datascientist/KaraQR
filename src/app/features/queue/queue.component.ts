import { Component, OnInit, OnDestroy, ChangeDetectorRef } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ActivatedRoute, Router, RouterModule } from '@angular/router';
import { Subject, of, timer } from 'rxjs';
import { distinctUntilChanged, exhaustMap, map, switchMap, takeUntil } from 'rxjs/operators';

// PrimeNG Imports
import { TagModule } from 'primeng/tag';
import { CardModule } from 'primeng/card';
import { ButtonModule } from 'primeng/button';
import { DividerModule } from 'primeng/divider';

// QR Code
import { QRCodeComponent } from 'angularx-qrcode';

// Reactions Component
import { ReactionsDisplayComponent } from './reactions-display/reactions-display.component';

// Services
import { QueueService } from '../../core/services/queue.service';
import { TenantService } from '../../core/services/tenant.service';
import { UrlService } from '../../core/services/url.service';
import { ReactionsService } from '../../core/services/reactions.service';
import { QueueEntry } from '../../core/interfaces';
import { Tenant } from '../../core/models/tenant.model';

@Component({
  selector: 'app-queue',
  standalone: true,
  imports: [
    CommonModule,
    RouterModule,
    TagModule,
    CardModule,
    ButtonModule,
    DividerModule,
    QRCodeComponent,
    ReactionsDisplayComponent
  ],
  templateUrl: './queue.component.html',
  styleUrls: ['./queue.component.scss']
})
export class QueueComponent implements OnInit, OnDestroy {
  private destroy$ = new Subject<void>();
  private readonly tenantChanged$ = new Subject<void>();
  private playerTimeout?: ReturnType<typeof setTimeout>;
  private currentVideoId: string | null = null;
  private presentationPlayer: any = null; // Only keep presentation overlay player

  // Component properties
  tenantId: string = '';
  tenantData?: Tenant;
  entries: QueueEntry[] = [];
  performingEntry: QueueEntry | null = null;
  now: Date = new Date();
  joinUrl: string = '';
  presentationMode = false; // Control for presentation overlay

  // Observables públicos
  public isReactionsConnected$: any;

  constructor(
    private route: ActivatedRoute,
    private router: Router,
    private queueService: QueueService,
    private tenantService: TenantService,
    private urlService: UrlService,
    private reactionsService: ReactionsService,
    private cdr: ChangeDetectorRef
  ) {
    // Inicializar observable después de que reactionsService esté disponible
    this.isReactionsConnected$ = this.reactionsService.connection$;
  }

  ngOnInit(): void {
    this.loadYouTubeAPI();
    timer(0, 30000).pipe(takeUntil(this.destroy$)).subscribe(() => {
      this.now = new Date();
    });

    this.route.paramMap.pipe(
      map(params => params.get('tenantId') ?? ''),
      distinctUntilChanged(),
      switchMap(tenantId => {
        this.tenantChanged$.next();
        this.tenantId = tenantId;
        this.tenantData = undefined;
        this.entries = [];
        this.updateCurrentPerformer();
        this.joinUrl = tenantId ? this.urlService.buildJoinUrl(tenantId) : '';

        if (!tenantId) {
          void this.router.navigate(['/']);
          return of([]);
        }

        this.tenantService.getTenant(tenantId)
          .pipe(takeUntil(this.tenantChanged$))
          .subscribe({
            next: tenant => { this.tenantData = tenant || undefined; },
            error: error => console.error('Error al cargar el local:', error)
          });

        return timer(0, 5000).pipe(
          exhaustMap(() => this.queueService.list(tenantId)),
          map(response => response.data)
        );
      }),
      takeUntil(this.destroy$)
    ).subscribe(entries => {
      this.entries = entries;
      this.updateCurrentPerformer();
    });
  }

  ngOnDestroy(): void {
    this.destroy$.next();
    this.destroy$.complete();
    this.tenantChanged$.next();
    this.tenantChanged$.complete();
    this.destroyPresentationPlayer();
  }

  private updateCurrentPerformer(): void {
    const entry = this.entries.find(item => item.status === 'performing') ?? null;
    const videoId = entry
      ? this.extractYouTubeId(entry.youtube_url) ?? this.extractYouTubeId(entry.title_raw)
      : null;
    const changed = entry?.id !== this.performingEntry?.id || videoId !== this.currentVideoId;
    this.performingEntry = entry;
    if (!changed) return;

    this.destroyPresentationPlayer();
    this.currentVideoId = videoId;
    this.presentationMode = videoId !== null;
    this.cdr.detectChanges();
    if (videoId) this.schedulePlayer(500);
  }

  // Computed properties
  current() {
    return this.performingEntry;
  }

  called() {
    return this.entries.find(entry => entry.status === 'called') || null;
  }

  next() {
    return this.entries
      .filter(entry => entry.status === 'waiting')
      .sort((a, b) => {
        const aTime = new Date(a.created_at || 0).getTime();
        const bTime = new Date(b.created_at || 0).getTime();
        return aTime - bTime;
      });
  }

  // YouTube API and Player Management
  private loadYouTubeAPI(): void {
    console.log('🔧 Loading YouTube IFrame API...');
    
    if (typeof window !== 'undefined' && !(window as any).YT) {
      const script = document.createElement('script');
      script.src = 'https://www.youtube.com/iframe_api';
      script.async = true;
      document.head.appendChild(script);

      (window as any).onYouTubeIframeAPIReady = () => {
        console.log('✅ YouTube API Ready!');
      };
    } else if ((window as any).YT) {
      console.log('✅ YouTube API already loaded');
    }
  }

  private createPresentationPlayer(): void {
    if (!this.currentVideoId) {
      console.log('❌ No video ID available for player');
      return;
    }

    console.log('🎬 Creating presentation player for video ID:', this.currentVideoId);
    this.destroyPresentationPlayer();

    const host = document.getElementById('presentation-youtube-player');
    if (!host) {
      console.error('❌ Player element not found in DOM');
      return;
    }

    console.log('✅ Player element found, checking YouTube API...');

    if (typeof window !== 'undefined' && (window as any).YT && (window as any).YT.Player) {
      console.log('✅ YouTube API ready, creating player...');
      try {
        const mount = document.createElement('div');
        host.replaceChildren(mount);
        this.presentationPlayer = new (window as any).YT.Player(mount, {
          videoId: this.currentVideoId,
          width: '100%',
          height: '100%',
          playerVars: {
            autoplay: 1,
            controls: 1,
            rel: 0,
            modestbranding: 1,
            iv_load_policy: 3
          },
          events: {
            onReady: (event: any) => {
              console.log('🎉 Presentation YouTube player ready!');
              event.target.playVideo();
            },
            onError: (event: any) => {
              console.error('❌ Presentation YouTube player error:', event.data);
            }
          }
        });
      } catch (error) {
        console.error('❌ Error creating YouTube player:', error);
      }
    } else {
      console.log('⏳ YouTube API not ready yet, retrying in 1 second...');
      this.schedulePlayer(1000);
    }
  }

  private schedulePlayer(delay: number): void {
    clearTimeout(this.playerTimeout);
    this.playerTimeout = setTimeout(() => {
      this.playerTimeout = undefined;
      this.createPresentationPlayer();
    }, delay);
  }

  private destroyPresentationPlayer(): void {
    clearTimeout(this.playerTimeout);
    this.playerTimeout = undefined;
    if (this.presentationPlayer) {
      try {
        this.presentationPlayer.destroy();
      } catch (error) {
        console.warn('Error destroying presentation player:', error);
      }
      this.presentationPlayer = null;
    }
  }

  // Public methods for YouTube functionality
  extractYouTubeId(text: string | null | undefined): string | null {
    if (!text) return null;
    
    console.log('🔍 Checking for YouTube URL in:', text);
    
    // Only extract YouTube IDs from actual URLs - respect user's song choice
    const patterns = [
      /(?:https?:\/\/)?(?:www\.)?youtu\.be\/([a-zA-Z0-9_-]{11})/,
      /(?:https?:\/\/)?(?:www\.)?youtube\.com\/watch\?v=([a-zA-Z0-9_-]{11})/,
      /(?:https?:\/\/)?(?:www\.)?youtube\.com\/embed\/([a-zA-Z0-9_-]{11})/
    ];
    
    for (const pattern of patterns) {
      const match = text.match(pattern);
      if (match) {
        console.log('✅ YouTube ID found from URL:', match[1]);
        return match[1];
      }
    }
    
    console.log('ℹ️ No YouTube URL found - respecting user song choice');
    return null;
  }

  parseTitle(title: string | undefined): { artist?: string; title: string } {
    if (!title) return { title: '' };

    const separators = [' - ', ' by ', ' | '];
    for (const separator of separators) {
      const parts = title.split(separator);
      if (parts.length >= 2) {
        const artist = parts[0].trim();
        const songTitle = parts.slice(1).join(separator).trim();
        return {
          artist: artist,
          title: songTitle
        };
      }
    }

    return { title: title.trim() };
  }

  // Utility methods
  onImageError(event: any): void {
    event.target.src = '/layout/images/logo/logo.png';
  }
}
