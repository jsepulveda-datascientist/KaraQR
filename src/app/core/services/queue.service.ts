import { Injectable, OnDestroy } from '@angular/core';
import { Observable, BehaviorSubject, from, of, interval, Subscription, throwError } from 'rxjs';
import { map, catchError, switchMap, startWith } from 'rxjs/operators';
import { SupabaseService } from './supa.service';
import type { QueueEntry, QueueInsert, QueueResponse, QueueStats, QueueStatus } from '../interfaces';

const QUEUE_COLUMNS = 'id, tenant_id, name, title_raw, youtube_url, status, created_at';

@Injectable({
  providedIn: 'root'
})
export class QueueService implements OnDestroy {
  private queueSubject = new BehaviorSubject<QueueEntry[]>([]);
  private currentEntrySubject = new BehaviorSubject<QueueEntry | null>(null);
  private isLoadingSubject = new BehaviorSubject<boolean>(false);
  
  private pollingSubscription?: Subscription;
  private realtimeSequence = 0;
  
  public queue$ = this.queueSubject.asObservable();
  public currentEntry$ = this.currentEntrySubject.asObservable();
  public isLoading$ = this.isLoadingSubject.asObservable();

  constructor(private supabaseService: SupabaseService) {
    this.loadQueue();
  }

  list(tenantId?: string): Observable<QueueResponse> {
    let query = this.supabaseService.client
      .from('queue')
      .select(QUEUE_COLUMNS);
    
    // Filtrar por tenant_id si se proporciona
    if (tenantId) {
      query = query.eq('tenant_id', tenantId);
    }
    
    query = query.order('created_at', { ascending: true });
    
    return from(query).pipe(
      map(({ data, error }) => {
        if (error) {
          console.error('Error al obtener cola:', error);
          throw error;
        }
        const entries = data || [];
        console.log('Entradas obtenidas de la BD:', entries);
        this.queueSubject.next(entries);
        
        // Actualizar entrada actual
        const current = entries.find((entry: QueueEntry) => entry.status === 'performing') || null;
        this.currentEntrySubject.next(current);
        return { data: entries, total: entries.length };
      }),
      catchError((error) => {
        console.error('Error en list():', error);
        return of({ data: [], total: 0 });
      })
    );
  }

  add(entry: QueueInsert): Observable<QueueEntry> {
    return from(
      this.supabaseService.client
        .from('queue')
        .insert(entry)
        .select(QUEUE_COLUMNS)
        .single()
    ).pipe(
      map(({ data, error }) => {
        if (error) throw error;
        this.loadQueue();
        return data;
      })
    );
  }

  private loadQueue(): void {
    this.list().subscribe();
  }

  /**
   * Iniciar polling automático de la cola - compatible con tenantId
   */
  startPolling(tenantIdOrInterval?: string | number, intervalMs?: number): Observable<QueueEntry[]> {
    this.stopPolling();
    
    // Determinar tenantId e intervalo basado en parámetros
    let pollingInterval = 5000; // default
    let tenantId: string | undefined;
    
    if (typeof tenantIdOrInterval === 'string') {
      tenantId = tenantIdOrInterval;
      if (typeof intervalMs === 'number') {
        pollingInterval = intervalMs;
      }
    } else if (typeof tenantIdOrInterval === 'number') {
      pollingInterval = tenantIdOrInterval;
    }
    
    const polling$ = interval(pollingInterval).pipe(
      startWith(0),
      switchMap(() => this.list(tenantId)), // Pasar tenantId al método list
      map((response: QueueResponse) => response.data), // Extraer solo los datos
      catchError(error => {
        console.error('Error en polling:', error);
        return of([]);
      })
    );

    // Subscribir internamente para mantener el polling
    this.pollingSubscription = polling$.subscribe();
    
    // Retornar el observable para compatibilidad con el componente
    return polling$;
  }

