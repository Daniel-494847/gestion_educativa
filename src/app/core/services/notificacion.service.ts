import { Injectable, signal } from '@angular/core';

export type TipoNotificacion = 'exito' | 'error' | 'advertencia' | 'info';

interface Notificacion {
  texto: string;
  tipo: TipoNotificacion;
  duracion?: number;
}

@Injectable({ providedIn: 'root' })
export class NotificacionService {
  private readonly notificaciones = signal<Notificacion[]>([]);
  readonly activas = this.notificaciones.asReadonly();

  mostrar(texto: string, tipo: TipoNotificacion = 'info', duracion = 5000): void {
    const id = Date.now();
    this.notificaciones.update((lista) => [
      ...lista,
      { texto, tipo, duracion },
    ]);
    setTimeout(() => this.remover(id), duracion);
  }

  exito(texto: string, duracion = 4000): void {
    this.mostrar(texto, 'exito', duracion);
  }

  error(texto: string, duracion = 6000): void {
    this.mostrar(texto, 'error', duracion);
  }

  advertencia(texto: string, duracion = 5000): void {
    this.mostrar(texto, 'advertencia', duracion);
  }

  info(texto: string, duracion = 4000): void {
    this.mostrar(texto, 'info', duracion);
  }

  private remover(id: number): void {
    this.notificaciones.update((lista) => lista.filter((_, i) => i !== lista.length - 1));
  }

  limpiar(): void {
    this.notificaciones.set([]);
  }
}
