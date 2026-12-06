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
  readonly guardandoAcceso = signal(false);
  readonly error = signal('');
  readonly aviso = signal('');
  readonly guardado = signal<{ uid: string; nombre: string; correo: string } | null>(null);
  readonly editandoUid = signal<string | null>(null);
  readonly mostrarClave = signal(false);
  readonly mostrarClaveAcceso = signal(false);

  readonly formulario = this.formBuilder.nonNullable.group({
    nombre: ['', [Validators.required, Validators.maxLength(120)]],
    correo: ['', [Validators.required, Validators.email, Validators.maxLength(160)]],
    clave: ['', [Validators.maxLength(128)]],
  });

  readonly accesoForm = this.formBuilder.nonNullable.group({
    correoAcceso: ['', [Validators.email, Validators.maxLength(160)]],
    claveAcceso: ['', [Validators.maxLength(128)]],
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

  editar(docente: UsuarioDocente): void {
    this.editandoUid.set(docente.uid);
    this.formulario.reset({
      nombre: docente.nombre,
      correo: docente.correo,
      clave: '',
    });
    this.accesoForm.reset({ correoAcceso: docente.correo, claveAcceso: '' });
    this.seleccionados.set([...(docente.colegios ?? [])]);
    this.error.set('');
    this.aviso.set('');
    this.guardado.set(null);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  cancelarEdicion(): void {
    this.editandoUid.set(null);
    this.formulario.reset({ nombre: '', correo: '', clave: '' });
    this.accesoForm.reset({ correoAcceso: '', claveAcceso: '' });
    this.seleccionados.set([]);
    this.error.set('');
  }

  async guardar(): Promise<void> {
    if (this.formulario.invalid || this.cargando()) return;
    const colegios = this.seleccionados();
    if (!colegios.length) {
      this.error.set('Selecciona al menos un colegio para el docente.');
      return;
    }
    const valor = this.formulario.getRawValue();
    const nombre = valor.nombre.trim();
    const correo = valor.correo.trim().toLocaleLowerCase('es');
    const clave = valor.clave;

    const uidEditando = this.editandoUid();
    if (!uidEditando && clave.trim().length < 8) {
      this.error.set('La contraseña temporal debe tener al menos 8 caracteres.');
      return;
    }

    this.cargando.set(true);
    this.error.set('');
    this.aviso.set('');
    this.guardado.set(null);
    try {
      if (uidEditando) {
        const perfil = { nombre, correo, rol: 'maestro' as const, colegios };
        await this.datos.guardarPerfilDocente(uidEditando, perfil);
        this.guardado.set({ uid: uidEditando, nombre, correo });
        this.aviso.set('Perfil del docente actualizado.');
        this.editandoUid.set(null);
        this.accesoForm.reset({ correoAcceso: '', claveAcceso: '' });
      } else {
        const resultado = await this.datos.crearDocente({ nombre, correo, clave, colegios });
        this.guardado.set({ uid: resultado.uid, nombre, correo });
        this.aviso.set('Docente creado correctamente. Ya puede iniciar sesión con el correo y la contraseña temporal asignada.');
      }
      this.formulario.reset({ nombre: '', correo: '', clave: '' });
      this.seleccionados.set([]);
    } catch (error) {
      this.error.set(this.mensajeError(error, !!uidEditando));
    } finally {
      this.cargando.set(false);
    }
  }

  async actualizarAcceso(): Promise<void> {
    const uid = this.editandoUid();
    if (!uid || this.guardandoAcceso()) return;
    const valor = this.accesoForm.getRawValue();
    const correo = valor.correoAcceso.trim().toLocaleLowerCase('es');
    const clave = valor.claveAcceso;

    if (!correo && !clave.trim()) {
      this.error.set('Ingresa un nuevo correo o una nueva contraseña para actualizar el acceso.');
      return;
    }
    if (correo && this.accesoForm.controls.correoAcceso.invalid) {
      this.error.set('El correo de acceso no es válido.');
      return;
    }
    if (clave && clave.trim().length < 8) {
      this.error.set('La nueva contraseña debe tener al menos 8 caracteres.');
      return;
    }

    this.guardandoAcceso.set(true);
    this.error.set('');
    this.aviso.set('');
    try {
      await this.datos.actualizarAccesoDocente({
        uid,
        ...(correo ? { correo } : {}),
        ...(clave.trim() ? { clave } : {}),
      });
      if (correo) {
        this.formulario.controls.correo.setValue(correo);
      }
      this.accesoForm.controls.claveAcceso.setValue('');
      this.aviso.set(
        correo && clave.trim()
          ? 'Correo de acceso y contraseña actualizados correctamente.'
          : correo
            ? 'Correo de acceso actualizado correctamente.'
            : 'Contraseña actualizada correctamente.',
      );
    } catch (error) {
      this.error.set(this.mensajeError(error, true));
    } finally {
      this.guardandoAcceso.set(false);
    }
  }

  private mensajeError(error: unknown, editando: boolean): string {
    const codigo = (error as { code?: string })?.code ?? '';
    const mensaje = (error as { message?: string })?.message ?? '';
    if (codigo.includes('functions/not-found') || codigo.includes('functions/unimplemented')) {
      return 'La función del servidor no está disponible. Debe desplegar Cloud Functions (firebase deploy --only functions).';
    }
    if (codigo.includes('functions/unavailable') || codigo.includes('functions/internal')) {
      return 'El servidor no respondió correctamente. Verifica que Cloud Functions esté desplegado y vuelve a intentar.';
    }
    if (codigo.includes('email-already-exists') || codigo.includes('already-exists')) {
      return 'Ya existe una cuenta con ese correo.';
    }
    if (codigo.includes('invalid-email')) return 'El correo no es válido.';
    if (codigo.includes('weak-password') || codigo.includes('invalid-password')) {
      return 'La contraseña no cumple los requisitos (mínimo 8 caracteres).';
    }
    if (codigo.includes('permission-denied')) {
      return 'No tienes permisos para realizar esta acción.';
    }
    if (codigo.includes('unauthenticated')) {
      return 'Tu sesión expiró. Vuelve a iniciar sesión.';
    }
    if (codigo.includes('not-found')) {
      return 'No se encontró la cuenta del docente.';
    }
    if (mensaje && !mensaje.startsWith('No se pudo')) {
      return mensaje;
    }
    return editando
      ? 'No se pudo completar la acción. Verifica la conexión y los permisos.'
      : 'No se pudo crear el docente. Verifica los datos, la conexión y que tengas permisos de administrador.';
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
