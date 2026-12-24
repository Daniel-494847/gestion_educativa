import { Component, DestroyRef, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed, toObservable } from '@angular/core/rxjs-interop';
import {
  IsActiveMatchOptions,
  NavigationEnd,
  Router,
  RouterLink,
  RouterLinkActive,
  RouterOutlet,
} from '@angular/router';
import { combineLatest, EMPTY, catchError, filter, from, map, of, switchMap } from 'rxjs';
import { Curso, RolUsuario, UsuarioPerfil } from '../models/academico.model';
import { AuthService } from '../core/auth/auth.service';
import { ColegioActivoService } from '../core/services/colegio-activo.service';
import { CursoActualService } from '../core/services/curso-actual.service';
import { DatosService } from '../core/services/datos.service';
import { NotificacionListComponent } from '../core/components/notificacion-list.component';
import { ColegiosComponent } from '../features/colegios/colegios.component';
import { SeleccionColegioComponent } from '../features/seleccion-colegio/seleccion-colegio.component';
import { SeleccionCursoComponent } from '../features/seleccion-curso/seleccion-curso.component';
import { RUTAS_MENU, rutasPermitidas } from '../core/utils/rutas-menu.util';
import { etiquetaRol } from '../core/utils/roles.util';

@Component({
  selector: 'app-shell',
  standalone: true,
  imports: [
    RouterLink,
    RouterLinkActive,
    RouterOutlet,
    NotificacionListComponent,
    ColegiosComponent,
    SeleccionColegioComponent,
    SeleccionCursoComponent,
  ],
  templateUrl: './app-shell.component.html',
})
export class AppShellComponent {
  private readonly auth = inject(AuthService);
  private readonly datos = inject(DatosService);
  private readonly router = inject(Router);
  private readonly destroyRef = inject(DestroyRef);
  readonly cursoActual = inject(CursoActualService);
  readonly colegioActivo = inject(ColegioActivoService);

  readonly cursos = signal<Curso[]>([]);
  readonly rol = signal<RolUsuario | null>(null);
  readonly correo = signal('');
  readonly nombreUsuario = signal('');
  readonly error = signal('');
  readonly cargando = signal(true);
  readonly rutasPerfil = signal<string[] | null>(null);
  readonly sidebarAbierta = signal(true);

  readonly esAdministrador = computed(() => this.rol() === 'administrador');
  readonly esDirector = computed(() => this.rol() === 'director');
  readonly necesitaColegio = computed(
    () =>
      !this.cargando() &&
      (this.esAdministrador() || this.esDirector()) &&
      !this.colegioActivo.colegio(),
  );
  readonly necesitaCurso = computed(
    () => !this.cargando() && this.rol() === 'docente' && !this.cursoActual.curso(),
  );
  readonly menuVisibles = computed(() => {
    const permitidas = rutasPermitidas(this.rol(), this.rutasPerfil());
    return RUTAS_MENU.filter((item) => permitidas.includes(item.id));
  });
  readonly etiquetaRol = computed(() => etiquetaRol(this.rol()));

  constructor() {
    // Al entrar a una opción del curso, el menú lateral se contrae a hamburguesa.
    this.router.events
      .pipe(
        filter((evento) => evento instanceof NavigationEnd),
        takeUntilDestroyed(this.destroyRef),
      )
      .subscribe((evento) => {
        const ruta = (evento as NavigationEnd).urlAfterRedirects.split('?')[0];
        const esOpcionCurso = RUTAS_MENU.some((item) => `/${item.ruta}` === ruta);
        this.sidebarAbierta.set(!esOpcionCurso);
      });

    combineLatest([this.auth.usuario$, toObservable(this.colegioActivo.colegio)])
      .pipe(
        takeUntilDestroyed(this.destroyRef),
        switchMap(([usuario, colegio]) => {
          if (!usuario) {
            this.cargando.set(false);
            void this.router.navigateByUrl('/ingresar');
            return of([] as Curso[]);
          }
          this.correo.set(usuario.email ?? '');
          this.nombreUsuario.set(usuario.displayName ?? '');
          return from(this.auth.obtenerRol(usuario)).pipe(
            switchMap((rol) => {
              this.rol.set(rol);
              this.cargando.set(false);
              if (!rol) return of([] as Curso[]);
              const perfil$ = this.datos
                .observarDocumento<UsuarioPerfil>(['usuarios', usuario.uid])
                .pipe(catchError(() => of(null)));
              return combineLatest([
                this.datos.observarCursos(usuario.uid, rol),
                perfil$,
              ]).pipe(
                map(([cursos, perfil]) => {
                  this.rutasPerfil.set(perfil?.rutas ?? null);
                  this.nombreUsuario.set(perfil?.nombre?.trim() || this.nombreUsuario() || this.correo());
                  if (rol === 'administrador' || rol === 'director') {
                    return colegio
                      ? cursos.filter((item) => item.colegioId === colegio.id)
                      : [];
                  }
                  return cursos;
                }),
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
          if (actual && !cursos.some((curso) => curso.id === actual.id)) {
            this.cursoActual.limpiar();
          }
          if (this.rol() !== 'docente' && cursos[0] && !this.cursoActual.curso()) {
            this.cursoActual.seleccionar(cursos[0]);
          }
        },
        error: () => this.error.set('No se pudo verificar la sesión. Vuelve a ingresar.'),
      });
  }

  alternarSidebar(): void {
    this.sidebarAbierta.update((abierta) => !abierta);
  }

  cerrarSidebar(): void {
    this.sidebarAbierta.set(false);
  }

  opcionesActiva(id: string): IsActiveMatchOptions | { exact: boolean } {
    if (id === 'estudiantes' || id === 'evaluacion' || id === 'asistencia' ||
        id === 'informes' || id === 'reportes' || id === 'registro') {
      return {
        paths: 'exact',
        queryParams: 'exact',
        fragment: 'ignored',
        matrixParams: 'ignored',
      };
    }
    return { exact: true };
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

  cambiarColegio(): void {
    this.colegioActivo.limpiar();
    this.cursoActual.limpiar();
  }

  cambiarCurso(): void {
    this.cursoActual.limpiar();
  }

  async salir(): Promise<void> {
    this.colegioActivo.limpiar();
    this.cursoActual.limpiar();
    await this.auth.cerrarSesion();
    await this.router.navigateByUrl('/ingresar');
  }
}