  /**
   * Detener el polling
   */
  stopPolling(): void {
    if (this.pollingSubscription) {
      this.pollingSubscription.unsubscribe();
      this.pollingSubscription = undefined;
    }
  }

  /**
   * Eliminar entrada de la cola
   */
  remove(id: QueueEntry['id']): Observable<boolean> {
    return from(
      this.supabaseService.client
        .from('queue')
        .delete()
        .eq('id', id)
    ).pipe(
      map(({ error }) => {
        if (error) throw error;
        this.loadQueue();
        return true;
      })
    );
  }

  /**
   * Limpia las entradas completadas del local y devuelve el total eliminado.
   */
  clearCompleted(tenantId: string): Observable<number | null> {
    const tenant = tenantId.trim();
    if (!tenant) {
      return throwError(() => new Error('Selecciona un local antes de limpiar su cola.'));
    }

    return from(
      this.supabaseService.client
        .from('queue')
        .delete({ count: 'exact' })
        .eq('tenant_id', tenant)
        .eq('status', 'done')
    ).pipe(
      map(({ count, error }) => {
        if (error) throw error;
        return count;
      })
    );
  }

  /**
   * Reordenar una entrada en espera dentro de la cola (adelantar/retrasar)
   */
  moveEntry(tenantId: string, entryId: string, direction: 'up' | 'down'): Observable<boolean> {
    return from(
      this.supabaseService.client.rpc('karaqr_move_queue_entry', {
        p_tenant: tenantId,
        p_entry: entryId,
        p_direction: direction
      })
    ).pipe(
      map(({ data, error }) => {
        if (error) {
          console.error('Error en moveEntry RPC:', error);
          throw error;
        }

        this.loadQueue();
        return data ?? false;
      }),
      catchError((error) => {
        console.error('Error en moveEntry:', error);
        throw error;
      })
    );
  }

  /**
   * Obtener estadísticas de la cola
   */
  getStats(): Observable<QueueStats> {
    return this.queue$.pipe(
      map((entries: QueueEntry[]) => ({
        waiting: entries.filter(e => e.status === 'waiting').length,
        called: entries.filter(e => e.status === 'called').length,
        performing: entries.filter(e => e.status === 'performing').length,
        done: entries.filter(e => e.status === 'done').length
      }))
    );
  }

  // ===========================================
  // MÉTODOS DE ADMINISTRACIÓN
  // ===========================================

  /**
   * Actualizar el status de una entrada específica
   */
  setStatus(id: string, status: QueueStatus): Observable<QueueEntry> {
    return from(
      this.supabaseService.client
        .from('queue')
        .update({ status })
        .eq('id', id)
        .select(QUEUE_COLUMNS)
        .single()
    ).pipe(
      map(({ data, error }) => {
        if (error) {
          console.error('Error al actualizar status:', error);
          throw error;
        }
        console.log('Status actualizado:', data);
        this.loadQueue(); // Refrescar la cola
        return data;
      }),
      catchError((error) => {
        console.error('Error en setStatus:', error);
        throw error;
      })
    );
  }

  /**
   * Actualizar la URL de YouTube de una entrada
   */
  updateYoutubeUrl(id: QueueEntry['id'], youtubeUrl: string): Observable<QueueEntry> {
    return from(
      this.supabaseService.client
        .from('queue')
        .update({ youtube_url: youtubeUrl })
        .eq('id', id)
        .select(QUEUE_COLUMNS)
        .single()
    ).pipe(
      map(({ data, error }) => {
        if (error) {
          console.error('Error al actualizar YouTube URL:', error);
          throw error;
        }
        console.log('YouTube URL actualizada:', data);
        this.loadQueue(); // Refrescar la cola
        return data;
      }),
      catchError((error) => {
        console.error('Error en updateYoutubeUrl:', error);
        throw error;
      })
    );
  }

