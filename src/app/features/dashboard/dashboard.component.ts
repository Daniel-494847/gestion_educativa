import { Component, effect, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { Curso, Estudiante, Trimestre } from '../../models/academico.model';
import { CursoActualService } from '../../core/services/curso-actual.service';
import { DatosService } from '../../core/services/datos.service';

@Component({
  selector: 'app-dashboard',
  standalone: true,
  imports: [RouterLink],
  templateUrl: './dashboard.component.html',
})
export class DashboardComponent {
  private readonly datos = inject(DatosService);
  readonly cursoActual = inject(CursoActualService);
  readonly estudiantes = signal<Estudiante[]>([]);
  readonly error = signal('');
  readonly trimestres: Trimestre[] = ['t1', 't2', 't3'];

  constructor() {
    effect((onCleanup) => {
      const curso = this.cursoActual.curso();
      this.estudiantes.set([]);
      this.error.set('');
      if (!curso) return;
      const suscripcion = this.datos
        .observarEstudiantes(curso.colegioId, curso.id)
        .subscribe({
          next: (estudiantes) => this.estudiantes.set(estudiantes),
          error: () => this.error.set('No se pudieron cargar los estudiantes del curso.'),
        });
      onCleanup(() => suscripcion.unsubscribe());
    });
  }

  activos(): number {
    return this.estudiantes().filter((estudiante) => estudiante.estado === 'EFECTIVO').length;
  }

  estadoTrimestre(curso: Curso | null, trimestre: Trimestre): string {
    return curso?.trimestres[trimestre]?.estado ?? 'abierto';
  }
}
