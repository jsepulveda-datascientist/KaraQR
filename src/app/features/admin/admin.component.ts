import { Component, OnInit, OnDestroy } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute } from '@angular/router';
import { Subject, interval, Subscription } from 'rxjs';
import { takeUntil } from 'rxjs/operators';

// PrimeNG Imports
import { TableModule } from 'primeng/table';
import { ButtonModule } from 'primeng/button';
import { TagModule } from 'primeng/tag';
import { DialogModule } from 'primeng/dialog';
import { InputTextModule } from 'primeng/inputtext';
import { InputOtpModule } from 'primeng/inputotp';
import { ToastModule } from 'primeng/toast';
import { DividerModule } from 'primeng/divider';
import { TooltipModule } from 'primeng/tooltip';
import { ToggleSwitchModule } from 'primeng/toggleswitch';
import { MessageService } from 'primeng/api';

// Services y modelos
import { QueueService } from '../../core/services/queue.service';
import { TenantService } from '../../core/services/tenant.service';
import type { QueueEntry } from '../../core/interfaces/queue.interface';
import type { Tenant } from '../../core/models/tenant.model';
import { environment } from '../../../environments/environment';

@Component({
  selector: 'app-admin',
  standalone: true,
  imports: [
    CommonModule,
    FormsModule,
    TableModule,
    ButtonModule,
    TagModule,
    DialogModule,
    InputTextModule,
    InputOtpModule,
    ToastModule,
    DividerModule,
    TooltipModule,
    ToggleSwitchModule
  ],
  providers: [MessageService],
  templateUrl: './admin.component.html',
  styleUrl: './admin.component.scss'
})
export class AdminComponent implements OnInit, OnDestroy {
  private destroy$ = new Subject<void>();
  private readonly tenantChanged$ = new Subject<void>();
  private pollingSubscription?: Subscription;
  private stopQueueRealtime?: () => void;
  private pinTimeout?: ReturnType<typeof setTimeout>;
  private readonly handleResize = () => this.checkMobileView();
  
  // Estado
  entries: QueueEntry[] = [];
  tenantId: string = '';
  tenantData?: Tenant;
  now = new Date();
  isMobileView = false;
  
  // Control de acceso
  adminPinDialog = true;
  adminPinInput = '';
  private readonly ADMIN_PIN = '1234';
  isValidatingPin = false;
  
  // Estados de carga
  isLoadingQueue = false;
  isLoadingAction = false;

  // Estado: recepción de temas (fila abierta/cerrada)
  isQueueOpen = true;
  private lastQueueOpenValue = true;
  isSavingQueueOpen = false;

  // Dialog para editar YouTube URL
  editYoutubeDialog = false;
  selectedEntry: QueueEntry | null = null;
  youtubeUrlInput = '';

  constructor(
    private route: ActivatedRoute,
    private queueService: QueueService,
    private tenantService: TenantService,
    private messageService: MessageService
  ) {
    // Obtener tenantId
    this.tenantId = this.route.snapshot.queryParamMap.get('tenant')?.trim() || environment.defaultTenant || 'default';
  }

  ngOnInit(): void {
    console.log('AdminComponent inicializado para tenant:', this.tenantId);
    
    // Detectar cambios de viewport
    this.checkMobileView();
    window.addEventListener('resize', this.handleResize);
    
    // Verificar si ya tiene PIN guardado
    const savedPin = sessionStorage.getItem('adminPin');
    if (savedPin === this.ADMIN_PIN) {
      this.adminPinDialog = false;
      this.initializeAdmin();
    }

    this.route.queryParamMap.pipe(takeUntil(this.destroy$)).subscribe(params => {
      const tenant = params.get('tenant')?.trim() || environment.defaultTenant || 'default';
      if (tenant === this.tenantId) return;

      this.stopTenantResources();
      this.tenantId = tenant;
      this.entries = [];
      this.tenantData = undefined;
      this.lastQueueOpenValue = true;
      this.isQueueOpen = true;
      this.isLoadingQueue = false;
      this.isLoadingAction = false;
      this.isSavingQueueOpen = false;
      this.editYoutubeDialog = false;
      this.selectedEntry = null;

      if (!this.adminPinDialog) this.initializeAdmin();
    });

    // Actualizar hora cada 30 segundos
    interval(30000).pipe(
      takeUntil(this.destroy$)
    ).subscribe(() => {
      this.now = new Date();
    });
  }

