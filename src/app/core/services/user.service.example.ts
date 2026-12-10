import { Injectable } from '@angular/core';
import { from } from 'rxjs';
import { map } from 'rxjs/operators';
import { SupabaseService } from './supa.service';

/**
 * Ejemplo de cómo usar SupabaseService en otros servicios
 * Este sería un servicio hipotético para gestionar usuarios
 */
@Injectable({
  providedIn: 'root'
})
export class UserService {

  constructor(private supabaseService: SupabaseService) {}

  /**
   * Ejemplo de consulta tipada con una tabla del esquema KaraQR.
   */
  getTenantNames() {
    return from(
      this.supabaseService.client
        .from('tenants')
        .select('id, display_name')
    ).pipe(
      map(({ data, error }) => {
        if (error) throw error;
        return data || [];
      })
    );
  }

  /**
   * Ejemplo de uso de autenticación
   */
  async signIn(email: string, password: string) {
    return await this.supabaseService.auth.signInWithPassword({
      email,
      password
    });
  }

  /**
   * Ejemplo de uso de storage
   */
  async uploadFile(file: File, path: string) {
    return await this.supabaseService.storage
      .from('avatars')
      .upload(path, file);
  }
}
