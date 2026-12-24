import { Component, DestroyRef, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { of, switchMap } from 'rxjs';
import { AuthService } from '../../core/auth/auth.service';
import { ColegioActivoService } from '../../core/services/colegio-activo.service';
import { DatosService } from '../../core/services/datos.service';
import { RUTAS_MENU, RUTAS_POR_DEFECTO_DOCENTE } from '../../core/utils/rutas-menu.util';
import { ROLES, normalizarRol } from '../../core/utils/roles.util';
import {
  AsignacionDocente,
  Colegio,
  Curso,
  Materia,
  RolUsuario,
  UsuarioDocente,
} from '../../models/academico.model';

interface OpcionAsignacion {
  clave: string;
  colegioId: string;
  cursoId: string;
  etiquetaCurso: string;
  materiaId: string;
  materiaNombre: string;
}

@Component({
  selector: 'app-docentes',
  standalone: true,
  imports: [ReactiveFormsModule],
  templateUrl: './docentes.component.html',
})
export class DocentesComponent {
  private readonly datos = inject(DatosService);
  private readonly auth = inject(AuthService);
  private readonly destroyRef = inject(DestroyRef);
  private readonly formBuilder = inject(FormBuilder);
  readonly colegioActivo = inject(ColegioActivoService);

  readonly roles = ROLES;
  readonly rutasMenu = RUTAS_MENU;
  readonly colegios = signal<Colegio[]>([]);
  readonly docentes = signal<UsuarioDocente[]>([]);
  readonly cursos = signal<Curso[]>([]);
  readonly materias = signal<Materia[]>([]);
  readonly seleccionados = signal<string[]>([]);
  readonly asignacionesSeleccionadas = signal<AsignacionDocente[]>([]);
  readonly asignacionesAnteriores = signal<AsignacionDocente[]>([]);
  readonly rutasSeleccionadas = signal<string[]>([...RUTAS_POR_DEFECTO_DOCENTE]);
  readonly rolActual = signal<RolUsuario | null>(null);
  readonly cargando = signal(false);
  readonly guardando = signal(false);
  readonly eliminandoUid = signal<string | null>(null);
  readonly cuentaCreada = signal<{ uid: string; nombre: string; correo: string } | null>(null);
  readonly error = signal('');
  readonly aviso = signal('');

  readonly formulario = this.formBuilder.nonNullable.group({
    nombre: ['', [Validators.required, Validators.minLength(3)]],
    correo: ['', [Validators.email]],
    clave: ['', [Validators.minLength(6)]],
    uidManual: [''],
    rol: ['docente' as RolUsuario, Validators.required],
  });

  readonly esDirector = computed(() => this.rolActual() === 'director');
  readonly esAdministrador = computed(() => this.rolActual() === 'administrador');
  readonly rolesDisponibles = computed(() =>
    this.esDirector() ? ROLES.filter((item) => item.id === 'docente') : ROLES,
  );
  readonly colegiosVisibles = computed(() => {
    const activo = this.colegioActivo.colegio();
    return this.esDirector() && activo
      ? this.colegios().filter((colegio) => colegio.id === activo.id)
      : this.colegios();
  });
  readonly cursosVisibles = computed(() => {
    const activo = this.colegioActivo.colegio();
    return this.esDirector() && activo
      ? this.cursos().filter((curso) => curso.colegioId === activo.id)
      : this.cursos();
  });
  readonly opcionesAsignacion = computed<OpcionAsignacion[]>(() => {
    const materias = this.materias().filter((materia) => materia.activa);
    return this.cursosVisibles().flatMap((curso) => {
      const etiquetaCurso = `${curso.grado} ${curso.paralelo} · ${curso.gestion}`;
      const base: OpcionAsignacion = {
        clave: `${curso.id}_general`,
        colegioId: curso.colegioId,
        cursoId: curso.id,
        etiquetaCurso,
        materiaId: 'general',
        materiaNombre: 'Curso completo (todas las áreas)',
      };
      const porMateria = materias
        .filter((materia) => materia.nivel === 'Ambos' || materia.nivel === curso.nivel)
        .map<OpcionAsignacion>((materia) => ({
          clave: `${curso.id}_${materia.id}`,
          colegioId: curso.colegioId,
          cursoId: curso.id,
          etiquetaCurso,
          materiaId: materia.id,
          materiaNombre: materia.nombre,
        }));
      return [base, ...porMateria];
    });
  });
  readonly docentesVisibles = computed(() => {
    const activo = this.colegioActivo.colegio();
    return this.esDirector() && activo
      ? this.docentes().filter((item) => item.colegios?.includes(activo.id))
      : this.docentes();
  });

  constructor() {
    this.datos
      .observarMaterias()
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (materias) => this.materias.set(materias),
        error: () => undefined,
      });
    this.auth.usuario$
      .pipe(
        takeUntilDestroyed(this.destroyRef),
        switchMap((usuario) => (usuario ? this.datos.observarDocumento<{ rol?: unknown }>(['usuarios', usuario.uid]) : of(null))),
      )
      .pipe(
        takeUntilDestroyed(this.destroyRef),
        switchMap((perfil) => {
          const rol = normalizarRol(perfil?.rol);
          this.rolActual.set(rol);
          this.cargando.set(true);
          this.datos
            .observarColegios()
            .pipe(takeUntilDestroyed(this.destroyRef))
            .subscribe({
              next: (colegios) => this.colegios.set(colegios),
              error: () => undefined,
            });
          this.datos
            .observarUsuarios()
            .pipe(takeUntilDestroyed(this.destroyRef))
            .subscribe({
              next: (usuarios) =>
                this.docentes.set(
                  usuarios.filter(
                    (usuario) =>
                      normalizarRol(usuario.rol) === 'docente' &&
                      (!this.esDirector() ||
                        !!this.colegioActivo.colegio() &&
                          usuario.colegios?.includes(this.colegioActivo.colegio()!.id)),
                  ),
                ),
              error: () => this.error.set('No se pudo cargar la lista de usuarios.'),
            });
          return rol ? this.datos.observarCursos('', rol) : of([] as Curso[]);
        }),
      )
      .subscribe({
        next: (cursos) => {
          this.cursos.set(cursos);
          this.cargando.set(false);
        },
        error: () => {
          this.error.set('No se pudieron cargar los cursos.');
          this.cargando.set(false);
        },
      });
  }

  private claveAsignacion(item: AsignacionDocente): string {
    return `${item.cursoId}_${item.materiaId}`;
  }

  esAsignacionSeleccionada(opcion: OpcionAsignacion): boolean {
    return this.asignacionesSeleccionadas().some((item) => this.claveAsignacion(item) === opcion.clave);
  }

  alternarColegio(id: string, evento: Event): void {
    if (!(evento.target instanceof HTMLInputElement)) return;
    const seleccionados = new Set(this.seleccionados());
    if (evento.target.checked) seleccionados.add(id);
    else seleccionados.delete(id);
    this.seleccionados.set([...seleccionados]);
  }

  alternarAsignacion(opcion: OpcionAsignacion, evento: Event): void {
    if (!(evento.target instanceof HTMLInputElement)) return;
    const actuales = this.asignacionesSeleccionadas().filter(
      (item) => this.claveAsignacion(item) !== opcion.clave,
    );
    if (evento.target.checked) {
      actuales.push({
        colegioId: opcion.colegioId,
        cursoId: opcion.cursoId,
        etiquetaCurso: opcion.etiquetaCurso,
        materiaId: opcion.materiaId,
        materiaNombre: opcion.materiaNombre,
      });
      if (!this.seleccionados().includes(opcion.colegioId)) {
        this.seleccionados.set([...this.seleccionados(), opcion.colegioId]);
      }
    }
    this.asignacionesSeleccionadas.set(actuales);
  }

  alternarRuta(id: string, evento: Event): void {
    if (!(evento.target instanceof HTMLInputElement)) return;
    const rutas = new Set(this.rutasSeleccionadas());
    if (evento.target.checked) rutas.add(id);
    else rutas.delete(id);
    this.rutasSeleccionadas.set([...rutas]);
  }

  nombreColegio(id: string): string {
    return this.colegios().find((colegio) => colegio.id === id)?.nombre ?? id;
  }

  tieneColegio(id: string): boolean {
    return this.seleccionados().includes(id);
  }

  tieneRuta(id: string): boolean {
    return this.rutasSeleccionadas().includes(id);
  }

  cursosAsignados(docente: UsuarioDocente): string[] {
    if (docente.asignaciones?.length) {
      return docente.asignaciones.map(
        (item) => `${item.etiquetaCurso || item.cursoId} · ${item.materiaNombre}`,
      );
    }
    return this.cursos()
      .filter(
        (curso) =>
          curso.docenteUids?.includes(docente.uid) || curso.maestroUid === docente.uid,
      )
      .map((curso) => `${curso.grado} ${curso.paralelo} · ${curso.gestion}`);
  }

  editar(docente: UsuarioDocente): void {
    this.formulario.setValue({
      nombre: docente.nombre,
      correo: docente.correo,
      clave: '',
      uidManual: docente.uid,
      rol: normalizarRol(docente.rol) ?? 'docente',
    });
    this.seleccionados.set(docente.colegios ?? []);
    const anteriores = docente.asignaciones ?? [];
    this.asignacionesAnteriores.set(anteriores);
    this.asignacionesSeleccionadas.set([...anteriores]);
    this.rutasSeleccionadas.set(docente.rutas ? [...docente.rutas] : [...RUTAS_POR_DEFECTO_DOCENTE]);
    this.error.set('');
    this.aviso.set('');
    this.cuentaCreada.set(null);
  }

  reiniciar(): void {
    this.formulario.reset({
      nombre: '',
      correo: '',
      clave: '',
      uidManual: '',
      rol: 'docente',
    });
    const activo = this.colegioActivo.colegio()?.id;
    this.seleccionados.set(activo ? [activo] : []);
    this.asignacionesAnteriores.set([]);
    this.asignacionesSeleccionadas.set([]);
    this.rutasSeleccionadas.set([...RUTAS_POR_DEFECTO_DOCENTE]);
    this.error.set('');
    this.aviso.set('');
  }

  async guardar(): Promise<void> {
    if (this.formulario.invalid || this.guardando()) return;
    this.cuentaCreada.set(null);
    const datos = this.formulario.getRawValue();
    const nombre = datos.nombre.trim();
    const correo = datos.correo.trim().toLowerCase();
    const uidEditando = datos.uidManual.trim();
    const rol = this.esDirector() ? 'docente' : datos.rol;
    const asignaciones = rol === 'docente' ? this.asignacionesSeleccionadas() : [];
    const colegios = [...new Set([...this.seleccionados(), ...asignaciones.map((item) => item.colegioId)])];
    const cursos = [...new Set(asignaciones.map((item) => item.cursoId))];
    if (!colegios.length) {
      this.error.set('Selecciona al menos un colegio o asigna un curso al usuario.');
      return;
    }
    if (rol === 'docente' && !asignaciones.length) {
      this.error.set('Selecciona al menos un curso y materia para el docente.');
      return;
    }
    if (!uidEditando && (!correo || datos.clave.length < 6)) {
      this.error.set('Ingresa un correo y una clave de al menos 6 caracteres para crear la cuenta.');
      return;
    }
    this.guardando.set(true);
    this.error.set('');
    this.aviso.set('');
    const perfil = {
      nombre,
      correo,
      rol,
      colegios,
      ...(cursos.length ? { cursos } : {}),
      ...(rol === 'docente' ? { rutas: [...this.rutasSeleccionadas()] } : {}),
      ...(rol === 'docente' ? { asignaciones } : {}),
    };
    try {
      let uid = uidEditando;
      if (uidEditando) {
        await this.datos.guardarPerfilDocente(uidEditando, perfil);
      } else {
        const creado = await this.datos.crearDocente({
          nombre,
          correo,
          clave: datos.clave,
          rol,
          colegios,
          cursos,
          rutas: rol === 'docente' ? [...this.rutasSeleccionadas()] : undefined,
          asignaciones: rol === 'docente' ? asignaciones : undefined,
        });
        uid = creado.uid;
      }
      await this.datos.asignarDocenteACursos({
        uid,
        nombre,
        asignacionesNuevas: asignaciones,
        asignacionesAnteriores: this.asignacionesAnteriores(),
        cursos: this.cursos(),
      });
      this.cuentaCreada.set({ uid, nombre, correo });
      this.reiniciar();
      this.aviso.set('El usuario y sus asignaciones se guardaron correctamente.');
    } catch (error) {
      const mensaje = (error as { message?: string })?.message ?? '';
      this.error.set(
        mensaje.startsWith('Firebase:')
          ? 'No se pudo crear la cuenta de acceso. Verifica que el correo no esté ya registrado y los permisos.'
          : 'No se pudo guardar el usuario. Verifica los permisos y los datos.',
      );
    } finally {
      this.guardando.set(false);
    }
  }

  async eliminar(docente: UsuarioDocente): Promise<void> {
    const confirmado = window.confirm(
      `¿Eliminar al docente «${docente.nombre}»?\n\nSolo se permite si no tiene cursos asignados.`,
    );
    if (!confirmado) return;
    this.eliminandoUid.set(docente.uid);
    this.error.set('');
    this.aviso.set('');
    try {
      await this.datos.eliminarDocente(docente.uid);
      this.aviso.set(`Se eliminó el perfil de ${docente.nombre}.`);
    } catch (error) {
      const mensaje = (error as { message?: string })?.message ?? '';
      this.error.set(mensaje || 'No se pudo eliminar al docente.');
    } finally {
      this.eliminandoUid.set(null);
    }
  }
}