  ngOnDestroy(): void {
    window.removeEventListener('resize', this.handleResize);
    clearTimeout(this.pinTimeout);
    this.stopTenantResources();
    this.tenantChanged$.complete();
    this.destroy$.next();
    this.destroy$.complete();
  }

  private stopTenantResources(): void {
    this.tenantChanged$.next();
    this.pollingSubscription?.unsubscribe();
    this.pollingSubscription = undefined;
    this.stopQueueRealtime?.();
    this.stopQueueRealtime = undefined;
  }

  /**
   * Validar PIN de administrador
   */
  validatePin(): void {
    if (this.isValidatingPin || !this.adminPinDialog) return;

    if (this.adminPinInput?.length !== 4) {
      this.messageService.add({
        severity: 'warn',
        summary: 'PIN Incompleto',
        detail: 'Por favor ingrese los 4 dígitos del PIN'
      });
      return;
    }

    this.isValidatingPin = true;
    
    // Simular validación (agregar delay para mejor UX)
    this.pinTimeout = setTimeout(() => {
      if (this.adminPinInput === this.ADMIN_PIN) {
        sessionStorage.setItem('adminPin', this.adminPinInput);
        this.adminPinDialog = false;
        this.initializeAdmin();
        this.messageService.add({
          severity: 'success',
          summary: 'Acceso Concedido',
          detail: 'Bienvenido al panel de administración',
          life: 3000
        });
      } else {
        this.messageService.add({
          severity: 'error',
          summary: 'PIN Incorrecto',
          detail: 'El PIN ingresado no es válido',
          life: 5000
        });
        this.clearPin();
      }
      this.isValidatingPin = false;
    }, 800);
  }

  /**
   * Limpiar PIN ingresado
   */
  clearPin(): void {
    this.adminPinInput = '';
  }

  /**
   * Inicializar funcionalidades de admin
   */
  private initializeAdmin(): void {
    console.log('Inicializando admin para tenant:', this.tenantId);
    
    // Cargar datos del tenant
    this.loadTenantData();
    
    // Cargar cola inicial
    this.reloadQueue();
    
    // Iniciar polling cada 4 segundos
    this.startPolling();
    
    // Suscribirse a tiempo real
    this.stopQueueRealtime = this.queueService.subscribeRealtime(this.tenantId, () => {
      console.log('Cambio en tiempo real detectado, recargando...');
      this.loadQueueData();
    });
  }

  onQueueOpenToggle(event?: any): void {
    const nextValue = typeof event?.checked === 'boolean' ? event.checked : this.isQueueOpen;

    if (nextValue === this.lastQueueOpenValue) {
      this.isQueueOpen = nextValue;
      return;
    }

    this.isQueueOpen = nextValue;
    this.isSavingQueueOpen = true;

    this.tenantService.updateTenant(this.tenantId, { queue_open: this.isQueueOpen }).pipe(takeUntil(this.tenantChanged$)).subscribe({
      next: (tenant) => {
        this.tenantData = tenant;
        this.lastQueueOpenValue = this.isQueueOpen;
        this.isSavingQueueOpen = false;

        this.messageService.add({
          severity: this.isQueueOpen ? 'success' : 'warn',
          summary: this.isQueueOpen ? 'Fila abierta' : 'Fila cerrada',
          detail: this.isQueueOpen
            ? 'Se habilitó el envío de temas a la fila'
            : 'Se deshabilitó el envío de temas a la fila',
          life: 2500
        });
      },
      error: (error) => {
        console.error('Error al actualizar queue_open:', error);
        this.isSavingQueueOpen = false;

        // Revertir estado local si falla la persistencia
        this.isQueueOpen = this.lastQueueOpenValue;

        this.messageService.add({
          severity: 'error',
          summary: 'Error',
          detail: 'No se pudo actualizar el estado de la fila',
          life: 3000
        });
      }
    });
  }

  /**
   * Iniciar polling automático
   */
  private startPolling(): void {
    this.pollingSubscription = interval(4000).pipe(
      takeUntil(this.destroy$)
    ).subscribe(() => {
      this.loadQueueData();
    });
  }

