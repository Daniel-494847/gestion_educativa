import { Component, DestroyRef, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { AuthService } from '../../core/auth/auth.service';
import { DatosService } from '../../core/services/datos.service';
import { Colegio, Curso, UsuarioDocente } from '../../models/academico.model';

@Component({
  selector: 'app-docentes',
  standalone: true,
  imports: [ReactiveFormsModule, RouterLink],
  templateUrl: './docentes.component.html',
})
export class DocentesComponent {
  private readonly datos = inject(DatosService);
  private readonly auth = inject(AuthService);
  private readonly destroyRef = inject(DestroyRef);
  private readonly formBuilder = inject(FormBuilder);
  readonly colegios = signal<Colegio[]>([]);
  readonly docentes = signal<UsuarioDocente[]>([]);
  readonly cursos = signal<Curso[]>([]);
  readonly seleccionados = signal<string[]>([]);
  readonly cargando = signal(false);
  readonly error = signal('');
  readonly aviso = signal('');
  readonly guardado = signal<{ uid: string; nombre: string; correo: string } | null>(null);
  readonly formulario = this.formBuilder.nonNullable.group({
    uid: ['', [Validators.required, Validators.maxLength(128)]],
    nombre: ['', [Validators.required, Validators.maxLength(120)]],
    correo: ['', [Validators.required, Validators.email, Validators.maxLength(160)]],
  });

  constructor() {
    this.datos
      .observarColegios()
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (colegios) => this.colegios.set(colegios),
        error: () => this.error.set('No se pudieron cargar los colegios.'),
      });
    this.datos
      .observarUsuarios()
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (usuarios) =>
          this.docentes.set(usuarios.filter((usuario) => usuario.rol === 'maestro')),
        error: () => this.error.set('No se pudo cargar la lista de docentes.'),
      });
    this.auth.usuario$
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: async (usuario) => {
          if (!usuario) return;
          const rol = await this.auth.obtenerRol(usuario);
          if (rol !== 'administrador') {
            this.error.set('Solo un administrador puede gestionar docentes.');
            return;
          }
          this.datos
            .observarCursos(usuario.uid, rol)
            .pipe(takeUntilDestroyed(this.destroyRef))
            .subscribe({
              next: (cursos) => this.cursos.set(cursos),
              error: () => this.error.set('No se pudieron cargar los cursos asignados.'),
            });
        },
        error: () => this.error.set('No se pudo verificar la sesión.'),
      });
  }

  alternarColegio(colegioId: string, evento: Event): void {
    if (!(evento.target instanceof HTMLInputElement)) return;
    const seleccionados = new Set(this.seleccionados());
    if (evento.target.checked) seleccionados.add(colegioId);
    else seleccionados.delete(colegioId);
    this.seleccionados.set([...seleccionados]);
    this.error.set('');
  }

  async guardar(): Promise<void> {
    if (this.formulario.invalid || this.cargando()) return;
    const colegios = this.seleccionados();
    if (!colegios.length) {
      this.error.set('Selecciona al menos un colegio para el docente.');
      return;
    }
    this.cargando.set(true);
    this.error.set('');
    this.aviso.set('');
    this.guardado.set(null);
    const valor = this.formulario.getRawValue();
    const uid = valor.uid.trim();
    const perfil = {
      nombre: valor.nombre.trim(),
      correo: valor.correo.trim().toLocaleLowerCase('es'),
      rol: 'maestro' as const,
      colegios,
    };
    try {
      await this.datos.guardarPerfilDocente(uid, perfil);
      this.guardado.set({ uid, nombre: perfil.nombre, correo: perfil.correo });
      this.aviso.set(
        'El perfil del docente se guardó correctamente. La cuenta Auth debe existir y tener el claim rol="maestro".',
      );
      this.formulario.reset({ uid: '', nombre: '', correo: '' });
      this.seleccionados.set([]);
    } catch {
      this.error.set('No se pudo guardar el perfil del docente. Verifica el UID, la conexión y los permisos.');
    } finally {
      this.cargando.set(false);
    }
  }

  cursosDe(uid: string): Curso[] {
    return this.cursos().filter((curso) => curso.maestroUid === uid && !curso.archivado);
  }

  colegioNombre(colegioId: string): string {
    return this.colegios().find((colegio) => colegio.id === colegioId)?.nombre ?? 'Unidad educativa';
  }

  etiquetaCurso(curso: Curso): string {
    return `${curso.grado} ${curso.paralelo} · ${curso.gestion}`;
  }
}
