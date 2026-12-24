import { Injectable, signal } from '@angular/core';
import { Colegio } from '../../models/academico.model';

const CLAVE_SESION = 'registro-pedagogico:colegio-activo';

@Injectable({ providedIn: 'root' })
export class ColegioActivoService {
  readonly colegio = signal<Colegio | null>(this.leer());

  seleccionar(colegio: Colegio): void {
    this.colegio.set(colegio);
    try {
      sessionStorage.setItem(CLAVE_SESION, JSON.stringify(colegio));
    } catch {
      // Si el almacenamiento no está disponible, la selección se mantiene en memoria.
    }
  }

  limpiar(): void {
    this.colegio.set(null);
    try {
      sessionStorage.removeItem(CLAVE_SESION);
    } catch {
      // Sin almacenamiento, solo se limpia la señal en memoria.
    }
  }

  private leer(): Colegio | null {
    try {
      const texto = sessionStorage.getItem(CLAVE_SESION);
      return texto ? (JSON.parse(texto) as Colegio) : null;
    } catch {
      return null;
    }
  }
}