  /**
   * Cargar datos de la cola
   */
  private loadQueueData(): void {
    if (this.isLoadingQueue) return;

    console.log('Cargando datos para tenant:', this.tenantId);
    this.isLoadingQueue = true;
    this.queueService.listForTenant(this.tenantId).pipe(takeUntil(this.tenantChanged$)).subscribe({
      next: (entries) => {
        console.log('Entradas recibidas:', entries.length);
        this.entries = entries;
        this.isLoadingQueue = false;
      },
      error: (error) => {
        console.error('Error al cargar cola:', error);
        this.isLoadingQueue = false;
        this.messageService.add({
          severity: 'error',
          summary: 'Error',
          detail: 'No se pudo cargar la cola'
        });
      }
    });
  }

  /**
   * Recargar cola manualmente
   */
  reloadQueue(): void {
    this.loadQueueData();
    this.messageService.add({
      severity: 'info',
      summary: 'Recargado',
      detail: 'Cola actualizada'
    });
  }

  /**
   * Obtener el cantante actual (performing)
   */
  getCurrentPerformer(): QueueEntry | null {
    return this.entries.find(entry => entry.status === 'performing') || null;
  }

  /**
   * Obtener el artista llamado a escena
   */
  getCalledPerformer(): QueueEntry | null {
    return this.entries.find(entry => entry.status === 'called') || null;
  }

  /**
   * Verificar si se puede llamar al siguiente
   */
  canCallNext(): boolean {
    return this.entries.some(entry => entry.status === 'waiting');
  }

  /**
   * Obtiene solo la subcola en espera, ordenada por created_at
   */
  private getWaitingEntriesOrdered(): QueueEntry[] {
    return this.entries
      .filter(entry => entry.status === 'waiting')
      .slice()
      .sort((a, b) => {
        const aTime = a.created_at ? new Date(a.created_at).getTime() : 0;
        const bTime = b.created_at ? new Date(b.created_at).getTime() : 0;
        return aTime - bTime;
      });
  }

  canMoveUp(entry: QueueEntry): boolean {
    if (!entry.id || entry.status !== 'waiting') return false;

    const waitingEntries = this.getWaitingEntriesOrdered();
    const index = waitingEntries.findIndex(item => item.id === entry.id);
    return index > 0;
  }

  canMoveDown(entry: QueueEntry): boolean {
    if (!entry.id || entry.status !== 'waiting') return false;

    const waitingEntries = this.getWaitingEntriesOrdered();
    const index = waitingEntries.findIndex(item => item.id === entry.id);
    return index >= 0 && index < waitingEntries.length - 1;
  }

  moveEntry(entry: QueueEntry, direction: 'up' | 'down'): void {
    if (!entry.id || entry.status !== 'waiting') {
      return;
    }

    const canMove = direction === 'up' ? this.canMoveUp(entry) : this.canMoveDown(entry);
    if (!canMove) {
      return;
    }

    this.isLoadingAction = true;
    this.queueService.moveEntry(this.tenantId, entry.id, direction).pipe(takeUntil(this.tenantChanged$)).subscribe({
      next: (moved) => {
        this.isLoadingAction = false;

        if (!moved) {
          this.messageService.add({
            severity: 'warn',
            summary: 'Sin cambios',
            detail: 'No fue posible mover al cantante en la cola',
            life: 2000
          });
          return;
        }

        this.messageService.add({
          severity: 'success',
          summary: direction === 'up' ? 'Cantante adelantado' : 'Cantante retrasado',
          detail: `${entry.name} fue ${direction === 'up' ? 'adelantado' : 'retrasado'} en la cola`,
          life: 2000
        });

        this.loadQueueData();
      },
      error: (error) => {
        console.error('Error al reordenar cantante:', error);
        this.isLoadingAction = false;
        this.messageService.add({
          severity: 'error',
          summary: 'Error',
          detail: 'No se pudo reordenar el cantante. Verifique la función SQL en Supabase.',
          life: 3500
        });
      }
    });
  }

  /**
   * Llamar al siguiente en la cola
   */
  callNext(): void {
    if (!this.canCallNext()) {
      this.messageService.add({
        severity: 'warn',
        summary: 'No disponible',
        detail: 'No hay cantantes en espera'
      });
      return;
    }

    this.isLoadingAction = true;
    this.queueService.callNext(this.tenantId).pipe(takeUntil(this.tenantChanged$)).subscribe({
      next: () => {
        this.isLoadingAction = false;
        this.messageService.add({
          severity: 'success',
          summary: 'Siguiente llamado',
          detail: 'El siguiente cantante ha sido llamado a escena'
        });
      },
      error: (error) => {
        console.error('Error en callNext:', error);
        this.isLoadingAction = false;
        this.messageService.add({
          severity: 'error',
          summary: 'Error',
          detail: 'No se pudo llamar al siguiente cantante'
        });
      }
    });
  }