  /**
   * Llamar al siguiente en la cola (RPC)
   * Finaliza el turno activo y llama al primero en espera.
   */
  callNext(tenantId: string): Observable<null> {
    console.log('Ejecutando callNext para tenant:', tenantId);
    return from(
      this.supabaseService.client.rpc('karaqr_call_next', {
        p_tenant: tenantId 
      })
    ).pipe(
      map(({ data, error }) => {
        if (error) {
          console.error('Error en callNext RPC:', error);
          throw error;
        }
        console.log('CallNext ejecutado exitosamente:', data);
        this.loadQueue(); // Refrescar la cola
        return data;
      }),
      catchError((error) => {
        console.error('Error en callNext:', error);
        throw error;
      })
    );
  }

  /**
   * Alternar pausa (RPC)
   * Alterna performing↔called
   */
  togglePause(tenantId: string): Observable<null> {
    console.log('Ejecutando togglePause para tenant:', tenantId);
    return from(
      this.supabaseService.client.rpc('karaqr_toggle_pause', {
        p_tenant: tenantId 
      })
    ).pipe(
      map(({ data, error }) => {
        if (error) {
          console.error('Error en togglePause RPC:', error);
          throw error;
        }
        console.log('TogglePause ejecutado exitosamente:', data);
        this.loadQueue(); // Refrescar la cola
        return data;
      }),
      catchError((error) => {
        console.error('Error en togglePause:', error);
        throw error;
      })
    );
  }

  /**
   * Iniciar performance (RPC)
   * Inicia la performance del artista en escena
   */
  startPerformance(tenantId: string): Observable<QueueEntry['id'] | null> {
    console.log('Ejecutando startPerformance para tenant:', tenantId);
    return from(
      this.supabaseService.client.rpc('karaqr_start_performance', {
        p_tenant: tenantId 
      })
    ).pipe(
      map(({ data, error }) => {
        if (error) {
          console.error('Error en startPerformance RPC:', error);
          throw error;
        }
        console.log('StartPerformance ejecutado exitosamente:', data);
        this.loadQueue(); // Refrescar la cola
        return data;
      }),
      catchError((error) => {
        console.error('Error en startPerformance:', error);
        throw error;
      })
    );
  }

  /**
   * Suscripción a cambios en tiempo real para un tenant específico
   */
  subscribeRealtime(tenantId: string, onAnyChange: () => void): () => void {
    let active = true;
    const channel = this.supabaseService.channel(`queue_admin_${tenantId}_${++this.realtimeSequence}`)
      .on('postgres_changes', 
        { 
          event: '*', 
          schema: 'public', 
          table: 'queue',
          filter: `tenant_id=eq.${tenantId}`
        }, 
        () => {
          if (active) onAnyChange();
        }
      )
      .subscribe();

    return () => {
      if (!active) return;
      active = false;
      void this.supabaseService.removeChannel(channel).catch(error => {
        console.warn('No se pudo retirar el canal de la cola:', error);
      });
    };
  }

  /**
   * Obtener lista filtrada por tenant (versión simplificada para admin)
   */
  listForTenant(tenantId: string): Observable<QueueEntry[]> {
    return from(
      this.supabaseService.client
        .from('queue')
        .select(QUEUE_COLUMNS)
        .eq('tenant_id', tenantId)
        .order('created_at', { ascending: true })
    ).pipe(
      map(({ data, error }) => {
        if (error) {
          console.error('Error al obtener cola para tenant:', error);
          throw error;
        }
        const entries = data || [];
        console.log(`Entradas obtenidas para tenant ${tenantId}:`, entries);
        return entries;
      }),
      catchError((error) => {
        console.error('Error en listForTenant:', error);
        return of([]);
      })
    );
  }

  /**
   * Cleanup al destruir el servicio
   */
  ngOnDestroy(): void {
    this.stopPolling();
    this.queueSubject.complete();
    this.currentEntrySubject.complete();
    this.isLoadingSubject.complete();
  }
}
