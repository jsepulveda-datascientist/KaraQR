/**
 * Columnas verificadas en Supabase. Las firmas RPC y los valores del enum
 * corresponden a la migración 001_initial.sql.
 */
type QueueStatus = 'waiting' | 'called' | 'performing' | 'done'

type QueueRow = {
  id: string
  tenant_id: string
  name: string
  title_raw: string
  youtube_url: string | null
  status: QueueStatus
  created_at: string
}

type FavoriteSongRow = {
  id: string
  user_id: string
  song_title: string
  artist_name: string
  youtube_url: string | null
  created_at: string
}

type TenantRow = {
  id: string
  display_name: string
  primary_hex: string | null
  accent_hex: string | null
  logo_url: string | null
  created_at: string
  queue_open: boolean
}

type Table<Row, Insert> = {
  Row: Row
  Insert: Insert
  Update: Partial<Row>
  Relationships: []
}

export type Database = {
  public: {
    Tables: {
      tenant_accounts: Table<
        { tenant_id: string; user_id: string },
        { tenant_id: string; user_id: string }
      >
      queue: Table<
        QueueRow,
        Pick<QueueRow, 'tenant_id' | 'name' | 'title_raw'> &
          Partial<Omit<QueueRow, 'tenant_id' | 'name' | 'title_raw'>>
      >
      favorite_songs: Table<
        FavoriteSongRow,
        Pick<FavoriteSongRow, 'user_id' | 'song_title' | 'artist_name'> &
          Partial<Omit<FavoriteSongRow, 'user_id' | 'song_title' | 'artist_name'>>
      >
      tenants: Table<
        TenantRow,
        Pick<TenantRow, 'id' | 'display_name'> & Partial<Omit<TenantRow, 'id' | 'display_name'>>
      >
    }
    Views: Record<string, never>
    Functions: {
      karaqr_call_next: { Args: { p_tenant: string }; Returns: null }
      karaqr_toggle_pause: { Args: { p_tenant: string }; Returns: null }
      karaqr_start_performance: { Args: { p_tenant: string }; Returns: string | null }
      karaqr_move_queue_entry: {
        Args: { p_tenant: string; p_entry: string; p_direction: 'up' | 'down' }
        Returns: boolean
      }
    }
    Enums: { queue_status: QueueStatus }
    CompositeTypes: Record<string, never>
  }
}
