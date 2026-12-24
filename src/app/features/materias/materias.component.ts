import { Component, DestroyRef, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { ColegioActivoService } from '../../core/services/colegio-activo.service';
import { DatosService } from '../../core/services/datos.service';
import { AREAS_INICIALES, CAMPOS_CURRICULARES } from '../../core/utils/curso.util';
import { Materia, NivelEducativo } from '../../models/academico.model';

@Component({
  selector: 'app-materias',
  standalone: true,
  imports: [ReactiveFormsModule],
  templateUrl: './materias.component.html',
})
export class MateriasComponent {
  private readonly datos = inject(DatosService);
  private readonly destroyRef = inject(DestroyRef);
  private readonly formBuilder = inject(FormBuilder);
  readonly colegioActivo = inject(ColegioActivoService);

  readonly materias = signal<Materia[]>([]);
  readonly campos = computed(() => {
    const activos = this.colegioActivo.colegio()?.campos;
    return activos?.length ? activos : [...CAMPOS_CURRICULARES];
  });
  readonly areas = computed(() => {
    const activas = this.colegioActivo.colegio()?.areas;
    return activas?.length ? activas : AREAS_INICIALES;
  });
  readonly niveles: (NivelEducativo | 'Ambos')[] = ['Primaria', 'Secundaria', 'Ambos'];
  readonly guardando = signal(false);
  readonly editandoId = signal('');
  readonly error = signal('');
  readonly aviso = signal('');

  readonly formulario = this.formBuilder.nonNullable.group({
    nombre: ['', [Validators.required, Validators.maxLength(120)]],
    codigo: ['', Validators.maxLength(30)],
    nivel: ['Secundaria' as NivelEducativo | 'Ambos', Validators.required],
    campo: [CAMPOS_CURRICULARES[0] as string],
    area: [AREAS_INICIALES[0], Validators.required],
    detalle: [''],
    activa: [true],
  });

  constructor() {
    this.datos
      .observarMaterias()
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (materias) =>
          this.materias.set(
            [...materias].sort((a, b) => a.nombre.localeCompare(b.nombre)),
          ),
        error: () => this.error.set('No se pudieron cargar las materias.'),
      });
  }

  async guardar(): Promise<void> {
    if (this.formulario.invalid || this.guardando()) return;
    this.guardando.set(true);
    this.error.set('');
    this.aviso.set('');
    const datos = {
      nombre: this.formulario.controls.nombre.value.trim(),
      codigo: this.formulario.controls.codigo.value.trim(),
      nivel: this.formulario.controls.nivel.value,
      campo: this.formulario.controls.campo.value,
      area: this.formulario.controls.area.value,
      detalle: this.formulario.controls.detalle.value.trim(),
      activa: this.formulario.controls.activa.value,
    };
    try {
      const editando = this.editandoId();
      if (editando) {
        await this.datos.actualizarMateria(editando, datos);
        this.aviso.set('La materia se actualizó correctamente.');
      } else {
        await this.datos.crearMateria(datos);
        this.aviso.set('La materia se creó correctamente.');
      }
      this.cancelarEdicion();
    } catch {
      this.error.set('No se pudo guardar la materia. Verifica los permisos de administrador.');
    } finally {
      this.guardando.set(false);
    }
  }

  editar(materia: Materia): void {
    this.editandoId.set(materia.id);
    this.formulario.setValue({
      nombre: materia.nombre,
      codigo: materia.codigo ?? '',
      nivel: materia.nivel,
      campo: materia.campo || CAMPOS_CURRICULARES[0],
      area: materia.area || AREAS_INICIALES[0],
      detalle: materia.detalle ?? '',
      activa: materia.activa,
    });
    this.error.set('');
    this.aviso.set('');
  }

  cancelarEdicion(): void {
    this.editandoId.set('');
    this.formulario.reset({
      nombre: '',
      codigo: '',
      nivel: 'Secundaria',
      campo: CAMPOS_CURRICULARES[0],
      area: AREAS_INICIALES[0],
      detalle: '',
      activa: true,
    });
  }

  /** Permite completar un colegio ya creado con las materias oficiales del nivel. */
  async cargarMateriasPorDefecto(): Promise<void> {
    this.error.set('');
    this.aviso.set('');
    try {
      const nivel = this.colegioActivo.colegio()?.nivel ?? 'Primaria';
      const creadas = await this.datos.crearMateriasPorDefecto(nivel);
      this.aviso.set(
        creadas
          ? `Se añadieron ${creadas} materia(s) por defecto de ${nivel}.`
          : `Las materias por defecto de ${nivel} ya están registradas.`,
      );
    } catch {
      this.error.set('No se pudieron cargar las materias por defecto.');
    }
  }

  async eliminar(materia: Materia): Promise<void> {
    const confirmado = window.confirm(`¿Eliminar la materia «${materia.nombre}»?`);
    if (!confirmado) return;
    this.error.set('');
    this.aviso.set('');
    try {
      await this.datos.eliminarMateria(materia.id);
      if (this.editandoId() === materia.id) this.cancelarEdicion();
      this.aviso.set('La materia se eliminó.');
    } catch {
      this.error.set('No se pudo eliminar la materia.');
    }
  }
}
