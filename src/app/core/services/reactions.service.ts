import { Injectable, OnDestroy } from '@angular/core';
import { BehaviorSubject } from 'rxjs';
import type { RealtimeChannel } from '@supabase/supabase-js';
import { SupabaseService } from './supa.service';
import {
  Reaction,
  Comment,
  ReactionMessage,
  ReactionType,
  ReactionStats,
  ReactionFeedItem,
  ReactionChannelConfig,
  ReactionResponse
} from '../interfaces/reaction.interface';

/**
 * Servicio para manejar reacciones en tiempo real usando Supabase Broadcast
 * Compatible con el sistema Vue KaraQR Singer
 */
@Injectable({
  providedIn: 'root'
})
export class ReactionsService implements OnDestroy {
  private channel: RealtimeChannel | null = null;
  private tenantId = '';
  private isConnected = false;
  private connectionVersion = 0;
  private reconnectAttempts = 0;
  private reconnectTimeout?: ReturnType<typeof setTimeout>;
  private cancelHandshake?: () => void;
  private channelRemoval = Promise.resolve();

  // Subjects para el estado reactivo
  private connectionSubject = new BehaviorSubject<boolean>(false);
  private statsSubject = new BehaviorSubject<ReactionStats>({
    love: 0,
    clap: 0,
    rock: 0,
    mindblown: 0,
    fire: 0,
    guitar: 0,
    electric: 0,
    music: 0,
    loud: 0,
    cool: 0,
    praise: 0,
    totalComments: 0
  });
  private feedSubject = new BehaviorSubject<ReactionFeedItem[]>([]);

  // Observables públicos
  public connection$ = this.connectionSubject.asObservable();
  public stats$ = this.statsSubject.asObservable();
  public feed$ = this.feedSubject.asObservable();

  constructor(private supabaseService: SupabaseService) {
    console.log('ReactionsService inicializado');
  }

  /**
   * Inicia una sesión de reacciones para el local visible.
   */
  async connect(tenantId: string): Promise<ReactionResponse> {
    const previousTenant = this.tenantId;
    const version = ++this.connectionVersion;
    this.tenantId = tenantId;
    this.reconnectAttempts = 0;
    this.clearReconnectTimeout();
    if (tenantId !== previousTenant) {
      this.clearFeed();
      this.resetStats();
    }

    return this.openChannel(version);
  }

  private async openChannel(version: number): Promise<ReactionResponse> {
    await this.releaseChannel();
    if (version !== this.connectionVersion || !this.tenantId) {
      return { success: false, message: 'Conexión cancelada' };
    }

    const channel = this.supabaseService.channel(`reactions_${this.tenantId}`, {
      config: { broadcast: { self: false, ack: false } }
    });
    this.channel = channel;

    const isCurrent = () => version === this.connectionVersion && this.channel === channel;
    channel
      .on('broadcast', { event: 'reaction' }, payload => {
        if (isCurrent()) this.handleIncomingReaction(payload);
      })
      .on('broadcast', { event: 'comment' }, payload => {
        if (isCurrent()) this.handleIncomingComment(payload);
      });

    return new Promise(resolve => {
      let settled = false;
      const finish = (result: ReactionResponse) => {
        if (settled) return;
        settled = true;
        clearTimeout(deadline);
        this.cancelHandshake = undefined;
        resolve(result);
      };

      const fail = (message: string) => {
        if (!isCurrent()) return;
        this.setConnected(false);
        finish({ success: false, message });
        this.scheduleReconnect(version);
      };

      const deadline = setTimeout(() => fail('Tiempo de conexión agotado'), 45000);
      this.cancelHandshake = () => finish({ success: false, message: 'Conexión cancelada' });

      channel.subscribe(status => {
        if (!isCurrent()) return;

        if (status === 'SUBSCRIBED') {
          this.reconnectAttempts = 0;
          this.clearReconnectTimeout();
          this.setConnected(true);
          finish({ success: true, message: 'Conectado al sistema de reacciones' });
        } else if (status === 'CHANNEL_ERROR' || status === 'TIMED_OUT' || status === 'CLOSED') {
          fail(`Error de conexión: ${status}`);
        }
      });
    });
  }

  async disconnect(): Promise<void> {
    ++this.connectionVersion;
    this.tenantId = '';
    this.clearReconnectTimeout();
    await this.releaseChannel();
  }

  private releaseChannel(): Promise<void> {
    const channel = this.channel;
    this.channel = null;
    this.cancelHandshake?.();
    this.setConnected(false);

    if (channel) {
      this.channelRemoval = this.channelRemoval
        .then(async () => { await this.supabaseService.removeChannel(channel); })
        .catch(error => { console.warn('No se pudo retirar el canal de reacciones:', error); });
    }
    return this.channelRemoval;
  }

  private setConnected(connected: boolean): void {
    this.isConnected = connected;
    if (this.connectionSubject.value !== connected) {
      this.connectionSubject.next(connected);
    }
  }

  /**
   * Verificar si está conectado
   */
  isChannelConnected(): boolean {
    return this.isConnected;
  }

  /**
   * Obtener información del canal
   */
  getChannelInfo(): ReactionChannelConfig {
    return {
      tenantId: this.tenantId,
      channelName: this.tenantId ? `reactions_${this.tenantId}` : '',
      isConnected: this.isConnected
    };
  }

  /**
   * Obtener estadísticas actuales
   */
  getCurrentStats(): ReactionStats {
    return this.statsSubject.value;
  }

  /**
   * Obtener feed actual
   */
  getCurrentFeed(): ReactionFeedItem[] {
    return this.feedSubject.value;
  }

