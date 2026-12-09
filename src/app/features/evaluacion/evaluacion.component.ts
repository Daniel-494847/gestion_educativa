import { Component, effect, inject, signal, untracked } from '@angular/core';
import { CalculosService } from '../../core/services/calculos.service';
import { CursoActualService } from '../../core/services/curso-actual.service';
import { DatosService } from '../../core/services/datos.service';
import {
  ConfigCurso,
  Estudiante,
  NotasEstudiante,
  RegistroEvaluacion,
  Trimestre,
} from '../../models/academico.model';

type DimensionNombre = 'ser' | 'saber' | 'hacer';
interface DocumentoEvaluacion extends Record<string, unknown>, RegistroEvaluacion {
  trimestre: Trimestre;
}

@Component({
  selector: 'app-evaluacion',
  standalone: true,
  templateUrl: './evaluacion.component.html',
})
export class EvaluacionComponent {
  private readonly datos = inject(DatosService);
  readonly cursoActual = inject(CursoActualService);
  readonly calculos = inject(CalculosService);
  readonly estudiantes = signal<Estudiante[]>([]);
  readonly area = signal('');
  readonly trimestre = signal<Trimestre>('t1');
  readonly registro = signal<RegistroEvaluacion>({
    criterios: { ser: [], saber: [], hacer: [] },
    notas: {},
  });
  readonly guardando = signal(false);
  readonly error = signal('');
  readonly mensaje = signal('');
  readonly trimestres: Trimestre[] = ['t1', 't2', 't3'];
  readonly dimensiones: DimensionNombre[] = ['ser', 'saber', 'hacer'];

  constructor() {
    effect((onCleanup) => {
      const curso = this.cursoActual.curso();
      const area = this.area();
      const trimestre = this.trimestre();
      this.estudiantes.set([]);
      this.registro.set({ criterios: { ser: [], saber: [], hacer: [] }, notas: {} });
      this.error.set('');
      this.mensaje.set('');
      if (!curso) return;
      if (!area || !curso.config.areas.includes(area)) {
        this.area.set(curso.config.areas[0] ?? '');
        return;
      }
      if (!curso.config.areas.length) return;
      const path = [
        'colegios',
        curso.colegioId,
        'cursos',
        curso.id,
        'evaluaciones',
        `${this.slug(area)}_${trimestre}`,
      ];
      const suscripciones = untracked(() => [
        this.datos.observarEstudiantes(curso.colegioId, curso.id).subscribe({
          next: (estudiantes) => {
            this.estudiantes.set(estudiantes);
            this.asegurarNotas(estudiantes);
          },
          error: () => this.error.set('No se pudo cargar la lista de estudiantes.'),
        }),
        this.datos.observarDocumento<DocumentoEvaluacion>(path).subscribe({
          next: (documento) => {
            const base = this.registroInicial(curso.config);
            if (documento) {
              const criteriosDoc = documento.criterios;
              const registro: RegistroEvaluacion = {
                criterios: {
                  ser: Array.isArray(criteriosDoc?.ser) ? criteriosDoc.ser : base.criterios.ser,
                  saber: Array.isArray(criteriosDoc?.saber) ? criteriosDoc.saber : base.criterios.saber,
                  hacer: Array.isArray(criteriosDoc?.hacer) ? criteriosDoc.hacer : base.criterios.hacer,
                },
                notas: documento.notas ?? base.notas,
              };
              this.registro.set(registro);
              this.asegurarNotas(this.estudiantes());
            } else {
              this.registro.set(base);
              this.asegurarNotas(this.estudiantes());
            }
          },
          error: () => this.error.set('No se pudieron cargar las notas del área.'),
        }),
      ]);
      onCleanup(() => suscripciones.forEach((suscripcion) => suscripcion.unsubscribe()));
    });
  }

  bloqueado(): boolean {
    return this.cursoActual.curso()?.trimestres[this.trimestre()]?.estado === 'bloqueado';
  }

  notas(estudianteId: string): NotasEstudiante {
    return this.registro().notas[estudianteId] ?? this.notasVacias();
  }

  resultado(estudianteId: string) {
    const curso = this.cursoActual.curso();
    return curso ? this.calculos.evaluar(this.notas(estudianteId), curso.config) : null;
  }

  maximo(dimension: DimensionNombre | 'auto'): number {
    return this.cursoActual.curso()?.config.dimensiones[dimension].max ?? 0;
  }

  seleccionarArea(evento: Event): void {
    if (evento.target instanceof HTMLSelectElement) this.area.set(evento.target.value);
  }

  seleccionarTrimestre(evento: Event): void {
    if (evento.target instanceof HTMLSelectElement) this.trimestre.set(evento.target.value as Trimestre);
  }

  actualizarNota(estudianteId: string, dimension: DimensionNombre | 'auto', indice: number, evento: Event): void {
    if (!(evento.target instanceof HTMLInputElement) || this.bloqueado()) return;
    const texto = evento.target.value.trim();
    const valor = texto === '' ? null : Number(texto);
    if (
      valor !== null &&
      (!Number.isInteger(valor) || valor < 0 || valor > this.maximo(dimension))
    ) {
      this.error.set(`La nota debe ser un número entero entre 0 y ${this.maximo(dimension)}.`);
      evento.target.value =
        dimension === 'auto' ? String(this.notas(estudianteId).auto ?? '') : String(this.notas(estudianteId)[dimension][indice] ?? '');
      return;
    }
    this.error.set('');
    this.mensaje.set('');
    this.registro.update((registro) => {
      const notas = { ...registro.notas };
      const actual = { ...this.notas(estudianteId) };
      if (dimension === 'auto') actual.auto = valor;
      else {
        const valores = [...actual[dimension]];
        valores[indice] = valor;
        actual[dimension] = valores;
      }
      notas[estudianteId] = actual;
      return { ...registro, notas };
    });
  }

