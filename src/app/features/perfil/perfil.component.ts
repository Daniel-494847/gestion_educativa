import { Component, DestroyRef, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { Router, RouterLink } from '@angular/router';
import { EMPTY, catchError, combineLatest, from, of, switchMap } from 'rxjs';
import { AuthService } from '../../core/auth/auth.service';
import { CursoActualService } from '../../core/services/curso-actual.service';
import { DatosService } from '../../core/services/datos.service';
import { Colegio, Curso, RolUsuario, Trimestre, UsuarioPerfil } from '../../models/academico.model';

@Component({
  selector: 'app-perfil',
  standalone: true,
  imports: [RouterLink],
  templateUrl: './perfil.component.html',
})
export class PerfilComponent {
  private readonly auth = inject(AuthService);
  private readonly datos = inject(DatosService);
  private readonly router = inject(Router);
  private readonly destroyRef = inject(DestroyRef);
  readonly cursoActual = inject(CursoActualService);
  readonly perfil = signal<UsuarioPerfil | null>(null);
  readonly cursos = signal<Curso[]>([]);
  readonly colegios = signal<Record<string, string>>({});
  readonly rol = signal<RolUsuario | null>(null);
  readonly correo = signal('');
  readonly uid = signal('');
  readonly cargando = signal(true);
  readonly perfilCargando = signal(true);
  readonly error = signal('');
  readonly trimestres: Trimestre[] = ['t1', 't2', 't3'];
  private cargaColegios = 0;

  constructor() {
    this.auth.usuario$
      .pipe(
        takeUntilDestroyed(this.destroyRef),
        switchMap((usuario) => {
          if (!usuario) return EMPTY;
          this.uid.set(usuario.uid);
          this.correo.set(usuario.email ?? '');
          return from(this.auth.obtenerRol(usuario)).pipe(
            switchMap((rol) => {
              this.rol.set(rol);
              if (!rol) {
                this.error.set(
                  'Tu cuenta no tiene un rol habilitado. Solicita acceso al administrador.',
                );
                this.cargando.set(false);
                this.perfilCargando.set(false);
                return EMPTY;
              }
              return combineLatest({
                perfil: this.datos.observarDocumento<UsuarioPerfil>(['usuarios', usuario.uid]).pipe(
                  catchError(() => {
                    this.error.set('No se pudo cargar tu perfil de usuario.');
                    this.perfilCargando.set(false);
                    return of(null);
                  }),
                ),
                cursos: this.datos.observarCursos(usuario.uid, rol).pipe(
                  catchError(() => {
                    this.error.set('No se pudieron cargar los cursos asignados a tu cuenta.');
                    this.cargando.set(false);
                    return of([] as Curso[]);
                  }),
                ),
              });
            }),
          );
        }),
      )
      .subscribe({
        next: ({ perfil, cursos }) => {
          this.perfil.set(perfil);
          this.perfilCargando.set(false);
          this.cursos.set(cursos);
          this.cargando.set(false);
          this.refrescarColegios();
        },
        error: () => {
          this.error.set('No se pudo verificar la sesión. Vuelve a ingresar.');
          this.cargando.set(false);
          this.perfilCargando.set(false);
        },
      });
  }

  nombre(): string {
    return (
      this.perfil()?.nombre?.trim() ||
      (this.rol() === 'administrador'
        ? 'Administrador'
        : this.rol() === 'director'
          ? 'Director(a)'
          : 'Docente')
    );
  }

  nombreRol(): string {
    return this.rol() === 'administrador'
      ? 'Administrador del sistema'
      : this.rol() === 'director'
        ? 'Director(a) de unidad educativa'
        : 'Docente';
  }

  inicial(): string {
    return (this.nombre().charAt(0) || 'U').toLocaleUpperCase('es');
  }

  colegioNombre(colegioId: string): string {
    return this.colegios()[colegioId] ?? 'Unidad educativa';
  }

  cursoActivo(curso: Curso): boolean {
    return this.cursoActual.curso()?.id === curso.id;
  }

  abrirCurso(curso: Curso, destino = '/'): void {
    this.cursoActual.seleccionar(curso);
    void this.router.navigateByUrl(destino);
  }

  estadoTrimestres(curso: Curso): string {
    const abiertos = this.trimestres.filter(
      (trimestre) => curso.trimestres[trimestre]?.estado === 'abierto',
    ).length;
    const bloqueados = this.trimestres.length - abiertos;
    if (!bloqueados) return 'Todos los trimestres abiertos';
    if (!abiertos) return 'Todos los trimestres bloqueados';
    return `${abiertos} abierto${abiertos === 1 ? '' : 's'} · ${bloqueados} bloqueado${bloqueados === 1 ? '' : 's'}`;
  }

  private refrescarColegios(): void {
    const ids = new Set<string>([
      ...this.cursos().map((curso) => curso.colegioId),
      ...(this.perfil()?.colegios ?? []),
    ]);
    void this.cargarColegios([...ids]);
  }

  private async cargarColegios(ids: string[]): Promise<void> {
    const token = ++this.cargaColegios;
    const entradas = await Promise.all(
      ids.map(async (id) => {
        try {
          const colegio = await this.datos.obtenerDocumento<Colegio>(['colegios', id]);
          return [id, colegio?.nombre ?? 'Unidad educativa'] as const;
        } catch {
          return [id, 'Unidad educativa'] as const;
        }
      }),
    );
    if (token !== this.cargaColegios) return;
    this.colegios.set(Object.fromEntries(entradas));
  }
}