  /**
   * Alternar pausa del cantante actual
   */
  togglePause(): void {
    const current = this.getCurrentPerformer();
    if (!current) {
      this.messageService.add({
        severity: 'warn',
        summary: 'No disponible',
        detail: 'No hay cantante en escena'
      });
      return;
    }

    this.isLoadingAction = true;
    this.queueService.togglePause(this.tenantId).pipe(takeUntil(this.tenantChanged$)).subscribe({
      next: () => {
        this.isLoadingAction = false;
        const action = current.status === 'performing' ? 'pausado' : 'reanudado';
        this.messageService.add({
          severity: 'info',
          summary: 'Estado cambiado',
          detail: `El cantante ha sido ${action}`
        });
      },
      error: (error) => {
        console.error('Error en togglePause:', error);
        this.isLoadingAction = false;
        this.messageService.add({
          severity: 'error',
          summary: 'Error',
          detail: 'No se pudo cambiar el estado'
        });
      }
    });
  }

  /**
   * Marcar cantante actual como terminado
   */
  markCurrentDone(): void {
    const current = this.getCurrentPerformer();
    if (!current || !current.id) {
      this.messageService.add({
        severity: 'warn',
        summary: 'No disponible',
        detail: 'No hay cantante en escena'
      });
      return;
    }

    this.markDone(current);
  }

  /**
   * Poner cantante en escena
   */
  setPerforming(entry: QueueEntry): void {
    if (!entry.id) return;
    
    this.isLoadingAction = true;
    this.queueService.setStatus(entry.id, 'performing').pipe(takeUntil(this.tenantChanged$)).subscribe({
      next: () => {
        this.isLoadingAction = false;
        this.messageService.add({
          severity: 'success',
          summary: 'En escena',
          detail: `${entry.name} ahora está en escena`
        });
      },
      error: (error) => {
        console.error('Error al poner en escena:', error);
        this.isLoadingAction = false;
        this.messageService.add({
          severity: 'error',
          summary: 'Error',
          detail: 'No se pudo poner en escena'
        });
      }
    });
  }

  /**
   * Iniciar performance del cantante
   */
  startPerformance(entry: QueueEntry): void {
    if (!entry.id) return;
    
    this.isLoadingAction = true;
    this.queueService.startPerformance(this.tenantId).pipe(takeUntil(this.tenantChanged$)).subscribe({
      next: () => {
        this.isLoadingAction = false;
        this.messageService.add({
          severity: 'success',
          summary: 'Performance iniciado',
          detail: `${entry.name} ha iniciado su performance`
        });
      },
      error: (error) => {
        console.error('Error al iniciar performance:', error);
        this.isLoadingAction = false;
        this.messageService.add({
          severity: 'error',
          summary: 'Error',
          detail: 'No se pudo iniciar el performance'
        });
      }
    });
  }

  /**
   * Marcar cantante como terminado
   */
  markDone(entry: QueueEntry): void {
    if (!entry.id) return;
    
    this.isLoadingAction = true;
    this.queueService.setStatus(entry.id, 'done').pipe(takeUntil(this.tenantChanged$)).subscribe({
      next: () => {
        this.isLoadingAction = false;
        this.messageService.add({
          severity: 'success',
          summary: 'Terminado',
          detail: `${entry.name} marcado como terminado`
        });
      },
      error: (error) => {
        console.error('Error al marcar como terminado:', error);
        this.isLoadingAction = false;
        this.messageService.add({
          severity: 'error',
          summary: 'Error',
          detail: 'No se pudo marcar como terminado'
        });
      }
    });
  }

