import { Component, DestroyRef, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import {
  AbstractControl,
  FormBuilder,
  ReactiveFormsModule,
  ValidationErrors,
  Validators,
} from '@angular/forms';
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
  readonly mostrarClave = signal(false);
  readonly error = signal('');
  readonly aviso = signal('');
  readonly creado = signal<{ uid: string; nombre: string; correo: string } | null>(null);
  readonly copiado = signal(false);
  readonly formulario = this.formBuilder.nonNullable.group(
    {
      nombre: ['', [Validators.required, Validators.maxLength(120)]],
      correo: ['', [Validators.required, Validators.email, Validators.maxLength(160)]],
      clave: ['', [Validators.required, Validators.minLength(8), Validators.maxLength(128)]],
      confirmar: ['', [Validators.required]],
    },
    {
      validators: (grupo: AbstractControl): ValidationErrors | null =>
        grupo.get('clave')?.value === grupo.get('confirmar')?.value
          ? null
          : { noCoincide: true },
    },
  );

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

  alternarClave(): void {
    this.mostrarClave.update((visible) => !visible);
  }

  async crear(): Promise<void> {
    if (this.formulario.invalid || this.cargando()) return;
    const colegios = this.seleccionados();
    if (!colegios.length) {
      this.error.set('Selecciona al menos un colegio para el docente.');
      return;
    }
    this.cargando.set(true);
    this.error.set('');
    this.aviso.set('');
    this.creado.set(null);
    this.copiado.set(false);
    const { nombre, correo, clave } = this.formulario.getRawValue();
    const datos = {
      nombre: nombre.trim(),
      correo: correo.trim().toLocaleLowerCase('es'),
      clave,
      colegios,
    };
    try {
      const uid = await this.datos.crearDocente(datos);
      this.creado.set({ uid, nombre: datos.nombre, correo: datos.correo });
      this.aviso.set(
        'El docente se creó correctamente. Comparte el correo y la contraseña asignados.',
      );
      this.formulario.reset({ nombre: '', correo: '', clave: '', confirmar: '' });
      this.seleccionados.set([]);
    } catch (error) {
      this.error.set(this.mensajeError(error));
    } finally {
      this.cargando.set(false);
    }
  }

  async copiarUid(): Promise<void> {
    const creado = this.creado();
    if (!creado) return;
    try {
      await navigator.clipboard.writeText(creado.uid);
      this.copiado.set(true);
      window.setTimeout(() => this.copiado.set(false), 2000);
    } catch {
      this.error.set('No se pudo copiar el UID. Cópialo manualmente desde el texto.');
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

  private mensajeError(error: unknown): string {
    const codigo = (error as { code?: string }).code ?? '';
    switch (codigo) {
      case 'functions/already-exists':
        return 'Ya existe una cuenta con ese correo. Usa otro correo o restablece la contraseña existente.';
      case 'functions/invalid-argument':
        return 'Revisa el nombre, el correo, la contraseña y los colegios seleccionados.';
      case 'functions/permission-denied':
        return 'Tu cuenta no tiene permisos de administrador para crear docentes.';
      case 'functions/unauthenticated':
        return 'La sesión expiró. Vuelve a ingresar y prueba otra vez.';
      case 'functions/failed-precondition':
        return 'La verificación de seguridad falló. Recarga la página e inténtalo de nuevo.';
      case 'functions/resource-exhausted':
        return 'Se hicieron demasiados intentos. Espera unos minutos.';
      case 'functions/internal':
        return 'No se pudo completar el registro. Inténtalo de nuevo.';
      default:
        return 'No se pudo crear el docente. Revisa la conexión y los permisos.';
    }
  }
}
