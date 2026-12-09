import { Component, DestroyRef, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { from, of, switchMap } from 'rxjs';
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
  readonly eliminandoUid = signal<string | null>(null);
  readonly enviandoRecuperacion = signal(false);
  readonly error = signal('');
  readonly aviso = signal('');
  readonly guardado = signal<{ uid: string; nombre: string; correo: string } | null>(null);
  readonly editandoUid = signal<string | null>(null);
  readonly modo = signal<'nuevo' | 'vincular' | 'editar'>('nuevo');
  readonly mostrarClave = signal(false);

  readonly formulario = this.formBuilder.nonNullable.group({
    uid: ['', [Validators.maxLength(128)]],
    nombre: ['', [Validators.required, Validators.maxLength(120)]],
    correo: ['', [Validators.required, Validators.email, Validators.maxLength(160)]],
    clave: ['', [Validators.maxLength(128)]],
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
      .pipe(
        takeUntilDestroyed(this.destroyRef),
        switchMap((usuario) => {
          if (!usuario) return of([] as Curso[]);
          return from(this.auth.obtenerRol(usuario)).pipe(
            switchMap((rol) => {
              if (rol !== 'administrador') {
                this.error.set('Solo un administrador puede gestionar docentes.');
                return of([] as Curso[]);
              }
              return this.datos.observarCursos(usuario.uid, rol);
            }),
          );
        }),
      )
      .subscribe({
        next: (cursos) => this.cursos.set(cursos),
        error: () => this.error.set('No se pudieron cargar los cursos asignados.'),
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

  cambiarModo(modo: 'nuevo' | 'vincular'): void {
    this.editandoUid.set(null);
    this.modo.set(modo);
    this.formulario.reset({ uid: '', nombre: '', correo: '', clave: '' });
    this.seleccionados.set([]);
    this.error.set('');
    this.aviso.set('');
    this.guardado.set(null);
  }

  editar(docente: UsuarioDocente): void {
    this.editandoUid.set(docente.uid);
    this.modo.set('editar');
    this.formulario.reset({
      uid: docente.uid,
      nombre: docente.nombre,
      correo: docente.correo,
      clave: '',
    });
    this.seleccionados.set([...(docente.colegios ?? [])]);
    this.error.set('');
    this.aviso.set('');
    this.guardado.set(null);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  cancelarEdicion(): void {
    this.editandoUid.set(null);
    this.modo.set('nuevo');
    this.formulario.reset({ uid: '', nombre: '', correo: '', clave: '' });
    this.seleccionados.set([]);
    this.error.set('');
  }

  docenteEditando(): UsuarioDocente | null {
    const uid = this.editandoUid();
    return uid ? this.docentes().find((docente) => docente.uid === uid) ?? null : null;
  }

  async eliminar(docente: UsuarioDocente): Promise<void> {
    if (this.eliminandoUid()) return;
    const cursos = this.cursosDe(docente.uid);
    if (cursos.length) {
      this.error.set(
        `No se puede eliminar a ${docente.nombre}: tiene ${cursos.length} curso(s) asignado(s). Reasígnalos antes de eliminarlo.`,
      );
      this.aviso.set('');
      return;
    }
    const confirmado = window.confirm(
      `¿Eliminar al docente ${docente.nombre} (${docente.correo})?\n\nEsta acción no se puede deshacer.`,
    );
    if (!confirmado) return;

    this.eliminandoUid.set(docente.uid);
    this.error.set('');
    this.aviso.set('');
    this.guardado.set(null);
    try {
      await this.datos.eliminarDocente(docente.uid);
      if (this.editandoUid() === docente.uid) {
        this.cancelarEdicion();
      }
      this.aviso.set('El docente y su cuenta de acceso se eliminaron correctamente.');
    } catch (error) {
      this.error.set(this.mensajeError(error, true));
    } finally {
      this.eliminandoUid.set(null);
    }
  }

  async guardar(): Promise<void> {
    if (this.formulario.invalid || this.cargando()) return;
    const colegios = this.seleccionados();
    if (!colegios.length) {
      this.error.set('Selecciona al menos un colegio para el docente.');
      return;
    }
    const valor = this.formulario.getRawValue();
    const uidManual = valor.uid.trim();
    const nombre = valor.nombre.trim();
    const correo = valor.correo.trim().toLocaleLowerCase('es');
    const clave = valor.clave;
    if (!nombre) {
      this.error.set('Ingresa el nombre completo del docente.');
      return;
    }

    const modoActual = this.modo();
    const uidEditando = this.editandoUid();
    if (modoActual === 'vincular' && (!uidManual || uidManual.includes('/'))) {
      this.error.set('Ingresa un UID válido de Firebase Authentication.');
      return;
    }
    if (modoActual === 'nuevo' && clave.trim().length < 8) {
      this.error.set('La contraseña temporal debe tener al menos 8 caracteres.');
      return;
    }

    this.cargando.set(true);
    this.error.set('');
    this.aviso.set('');
    this.guardado.set(null);
    try {
      if (modoActual === 'editar' && uidEditando) {
        const perfil = { nombre, correo, rol: 'maestro' as const, colegios };
        await this.datos.guardarPerfilDocente(uidEditando, perfil);
        this.guardado.set({ uid: uidEditando, nombre, correo });
        this.aviso.set('Perfil del docente actualizado.');
        this.editandoUid.set(null);
        this.modo.set('nuevo');
      } else if (modoActual === 'vincular') {
        const perfil = { nombre, correo, rol: 'maestro' as const, colegios };
        await this.datos.guardarPerfilDocente(uidManual, perfil);
        this.guardado.set({ uid: uidManual, nombre, correo });
        this.aviso.set('Perfil vinculado correctamente al UID indicado.');
        this.modo.set('nuevo');
      } else {
        const resultado = await this.datos.crearDocente({ nombre, correo, clave, colegios });
        this.guardado.set({ uid: resultado.uid, nombre, correo });
        this.aviso.set('Docente creado correctamente. Ya puede iniciar sesión con el correo y la contraseña temporal asignada.');
      }
      this.formulario.reset({ uid: '', nombre: '', correo: '', clave: '' });
      this.seleccionados.set([]);
    } catch (error) {
      this.error.set(this.mensajeError(error, modoActual === 'editar'));
    } finally {
      this.cargando.set(false);
    }
  }

  async enviarRecuperacion(): Promise<void> {
    if (!this.editandoUid() || this.enviandoRecuperacion()) return;
    const correo = this.formulario.controls.correo.value.trim().toLocaleLowerCase('es');
    if (!correo || this.formulario.controls.correo.invalid) {
      this.error.set('Ingresa un correo válido para enviar el enlace de recuperación.');
      return;
    }
    this.enviandoRecuperacion.set(true);
    this.error.set('');
    this.aviso.set('');
    try {
      await this.auth.enviarRecuperacion(correo);
      this.aviso.set(`Se envió un enlace para restablecer contraseña a ${correo}.`);
    } catch (error) {
      this.error.set(this.mensajeError(error, true));
    } finally {
      this.enviandoRecuperacion.set(false);
    }
  }

  private mensajeError(error: unknown, editando: boolean): string {
    const codigo = (error as { code?: string })?.code ?? '';
    const mensaje = (error as { message?: string })?.message ?? '';
    if (
      codigo.includes('email-already-in-use') ||
      codigo.includes('email-already-exists') ||
      codigo.includes('already-exists')
    ) {
      return 'Ya existe una cuenta con ese correo en Firebase Auth. Si ya tienes su UID, usa la pestaña "Vincular por UID".';
    }
    if (codigo.includes('invalid-email')) return 'El correo no es válido.';
    if (codigo.includes('operation-not-allowed')) {
      return 'El inicio de sesión con correo y contraseña no está habilitado en Firebase Authentication.';
    }
    if (codigo.includes('weak-password') || codigo.includes('invalid-password')) {
      return 'La contraseña no cumple los requisitos (mínimo 8 caracteres).';
    }
    if (codigo.includes('too-many-requests')) {
      return 'Se hicieron demasiados intentos. Espera unos minutos e inténtalo nuevamente.';
    }
    if (codigo.includes('network-request-failed')) {
      return 'Error de red. Verifica tu conexión a internet e inténtalo otra vez.';
    }
    if (codigo.includes('permission-denied')) {
      return 'No tienes permisos de administrador para realizar esta acción.';
    }
    if (codigo.includes('unauthenticated')) {
      return 'Tu sesión expiró. Vuelve a iniciar sesión.';
    }
    if (codigo === 'functions/internal') {
      return 'El servidor no pudo completar la eliminación. Revisa los registros de Cloud Functions para conocer la causa.';
    }
    if (codigo === 'functions/not-found' || codigo === 'functions/unimplemented') {
      return 'No está disponible la función para eliminar docentes. Despliega las Cloud Functions e inténtalo nuevamente.';
    }
    if (codigo.includes('failed-precondition') && mensaje) {
      return mensaje;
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
