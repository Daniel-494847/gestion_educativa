import { Injectable, signal } from '@angular/core';
import { Curso } from '../../models/academico.model';

@Injectable({ providedIn: 'root' })
export class CursoActualService {
  readonly curso = signal<Curso | null>(null);

  seleccionar(curso: Curso): void {
    this.curso.set(curso);
  }
}
