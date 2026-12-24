import { Component, DestroyRef, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed, toObservable } from '@angular/core/rxjs-interop';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { combineLatest, of, switchMap } from 'rxjs';
import { AuthService } from '../../core/auth/auth.service';
import { DatosService } from '../../core/services/datos.service';
import { CursoActualService } from '../../core/services/curso-actual.service';
import {
  Actividad,
  AsignacionDocente,
  Materia,
  RolUsuario,
  TipoActividad,
  UsuarioPerfil,
} from '../../models/academico.model';

@Component({
  selector: 'app-actividades',
  standalone: true,
  imports: [ReactiveFormsModule],
  templateUrl: './actividades.component.html',
})
export class ActividadesComponent {
  private readonly datos = inject(DatosService);
  private readonly auth = inject(AuthService);
  private readonly destroyRef = inject(DestroyRef);
  private readonly formBuilder = inject(FormBuilder);
  readonly cursoActual = inject(CursoActualService);

  readonly tipos: TipoActividad[] = ['Enlace', 'Tarea', 'Material', 'Otro'];
  readonly actividades = signal<Actividad[]>([]);
  readonly materias = signal<Materia[]>([]);
  readonly asignaciones = signal<AsignacionDocente[]>([]);
  readonly rol = signal<RolUsuario | null>(null);
  readonly guardando = signal(false);
  readonly error = signal('');
  readonly aviso = signal('');
  private readonly uid = signal('');

  readonly formulario = this.formBuilder.nonNullable.group({
    titulo: ['', [Validators.required, Validators.maxLength(160)]],
    tipo: ['Enlace' as TipoActividad, Validators.required],
    materiaId: ['', Validators.required],
    descripcion: ['', Validators.maxLength(1000)],
    url: ['', Validators.maxLength(1000)],
    fecha: [new Date().toISOString().slice(0, 10), Validators.required],
  });

  readonly esAdminODirector = computed(
    () => this.rol() === 'administrador' || this.rol() === 'director',
  );

  readonly materiasDisponibles = computed(() => {
    const curso = this.cursoActual.curso();
    const todas = this.materias().filter((materia) => materia.activa);
    const asignaciones = this.asignaciones().filter(
      (item) => !curso || item.cursoId === curso.id,
    );
    if (!asignaciones.length) return todas;
    const ids = new Set(asignaciones.map((item) => item.materiaId));
    return todas.filter((materia) => ids.has(materia.id) || this.esAdminODirector());
  });

  readonly ordenadas = computed(() => {
    const permitidas = new Set(
      this.asignaciones()
        .filter((item) => item.cursoId === this.cursoActual.curso()?.id)
        .map((item) => item.materiaId),
    );
    const lista = this.actividades().filter(
      (actividad) =>
        this.esAdminODirector() ||
        permitidas.has(actividad.materiaId) ||
        (!actividad.materiaId && actividad.maestroUid === this.uid()),
    );
    return [...lista].sort((a, b) =>
      String(b.creadoEn ?? '').localeCompare(String(a.creadoEn ?? '')),
    );
  });

  constructor() {
    this.datos
      .observarMaterias()
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (materias) => this.materias.set(materias),
        error: () => undefined,
      });
    combineLatest([this.auth.usuario$, toObservable(this.cursoActual.curso)])
      .pipe(
        takeUntilDestroyed(this.destroyRef),
        switchMap(([usuario, curso]) => {
          if (!usuario) return of({ actividades: [] as Actividad[], asignaciones: [] as AsignacionDocente[] });
          this.uid.set(usuario.uid);
          void this.auth.obtenerRol(usuario).then((rol) => this.rol.set(rol));
          const perfil$ = this.datos
            .observarDocumento<UsuarioPerfil>(['usuarios', usuario.uid])
            .pipe(switchMap((perfil) => of(perfil?.asignaciones ?? [])));
          const actividades$ = curso
            ? this.datos.observarActividades(curso.colegioId, curso.id)
            : of([] as Actividad[]);
          return combineLatest([actividades$, perfil$]).pipe(
            switchMap(([actividades, asignaciones]) =>
              of({ actividades, asignaciones }),
            ),
          );
        }),
      )
      .subscribe({
        next: ({ actividades, asignaciones }) => {
          this.actividades.set(actividades);
          this.asignaciones.set(asignaciones);
          if (!this.formulario.controls.materiaId.value) {
            const primera = this.materiasDisponibles()[0];
            if (primera) this.formulario.controls.materiaId.setValue(primera.id);
          }
        },
        error: () => this.error.set('No se pudieron cargar las actividades del curso.'),
      });
  }

  esEnlaceSeguro(url: string): boolean {
    return /^https?:\/\//i.test(url.trim());
  }

  puedeEliminar(actividad: Actividad): boolean {
    return this.esAdminODirector() || actividad.maestroUid === this.uid();
  }

  async publicar(): Promise<void> {
    const curso = this.cursoActual.curso();
    if (!curso || this.formulario.invalid || this.guardando()) return;
    const datos = this.formulario.getRawValue();
    if (datos.tipo === 'Enlace' && !this.esEnlaceSeguro(datos.url)) {
      this.error.set('Para una actividad de tipo Enlace ingresa una URL que empiece con http:// o https://.');
      return;
    }
    const materia = this.materiasDisponibles().find((item) => item.id === datos.materiaId);
    this.guardando.set(true);
    this.error.set('');
    this.aviso.set('');
    try {
      await this.datos.crearActividad(curso.colegioId, curso.id, {
        titulo: datos.titulo.trim(),
        tipo: datos.tipo,
        descripcion: datos.descripcion.trim(),
        url: datos.url.trim(),
        fecha: datos.fecha,
        materiaId: datos.materiaId,
        materiaNombre: materia?.nombre ?? '',
        maestroUid: this.uid(),
      });
      this.formulario.reset({
        titulo: '',
        tipo: 'Enlace',
        materiaId: datos.materiaId,
        descripcion: '',
        url: '',
        fecha: new Date().toISOString().slice(0, 10),
      });
      this.aviso.set('La actividad se publicó correctamente.');
    } catch {
      this.error.set('No se pudo publicar la actividad. Verifica los permisos y los datos.');
    } finally {
      this.guardando.set(false);
    }
  }

  async eliminar(actividad: Actividad): Promise<void> {
    const curso = this.cursoActual.curso();
    if (!curso || !this.puedeEliminar(actividad)) return;
    const confirmado = window.confirm(`¿Eliminar la actividad «${actividad.titulo}»?`);
    if (!confirmado) return;
    this.error.set('');
    this.aviso.set('');
    try {
      await this.datos.eliminarActividad(curso.colegioId, curso.id, actividad.id);
      this.aviso.set('La actividad se eliminó.');
    } catch {
      this.error.set('No se pudo eliminar la actividad.');
    }
  }
}
