import type { Database } from './database.interface';

export type QueueEntry = Database['public']['Tables']['queue']['Row'];
export type QueueInsert = Database['public']['Tables']['queue']['Insert'];
export type QueueStatus = Database['public']['Enums']['queue_status'];

/**
 * Respuesta del servicio de cola que incluye datos y total
 */
export interface QueueResponse {
  data: QueueEntry[];
  total: number;
}

/**
 * Estadísticas de la cola
 * Basada en el enum queue_status del esquema SQL
 */
export interface QueueStats {
  waiting: number;
  called: number;
  performing: number;
  done: number;
}
