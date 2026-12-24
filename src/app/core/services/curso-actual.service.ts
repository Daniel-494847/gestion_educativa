import { Injectable, signal } from '@angular/core';
import { Curso, Materia } from '../../models/academico.model';

const CLAVE_SESION = 'registro-pedagogico:curso-activo';

@Injectable({ providedIn: 'root' })
export class CursoActualService {
  readonly curso = signal<Curso | null>(this.leer());
  readonly materia = signal<Materia | null>(null);

  seleccionar(curso: Curso, materia: Materia | null = null): void {
    this.curso.set(curso);
    this.materia.set(materia);
    try {
      sessionStorage.setItem(CLAVE_SESION, JSON.stringify(curso));
    } catch {
      // Sin almacenamiento, la selección se mantiene en memoria.
    }
  }

  limpiar(): void {
    this.curso.set(null);
    this.materia.set(null);
    try {
      sessionStorage.removeItem(CLAVE_SESION);
    } catch {
      // Sin almacenamiento, solo se limpia la señal en memoria.
    }
  }

  private leer(): Curso | null {
    try {
      const texto = sessionStorage.getItem(CLAVE_SESION);
      return texto ? (JSON.parse(texto) as Curso) : null;
    } catch {
      return null;
    }
  }
}