  /**
   * Verificar si hay elementos terminados para limpiar
   */
  hasCompletedEntries(): boolean {
    return this.entries && this.entries.length > 0 && this.entries.some(e => e.status === 'done');
  }
  clearCompletedEntries(): void {
    if (this.isLoadingAction) return;

    const completedCount = this.entries.filter(e => e.status === 'done').length;
    
    if (completedCount === 0) {
      this.messageService.add({
        severity: 'info',
        summary: 'No hay elementos',
        detail: 'No hay elementos terminados para eliminar'
      });
      return;
    }

    // Confirmar antes de eliminar
    const tenantName = this.tenantData?.display_name || this.tenantId;
    if (!confirm(`¿Eliminar los turnos terminados de ${tenantName}? Actualmente hay ${completedCount}.`)) {
      return;
    }

    this.isLoadingAction = true;

    // Usar método del servicio para limpiar completadas
    this.queueService.clearCompleted(this.tenantId).pipe(takeUntil(this.tenantChanged$)).subscribe({
      next: (removedCount) => {
        this.isLoadingAction = false;
        this.messageService.add({
          severity: removedCount === 0 ? 'info' : 'success',
          summary: 'Limpieza de cola',
          detail: removedCount === null
            ? `Limpieza completada en ${tenantName}.`
            : `Turnos eliminados en ${tenantName}: ${removedCount}.`,
          life: 3000
        });
        this.loadQueueData(); // Recargar la cola
      },
      error: (error: any) => {
        console.error('Error al eliminar entradas:', error);
        this.isLoadingAction = false;
        this.messageService.add({
          severity: 'error',
          summary: 'Error',
          detail: 'No se pudo eliminar los elementos terminados'
        });
      }
    });
  }

  /**
   * Eliminar un elemento individual de la cola
   */
  deleteEntry(entry: QueueEntry): void {
    if (!entry.id) return;

    if (!confirm(`¿Estás seguro que deseas eliminar a ${entry.name}?`)) {
      return;
    }

    this.isLoadingAction = true;
    this.queueService.remove(entry.id).pipe(takeUntil(this.tenantChanged$)).subscribe({
      next: () => {
        this.isLoadingAction = false;
        this.messageService.add({
          severity: 'success',
          summary: 'Eliminado',
          detail: `${entry.name} fue eliminado de la cola`
        });
        this.loadQueueData(); // Recargar la cola
      },
      error: (error: any) => {
        console.error('Error al eliminar entrada:', error);
        this.isLoadingAction = false;
        this.messageService.add({
          severity: 'error',
          summary: 'Error',
          detail: 'No se pudo eliminar el elemento'
        });
      }
    });
  }

  /**
   * Obtener tamaño de botón según vista
   */
  getButtonSize(): 'small' | 'large' {
    return this.isMobileView ? 'small' : 'large';
  }

  /**
   * Detectar si estamos en vista móvil
   */
  private checkMobileView(): void {
    this.isMobileView = window.innerWidth < 768;
  }

  /**
   * Obtener estilos dinámicos para grid de controles según viewport
   */
  getControlsGridStyle(): any {
    if (this.isMobileView) {
      return {
        'display': 'grid',
        'grid-template-columns': 'repeat(2, 1fr)',
        'gap': '0.5rem',
        'width': '100%',
        'margin': '0',
        'padding': '0'
      };
    } else if (window.innerWidth < 992) {
      return {
        'display': 'grid',
        'grid-template-columns': 'repeat(2, 1fr)',
        'gap': '1rem',
        'width': '100%',
        'margin': '0',
        'padding': '0'
      };
    } else if (window.innerWidth < 1440) {
      return {
        'display': 'grid',
        'grid-template-columns': 'repeat(4, minmax(0, 1fr))',
        'gap': '1rem',
        'width': '100%',
        'margin': '0',
        'padding': '0'
      };
    } else {
      return {
        'display': 'grid',
        'grid-template-columns': 'repeat(4, 1fr)',
        'gap': '1.5rem',
        'width': '100%',
        'margin': '0',
        'padding': '0'
      };
    }
  }

  /**
   * Obtener estilos dinámicos para botones según viewport
   */
  getControlButtonStyle(): any {
    if (this.isMobileView) {
      return {
        'min-height': '2.75rem',
        'padding': '0.5rem',
        'width': '100%',
        'font-size': '0.8rem',
        'font-weight': '600'
      };
    } else if (window.innerWidth < 1200) {
      return {
        'min-height': '3.25rem',
        'padding': '0.65rem',
        'width': '100%',
        'font-size': '0.92rem',
        'font-weight': '600'
      };
    } else if (window.innerWidth < 1440) {
      return {
        'min-height': '3.5rem',
        'padding': '0.8rem',
        'width': '100%',
        'font-size': '0.98rem',
        'font-weight': '600'
      };
    } else {
      return {
        'min-height': '4rem',
        'padding': '1rem',
        'width': '100%',
        'font-size': '1.1rem',
        'font-weight': '600'
      };
    }
  }