  agregarCriterio(dimension: DimensionNombre): void {
    if (this.bloqueado()) return;
    const nombre = window.prompt(`Nombre del nuevo criterio de ${dimension.toUpperCase()}:`);
    if (!nombre?.trim()) return;
    this.registro.update((registro) => ({
      criterios: {
        ...registro.criterios,
        [dimension]: [...registro.criterios[dimension], { nombre: nombre.trim() }],
      },
      notas: Object.fromEntries(
        Object.entries(registro.notas).map(([id, notas]) => [
          id,
          { ...notas, [dimension]: [...notas[dimension], null] },
        ]),
      ),
    }));
    this.mensaje.set('El criterio se añadió. Guarda para conservar el cambio.');
  }

  renombrarCriterio(dimension: DimensionNombre, indice: number): void {
    if (this.bloqueado()) return;
    const criterio = this.registro().criterios[dimension][indice];
    const nombre = window.prompt('Nombre del criterio:', criterio.nombre);
    if (!nombre?.trim()) return;
    this.registro.update((registro) => {
      const criterios = [...registro.criterios[dimension]];
      criterios[indice] = { nombre: nombre.trim() };
      return { ...registro, criterios: { ...registro.criterios, [dimension]: criterios } };
    });
  }

  eliminarCriterio(dimension: DimensionNombre, indice: number): void {
    if (this.bloqueado()) return;
    const perdidas = Object.values(this.registro().notas).filter(
      (notas) => notas[dimension][indice] !== null && notas[dimension][indice] !== undefined,
    ).length;
    const detalle = perdidas ? ` Se perderán ${perdidas} notas.` : '';
    if (!window.confirm(`¿Eliminar este criterio?${detalle}`)) return;
    this.registro.update((registro) => ({
      criterios: {
        ...registro.criterios,
        [dimension]: registro.criterios[dimension].filter((_, actual) => actual !== indice),
      },
      notas: Object.fromEntries(
        Object.entries(registro.notas).map(([id, notas]) => [
          id,
          { ...notas, [dimension]: notas[dimension].filter((_, actual) => actual !== indice) },
        ]),
      ),
    }));
  }

  async guardar(): Promise<void> {
    const curso = this.cursoActual.curso();
    const area = this.area();
    if (!curso || !area || this.bloqueado() || this.guardando()) return;
    const errores = Object.entries(this.registro().notas).flatMap(([id, notas]) =>
      this.calculos.validarNotas(notas, curso.config).map((error) => `${id}: ${error}`),
    );
    if (errores.length) {
      this.error.set('Hay notas fuera de los límites permitidos. Revísalas antes de guardar.');
      return;
    }
    this.guardando.set(true);
    this.error.set('');
    try {
      await this.datos.guardarEvaluacion({
          colegioId: curso.colegioId,
          cursoId: curso.id,
          trimestre: this.trimestre(),
          area,
          ...this.registro(),
        });
      this.mensaje.set('La evaluación se guardó correctamente.');
    } catch {
      this.error.set('No se guardaron las notas. Verifica el trimestre y los permisos del curso.');
    } finally {
      this.guardando.set(false);
    }
  }

  private asegurarNotas(estudiantes: Estudiante[]): void {
    const criterios = this.registro().criterios;
    this.registro.update((registro) => {
      const notas = { ...registro.notas };
      for (const estudiante of estudiantes) {
        const actual = notas[estudiante.id] ?? this.notasVacias();
        notas[estudiante.id] = {
          ser: this.ajustarNotas(actual.ser, criterios.ser.length),
          saber: this.ajustarNotas(actual.saber, criterios.saber.length),
          hacer: this.ajustarNotas(actual.hacer, criterios.hacer.length),
          auto: actual.auto ?? null,
        };
      }
      return { ...registro, notas };
    });
  }

  private registroInicial(config: ConfigCurso): RegistroEvaluacion {
    const criterios = {
      ser: this.criteriosIniciales('Ser', config.dimensiones.ser.criterios),
      saber: this.criteriosIniciales('Saber', config.dimensiones.saber.criterios),
      hacer: this.criteriosIniciales('Hacer', config.dimensiones.hacer.criterios),
    };
    return {
      criterios,
      notas: Object.fromEntries(
        this.estudiantes().map((estudiante) => [
          estudiante.id,
          {
            ser: Array.from({ length: criterios.ser.length }, () => null),
            saber: Array.from({ length: criterios.saber.length }, () => null),
            hacer: Array.from({ length: criterios.hacer.length }, () => null),
            auto: null,
          },
        ]),
      ),
    };
  }

  private criteriosIniciales(nombre: string, cantidad: number): { nombre: string }[] {
    return Array.from({ length: cantidad }, (_, indice) => ({ nombre: `${nombre} ${indice + 1}` }));
  }

  private ajustarNotas(notas: (number | null)[], cantidad: number): (number | null)[] {
    return Array.from({ length: cantidad }, (_, indice) => notas[indice] ?? null);
  }

  private notasVacias(): NotasEstudiante {
    const criterios = this.registro().criterios;
    return {
      ser: Array.from({ length: criterios.ser.length }, () => null),
      saber: Array.from({ length: criterios.saber.length }, () => null),
      hacer: Array.from({ length: criterios.hacer.length }, () => null),
      auto: null,
    };
  }

  private slug(area: string): string {
    return area
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .toLocaleLowerCase('es')
      .replace(/[^a-z0-9]+/g, '_')
      .replace(/^_|_$/g, '');
  }
}