  /**
   * Limpiar el feed de reacciones
   */
  clearFeed(): void {
    this.feedSubject.next([]);
  }

  /**
   * Resetear estadísticas
   */
  resetStats(): void {
    this.statsSubject.next({
      love: 0,
      clap: 0,
      rock: 0,
      mindblown: 0,
      fire: 0,
      guitar: 0,
      electric: 0,
      music: 0,
      loud: 0,
      cool: 0,
      praise: 0,
      totalComments: 0
    });
  }

  /**
   * Manejar reacción entrante del broadcast
   */
  private handleIncomingReaction(payload: any): void {
    try {
      const message = payload.payload as ReactionMessage;
      if (message.type === 'reaction' && message.tenantId === this.tenantId) {
        const reaction = message.data as Reaction;
        
        // Actualizar estadísticas
        const currentStats = this.statsSubject.value;
        const newStats = { 
          ...currentStats, 
          [reaction.type]: currentStats[reaction.type] + 1 
        };
        this.statsSubject.next(newStats);

        // Agregar al feed
        this.addToFeed({
          id: `reaction_${Date.now()}_${Math.random()}`,
          type: 'reaction',
          emoji: this.getEmojiForReaction(reaction.type),
          userName: reaction.userName || 'Anónimo',
          timestamp: new Date(reaction.timestamp),
          reactionType: reaction.type
        });
      }
    } catch (error) {
      console.error('Error procesando reacción entrante:', error);
    }
  }

  /**
   * Manejar comentario entrante del broadcast
   */
  private handleIncomingComment(payload: any): void {
    try {
      const message = payload.payload as ReactionMessage;
      if (message.type === 'comment' && message.tenantId === this.tenantId) {
        const comment = message.data as Comment;
        
        // Actualizar estadísticas
        const currentStats = this.statsSubject.value;
        this.statsSubject.next({ 
          ...currentStats, 
          totalComments: currentStats.totalComments + 1 
        });

        // Agregar al feed
        this.addToFeed({
          id: `comment_${Date.now()}_${Math.random()}`,
          type: 'comment',
          text: comment.text,
          userName: comment.userName || 'Anónimo',
          timestamp: new Date(comment.timestamp)
        });
      }
    } catch (error) {
      console.error('Error procesando comentario entrante:', error);
    }
  }

  /**
   * Agregar item al feed (mantiene máximo de 200 items para sesiones largas)
   */
  private addToFeed(item: ReactionFeedItem): void {
    const currentFeed = this.feedSubject.value;
    const newFeed = [item, ...currentFeed].slice(0, 200); // Mantener últimos 200
    this.feedSubject.next(newFeed);
  }

  /**
   * Obtener emoji para tipo de reacción
   */
  private getEmojiForReaction(type: ReactionType): string {
    const emojiMap: Record<ReactionType, string> = {
      love: '❤️',
      clap: '👏',
      rock: '🤘',
      mindblown: '🤩',
      fire: '🔥',
      guitar: '🎸',
      electric: '⚡',
      music: '🎵',
      loud: '🔊',
      cool: '😎',
      praise: '🙌'
    };
    return emojiMap[type] || '👍';
  }

  /**
   * Obtener información de todas las reacciones disponibles
   */
  getAvailableReactions(): { type: ReactionType; emoji: string; label: string; color: string }[] {
    return [
      { type: 'love', emoji: '❤️', label: 'Amor', color: '#e91e63' },
      { type: 'clap', emoji: '👏', label: 'Aplauso', color: '#4caf50' },
      { type: 'rock', emoji: '🤘', label: 'Rock', color: '#f44336' },
      { type: 'mindblown', emoji: '🤩', label: 'Increíble', color: '#9c27b0' },
      { type: 'fire', emoji: '🔥', label: 'Fuego', color: '#ff5722' },
      { type: 'guitar', emoji: '🎸', label: 'Guitarra', color: '#8e24aa' },
      { type: 'electric', emoji: '⚡', label: 'Eléctrico', color: '#ffc107' },
      { type: 'music', emoji: '🎵', label: 'Música', color: '#2196f3' },
      { type: 'loud', emoji: '🔊', label: 'Volumen', color: '#009688' },
      { type: 'cool', emoji: '😎', label: 'Cool', color: '#3f51b5' },
      { type: 'praise', emoji: '🙌', label: 'Alabanza', color: '#00bcd4' }
    ];
  }

  /**
   * Cleanup al destruir el servicio
   */
  ngOnDestroy(): void {
    this.clearReconnectTimeout();
    this.disconnect();
    this.connectionSubject.complete();
    this.statsSubject.complete();
    this.feedSubject.complete();
  }

  /**
   * Programar reconexión automática con backoff exponencial
   */
  private scheduleReconnect(version: number): void {
    if (version !== this.connectionVersion || !this.tenantId || this.reconnectTimeout || this.reconnectAttempts >= 5) return;

    const delay = Math.min(1000 * 2 ** this.reconnectAttempts + Math.random() * 1000, 30000);
    this.reconnectAttempts++;
    this.reconnectTimeout = setTimeout(() => {
      this.reconnectTimeout = undefined;
      if (version === this.connectionVersion) void this.openChannel(version);
    }, delay);
  }

  private clearReconnectTimeout(): void {
    clearTimeout(this.reconnectTimeout);
    this.reconnectTimeout = undefined;
  }

  async forceReconnect(): Promise<ReactionResponse> {
    if (!this.tenantId) return { success: false, message: 'No hay local para reconectar' };
    return this.connect(this.tenantId);
  }
}