  /**
   * Obtener texto legible del estado
   */
  getStatusText(status?: QueueEntry['status']): string {
    switch (status) {
      case 'waiting': return 'Esperando';
      case 'called': return 'Llamado';
      case 'performing': return 'En Escena';
      case 'done': return 'Terminado';
      default: return 'Pendiente';
    }
  }

  /**
   * Obtener severity para el tag de estado
   */
  getStatusSeverity(status?: QueueEntry['status']): 'success' | 'info' | 'warning' | 'danger' | 'secondary' {
    switch (status) {
      case 'waiting': return 'secondary';
      case 'called': return 'info';
      case 'performing': return 'success';
      case 'done': return 'warning';
      default: return 'secondary';
    }
  }

  /**
   * Abrir diálogo para editar URL de YouTube
   */
  openEditYoutubeDialog(entry: QueueEntry): void {
    this.selectedEntry = entry;
    this.youtubeUrlInput = entry.youtube_url || '';
    this.editYoutubeDialog = true;
  }

  /**
   * Cerrar diálogo de edición
   */
  closeEditYoutubeDialog(): void {
    this.editYoutubeDialog = false;
    this.selectedEntry = null;
    this.youtubeUrlInput = '';
  }

  /**
   * Validar que la URL sea válida
   */
  isValidYoutubeUrl(url: string): boolean {
    if (!url) return true; // Permitir vacío
    try {
      const urlObj = new URL(url);
      return urlObj.hostname.includes('youtube.com') || urlObj.hostname.includes('youtu.be');
    } catch {
      return false;
    }
  }

  /**
   * Guardar URL de YouTube editada
   */
  saveYoutubeUrl(): void {
    if (!this.selectedEntry || !this.selectedEntry.id) return;

    // Validar URL
    if (!this.isValidYoutubeUrl(this.youtubeUrlInput)) {
      this.messageService.add({
        severity: 'error',
        summary: 'URL inválida',
        detail: 'Por favor ingresa una URL válida de YouTube'
      });
      return;
    }

    this.isLoadingAction = true;

    // Actualizar entrada en la BD
    const updateData = {
      ...this.selectedEntry,
      youtube_url: this.youtubeUrlInput
    };

    // Usar updateStatus del servicio o hacer llamada directa
    // Por ahora, vamos a usar una llamada al servicio que actualiza el campo
    this.queueService.updateYoutubeUrl(this.selectedEntry.id, this.youtubeUrlInput).pipe(takeUntil(this.tenantChanged$)).subscribe({
      next: () => {
        this.isLoadingAction = false;
        this.messageService.add({
          severity: 'success',
          summary: 'URL actualizada',
          detail: `URL de YouTube actualizada para ${this.selectedEntry?.name}`
        });
        this.closeEditYoutubeDialog();
        this.loadQueueData(); // Recargar la cola
      },
      error: (error: any) => {
        console.error('Error al actualizar URL:', error);
        this.isLoadingAction = false;
        this.messageService.add({
          severity: 'error',
          summary: 'Error',
          detail: 'No se pudo actualizar la URL de YouTube'
        });
      }
    });
  }

  /**
   * Volver un elemento terminado a su estado inicial (waiting)
   */
  resetCompletedEntry(entry: QueueEntry): void {
    if (!entry.id || entry.status !== 'done') return;

    this.isLoadingAction = true;
    this.queueService.setStatus(entry.id, 'waiting').pipe(takeUntil(this.tenantChanged$)).subscribe({
      next: () => {
        this.isLoadingAction = false;
        this.messageService.add({
          severity: 'success',
          summary: 'Restaurado',
          detail: `${entry.name} ha sido vuelto a su estado inicial`
        });
        this.loadQueueData(); // Recargar la cola
      },
      error: (error: any) => {
        console.error('Error al restaurar entrada:', error);
        this.isLoadingAction = false;
        this.messageService.add({
          severity: 'error',
          summary: 'Error',
          detail: 'No se pudo restaurar el elemento'
        });
      }
    });
  }

  /**
   * Cargar datos del tenant
   */
  private loadTenantData(): void {
    this.tenantService.getTenant(this.tenantId)
      .pipe(takeUntil(this.tenantChanged$))
      .subscribe({
        next: (tenant) => {
          this.tenantData = tenant || undefined;

          const persisted = tenant?.queue_open;
          this.isQueueOpen = typeof persisted === 'boolean' ? persisted : true;
          this.lastQueueOpenValue = this.isQueueOpen;
        },
        error: (error: any) => {
          console.error('Error loading tenant data:', error);
        }
      });
  }
}

