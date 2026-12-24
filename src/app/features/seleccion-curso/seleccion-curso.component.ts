import { Component, DestroyRef, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { AuthService } from '../../core/auth/auth.service';
import { DatosService } from '../../core/services/datos.service';
import { CursoActualService } from '../../core/services/curso-actual.service';
import { AsignacionDocente, Curso, Materia, UsuarioPerfil } from '../../models/academico.model';

interface OpcionCurso {
  clave: string;
  colegioId: string;
  colegioNombre: string;
  curso: Curso;
  etiquetaCurso: string;
  materiaId: string;
  materiaNombre: string;
}

@Component({
  selector: 'app-seleccion-curso',
  standalone: true,
  templateUrl: './seleccion-curso.component.html',
})
export class SeleccionCursoComponent {
  private readonly auth = inject(AuthService);
  private readonly datos = inject(DatosService);
  private readonly destroyRef = inject(DestroyRef);
  readonly cursoActual = inject(CursoActualService);

  readonly cursos = signal<Curso[]>([]);
  readonly asignaciones = signal<AsignacionDocente[]>([]);
  readonly nombresColegios = signal<Record<string, string>>({});
  readonly cargando = signal(true);
  readonly error = signal('');

  readonly opciones = computed<OpcionCurso[]>(() => {
    const cursos = this.cursos();
    const nombres = this.nombresColegios();
    const porId = new Map(cursos.map((curso) => [curso.id, curso]));
    const resultado: OpcionCurso[] = [];
    const cubiertos = new Set<string>();
    for (const asignacion of this.asignaciones()) {
      const curso = porId.get(asignacion.cursoId);
      if (!curso || curso.colegioId !== asignacion.colegioId) continue;
      cubiertos.add(curso.id);
      resultado.push({
        clave: `${curso.id}_${asignacion.materiaId}`,
        colegioId: curso.colegioId,
        colegioNombre: nombres[curso.colegioId] ?? 'Unidad educativa',
        curso,
        etiquetaCurso: `${curso.grado} ${curso.paralelo} · ${curso.gestion}`,
        materiaId: asignacion.materiaId,
        materiaNombre: asignacion.materiaNombre || 'Materia asignada',
      });
    }
    for (const curso of cursos) {
      if (cubiertos.has(curso.id)) continue;
      resultado.push({
        clave: `${curso.id}_completo`,
        colegioId: curso.colegioId,
        colegioNombre: nombres[curso.colegioId] ?? 'Unidad educativa',
        curso,
        etiquetaCurso: `${curso.grado} ${curso.paralelo} · ${curso.gestion}`,
        materiaId: '',
        materiaNombre: 'Curso completo',
      });
    }
    return resultado;
  });

  readonly porColegio = computed(() => {
    const grupos = new Map<string, OpcionCurso[]>();
    for (const opcion of this.opciones()) {
      const lista = grupos.get(opcion.colegioNombre) ?? [];
      lista.push(opcion);
      grupos.set(opcion.colegioNombre, lista);
    }
    return [...grupos.entries()].map(([nombre, opciones]) => ({
      nombre,
      opciones: [...opciones].sort(
        (a, b) =>
          a.etiquetaCurso.localeCompare(b.etiquetaCurso) ||
          a.materiaNombre.localeCompare(b.materiaNombre),
      ),
    }));
  });

  constructor() {
    this.datos
      .observarColegios()
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (colegios) =>
          this.nombresColegios.set(
            Object.fromEntries(colegios.map((item) => [item.id, item.nombre])),
          ),
        error: () => undefined,
      });
    this.auth.usuario$
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (usuario) => {
          if (!usuario) {
            this.cargando.set(false);
            return;
          }
          this.datos
            .observarCursos(usuario.uid, 'docente')
            .pipe(takeUntilDestroyed(this.destroyRef))
            .subscribe({
              next: (cursos) => {
                this.cursos.set(cursos);
                this.cargando.set(false);
              },
              error: () => {
                this.error.set('No se pudieron cargar tus cursos asignados.');
                this.cargando.set(false);
              },
            });
          this.datos
            .observarDocumento<UsuarioPerfil>(['usuarios', usuario.uid])
            .pipe(takeUntilDestroyed(this.destroyRef))
            .subscribe({
              next: (perfil) => this.asignaciones.set(perfil?.asignaciones ?? []),
              error: () => undefined,
            });
        },
        error: () => {
          this.error.set('No se pudo verificar la sesión.');
          this.cargando.set(false);
        },
      });
  }

  elegir(opcion: OpcionCurso): void {
    const materia: Materia | null = opcion.materiaId
      ? {
          id: opcion.materiaId,
          nombre: opcion.materiaNombre,
          codigo: '',
          nivel: 'Ambos',
          area: '',
          activa: true,
        }
      : null;
    this.cursoActual.seleccionar(opcion.curso, materia);
  }
}
