import { Component, DestroyRef, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { Router, RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { EMPTY, catchError, from, of, switchMap } from 'rxjs';
import { Curso, RolUsuario } from '../models/academico.model';
import { AuthService } from '../core/auth/auth.service';
import { CursoActualService } from '../core/services/curso-actual.service';
import { DatosService } from '../core/services/datos.service';
import { NotificacionListComponent } from '../core/components/notificacion-list.component';

@Component({
  selector: 'app-shell',
  standalone: true,
  imports: [RouterLink, RouterLinkActive, RouterOutlet, NotificacionListComponent],
  templateUrl: './app-shell.component.html',
})
export class AppShellComponent {
  private readonly auth = inject(AuthService);
  private readonly datos = inject(DatosService);
  private readonly router = inject(Router);
  private readonly destroyRef = inject(DestroyRef);
  readonly cursoActual = inject(CursoActualService);
  readonly cursos = signal<Curso[]>([]);
  readonly rol = signal<RolUsuario | null>(null);
  readonly correo = signal('');
  readonly error = signal('');

  constructor() {
    this.auth.usuario$
      .pipe(
        takeUntilDestroyed(this.destroyRef),
        switchMap((usuario) => {
          if (!usuario) {
            void this.router.navigateByUrl('/ingresar');
            return of([] as Curso[]);
          }
          this.correo.set(usuario.email ?? '');
          return from(this.auth.obtenerRol(usuario)).pipe(
            switchMap((rol) => {
              this.rol.set(rol);
              return this.datos.observarCursos(usuario.uid, rol ?? 'maestro').pipe(
                catchError(() => {
                  this.error.set('No se pudieron cargar los cursos asignados.');
                  return EMPTY;
                }),
              );
            }),
          );
        }),
      )
      .subscribe({
        next: (cursos) => {
          this.cursos.set(cursos);
          const actual = this.cursoActual.curso();
          if (!actual || !cursos.some((curso) => curso.id === actual.id)) {
            if (cursos[0]) this.cursoActual.seleccionar(cursos[0]);
            else this.cursoActual.curso.set(null);
          }
        },
        error: () => this.error.set('No se pudo verificar la sesión. Vuelve a ingresar.'),
      });
  }

  seleccionarCurso(id: string): void {
    const curso = this.cursos().find((item) => item.id === id);
    if (curso) this.cursoActual.seleccionar(curso);
  }

  seleccionarCursoDesdeEvento(evento: Event): void {
    if (evento.target instanceof HTMLSelectElement) {
      this.seleccionarCurso(evento.target.value);
    }
  }

  async salir(): Promise<void> {
    await this.auth.cerrarSesion();
    await this.router.navigateByUrl('/ingresar');
  }
}
