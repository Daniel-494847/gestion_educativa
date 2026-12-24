import { Component, DestroyRef, ElementRef, ViewChild, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed, toObservable } from '@angular/core/rxjs-interop';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { combineLatest, of, switchMap } from 'rxjs';
import { AuthService } from '../../core/auth/auth.service';
import { ColegioActivoService } from '../../core/services/colegio-activo.service';
import { CursoActualService } from '../../core/services/curso-actual.service';
import { DatosService } from '../../core/services/datos.service';
import { UsuarioPerfil } from '../../models/academico.model';
import {
  CAMPOS_CURRICULARES,
  areasPorDefecto,
} from '../../core/utils/curso.util';
import {
  CAMPOS_CABECERA,
  CASILLAS_HACER,
  CASILLAS_SABER,
  CANTIDAD_FILAS,
  CANTIDAD_FECHAS,
  COLUMNAS_ASISTENCIA,
  PESTANAS_REGISTRO,
  PERIODOS_FILAS,
  RegistroOficialDatos,
  TRIMESTRES_2026,
  TRIMESTRES_VISTA_PREVIA,
  DimensionNota,
  calcularAnual,
  calcularEdad,
  calcularTrimestre,
  normalizarFechasAsistencia,
  normalizarMarcasAsistencia,
  observacionPorNota,
  porcentajeTemas,
  registroVacio,
  resumenPeriodo,
  totalesAsistencia,
  validarNota,
  MarcaAsistencia,
} from './registro-calculos.util';

const RUTA_ESCUDO_RESPALDO = 'escudo-colegio.jpg';

const MARCAS_ASISTENCIA: Record<string, MarcaAsistencia> = {
  '': '',
  '.': '.',
  L: 'L',
  F: 'F',
  A: 'A',
};

@Component({
  selector: 'app-registro-oficial',
  standalone: true,
  imports: [FormsModule, RouterLink],
  templateUrl: './registro-oficial.component.html',
  styleUrl: './registro-oficial.component.css',
})
export class RegistroOficialComponent {
  private readonly datos = inject(DatosService);
  private readonly auth = inject(AuthService);
  private readonly route = inject(ActivatedRoute);
  private readonly destroyRef = inject(DestroyRef);
  readonly colegioActivo = inject(ColegioActivoService);
  readonly cursoActual = inject(CursoActualService);

  readonly pestanas = PESTANAS_REGISTRO;
  readonly campos = CAMPOS_CABECERA;
  readonly trimestres = TRIMESTRES_2026;
  readonly trimestresVistaPrevia = TRIMESTRES_VISTA_PREVIA;
  readonly periodosFilas = PERIODOS_FILAS;
  readonly columnasAsistencia = Array.from({ length: COLUMNAS_ASISTENCIA }, (_, i) => i);
  readonly columnasEvaluacion = Array.from({ length: 25 }, (_, i) => i);
  readonly columnasSeparador = Array.from({ length: 21 }, (_, i) => i);
  readonly columnasParalelo = Array.from({ length: 23 }, (_, i) => i);
  readonly columnasCabeceraVacia = Array.from({ length: 24 }, (_, i) => i);
  readonly etiquetasSaberPrimerTrimestre = [
    'EXAMEN DE CANTO I',
    'EXAMEN DE CANTO II',
    'EXAMEN ESCRITO I',
    'EXAMEN ESCRITO II',
    'PART. ENTRADA OCTAVIANA',
    '',
    '',
    '',
    '',
  ];
  readonly etiquetasHacerPrimerTrimestre = [
    'TRABAJO PRACTICO I',
    'TRABAJO PRACTICO II',
    'TRABAJO PRACTICO III',
    'TRABAJO PRACTICO IV',
    '',
    '',
    '',
    '',
    '',
    '',
  ];
  readonly casillasSaber = Array.from({ length: CASILLAS_SABER }, (_, i) => i);
  readonly casillasHacer = Array.from({ length: CASILLAS_HACER }, (_, i) => i);
  readonly columnasHojaAsistencia = Array.from(
    { length: COLUMNAS_ASISTENCIA + 7 },
    (_, i) => i,
  );
  @ViewChild('tablaScroll') tablaScroll?: ElementRef<HTMLDivElement>;

  readonly pestana = signal(0); // Empieza en Filiación para escribir la cabecera común.
  readonly filaSeleccionada = signal<number | null>(null);
  readonly diaSeleccionado = signal(2);
  readonly version = signal(0); // Fuerza recálculo al editar celdas.
  readonly cargando = signal(true);
  readonly guardando = signal(false);
  readonly sucio = signal(false);
  readonly error = signal('');
  readonly errorMarca = signal('');
  readonly erroresNotas = signal<Record<string, string>>({});
  readonly aviso = signal('');
  readonly notasInvalidas = computed(() => Object.keys(this.erroresNotas()).length > 0);
  readonly escudoUrl = computed(
    () => this.colegioActivo.colegio()?.escudoBase64 || RUTA_ESCUDO_RESPALDO,
  );

  model: RegistroOficialDatos = registroVacio({});

  readonly camposCabecera = computed(() => {
    this.version();
    const colegio = this.colegioActivo.colegio();
    const lista = colegio?.campos?.length ? colegio.campos : [...CAMPOS_CURRICULARES];
    const actual = this.model.cabecera['Campo'];
    return actual && !lista.includes(actual) ? [actual, ...lista] : lista;
  });

  readonly areasCabecera = computed(() => {
    this.version();
    const colegio = this.colegioActivo.colegio();
    const lista = colegio?.areas?.length
      ? colegio.areas
      : areasPorDefecto(colegio?.nivel ?? 'Primaria');
    const actual = this.model.cabecera['Área'];
    return actual && !lista.includes(actual) ? [actual, ...lista] : lista;
  });

  readonly gestion = computed(() => {
    this.version();
    return Number(this.model.cabecera['Gestión']) || 2026;
  });

  readonly totalMasculino = computed(() => {
    this.version();
    return this.model.estudiantes.filter((fila) => fila.genero === 'M' && fila.apellidos.trim()).length;
  });

  readonly totalFemenino = computed(() => {
    this.version();
    return this.model.estudiantes.filter((fila) => fila.genero === 'F' && fila.apellidos.trim()).length;
  });

  readonly resultados = computed(() => {
    this.version();
    return [0, 1, 2].map((t) =>
      this.model.estudiantes.map((_, f) =>
        calcularTrimestre(
          this.model.notas[t]?.[f] ?? {},
          this.model.asistencia[t]?.[f] ?? {},
          this.model.fechas[t] ?? [],
        ),
      ),
    );
  });

  readonly anuales = computed(() => {
    const resultados = this.resultados();
    return this.model.estudiantes.map((_, f) => {
      const nota = calcularAnual(resultados.map((trim) => trim[f].trimestral));
      return { nota, observacion: observacionPorNota(nota) };
    });
  });

  readonly resumenes = computed(() => {
    this.version();
    const generos = this.model.estudiantes.map((fila) => fila.genero);
    const estudiantesPresentes = this.model.estudiantes.map((fila) => Boolean(fila.apellidos.trim()));
    return [0, 1, 2, 3].map((periodo) => {
      const situaciones =
        periodo === 3
          ? this.anuales().map((item) =>
              item.nota === null ? '' : item.nota >= 51 ? 'PROMOVIDO' : 'RETENIDO',
            )
          : this.resultados()[periodo].map((item) => item.situacion);
      const promedios =
        periodo === 3
          ? this.anuales().map((item) => item.nota)
          : this.resultados()[periodo].map((item) => item.trimestral);
      return resumenPeriodo(situaciones, generos, promedios, estudiantesPresentes);
    });
  });

  readonly porcentajesTemas = computed(() => {
    this.version();
    return [0, 1, 2].map((t) =>
      porcentajeTemas(this.model.temasAvanzados[t] ?? null, this.model.temasProgramadosAnual),
    );
  });

  readonly totalTemasAvanzados = computed(() => {
    this.version();
    const valores = this.model.temasAvanzados.filter((valor): valor is number => valor !== null);
    return valores.length ? valores.reduce((suma, valor) => suma + valor, 0) : null;
  });

  readonly porcentajeTotalTemas = computed(() =>
    porcentajeTemas(this.totalTemasAvanzados(), this.model.temasProgramadosAnual),
  );

  readonly fechasAsistenciaActual = computed(() => {
    this.version();
    const trimestre = this.trimestreAsistenciaActual();
    return trimestre === null ? [] : this.model.fechas[trimestre] ?? [];
  });

  constructor() {
    // Cada opción del sidebar abre la pestaña correspondiente del registro oficial.
    this.route.queryParamMap
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe((params) => {
        const indice = Number(params.get('pestana'));
        if (Number.isInteger(indice) && indice >= 0 && indice < this.pestanas.length) {
          this.pestana.set(indice);
        }
      });

    combineLatest([this.auth.usuario$, toObservable(this.cursoActual.curso)])
      .pipe(
        takeUntilDestroyed(this.destroyRef),
        switchMap(([usuario, curso]) => {
          if (!usuario || !curso) {
            this.cargando.set(false);
            return of(null);
          }
          this.cargando.set(true);
          const perfil$ = this.datos.observarDocumento<UsuarioPerfil>(['usuarios', usuario.uid]);
          const registro$ = this.datos.observarRegistroOficial(curso.colegioId, curso.id);
          return combineLatest([perfil$, registro$]);
        }),
      )
      .subscribe({
        next: (resultado) => {
          this.cargando.set(false);
          if (!resultado) return;
          const [perfil, guardado] = resultado;
          if (guardado) {
            this.model = this.normalizar(guardado);
          } else if (!this.sucio()) {
            this.model = registroVacio(this.cabeceraInicial(perfil));
          }
          this.version.update((valor) => valor + 1);
        },
        error: () => {
          this.cargando.set(false);
          this.error.set('No se pudo cargar el registro oficial del curso.');
        },
      });
  }

  /** Completa campos nuevos sin borrar los datos ya guardados. */
  private normalizar(datos: RegistroOficialDatos): RegistroOficialDatos {
    const base = registroVacio({});
    const estudiantesGuardados = datos.estudiantes ?? [];
    const asistenciaGuardada = [0, 1, 2].map((t) => datos.asistencia?.[t] ?? base.asistencia[t]);
    const notasGuardadas = [0, 1, 2].map((t) => datos.notas?.[t] ?? base.notas[t]);
    const observacionesGuardadas = datos.observaciones ?? base.observaciones;
    const gestionGuardada = Number(datos.cabecera?.['Gestión']) || 2026;
    return {
      ...base,
      ...datos,
      cabecera: { ...base.cabecera, ...(datos.cabecera ?? {}) },
      estudiantes: Array.from({ length: CANTIDAD_FILAS }, (_, i) => ({
        ...base.estudiantes[0],
        ...(estudiantesGuardados[i] ?? {}),
      })),
      fechas: [0, 1, 2].map((t) =>
        normalizarFechasAsistencia(datos.fechas?.[t], t, gestionGuardada),
      ),
      asistencia: [0, 1, 2].map((t) =>
        normalizarMarcasAsistencia(
          asistenciaGuardada[t],
          t,
          datos.fechas?.[t]?.length ?? CANTIDAD_FECHAS[t],
        ),
      ),
      notas: [0, 1, 2].map((t) =>
        Array.from({ length: CANTIDAD_FILAS }, (_, f) => notasGuardadas[t][f] ?? {}),
      ),
      actividades: [0, 1, 2].map((t) => ({
        saber: datos.actividades?.[t]?.saber ?? base.actividades[t].saber,
        hacer: datos.actividades?.[t]?.hacer ?? base.actividades[t].hacer,
      })),
      observaciones: Array.from(
        { length: CANTIDAD_FILAS },
        (_, f) => observacionesGuardadas[f] ?? '',
      ),
      temasAvanzados: datos.temasAvanzados ?? base.temasAvanzados,
      excedentes: {
        estudiantes:
          datos.excedentes?.estudiantes ??
          estudiantesGuardados.slice(CANTIDAD_FILAS),
        asistencia:
          datos.excedentes?.asistencia ??
          [0, 1, 2].map((t) => asistenciaGuardada[t].slice(CANTIDAD_FILAS)),
        notas:
          datos.excedentes?.notas ??
          [0, 1, 2].map((t) => notasGuardadas[t].slice(CANTIDAD_FILAS)),
        observaciones:
          datos.excedentes?.observaciones ??
          observacionesGuardadas.slice(CANTIDAD_FILAS),
      },
    };
  }

  private cabeceraInicial(perfil: UsuarioPerfil | null): Record<string, string> {
    const colegio = this.colegioActivo.colegio();
    const curso = this.cursoActual.curso();
    return {
      'Unidad educativa': colegio?.nombre ?? '',
      'Director(a)': colegio?.director ?? '',
      'Maestro(a)': perfil?.nombre ?? '',
      Nivel: curso?.nivel ?? colegio?.nivel ?? '',
      Campo: colegio?.campos?.[0] ?? '',
      'Área': this.cursoActual.materia()?.nombre ?? colegio?.areas?.[0] ?? '',
      Grado: curso?.grado ?? '',
      Paralelo: curso?.paralelo ?? '',
      Gestión: String(curso?.gestion ?? 2026),
    };
  }

  // Marca cambios y recalcula totales y promedios.
  cambio(): void {
    this.version.update((valor) => valor + 1);
    this.sucio.set(true);
  }

  errorNota(trimestre: number, fila: number, clave: string): string {
    return this.erroresNotas()[`${trimestre}-${fila}-${clave}`] ?? '';
  }

  cambiarNota(
    trimestre: number,
    fila: number,
    clave: string,
    dimension: DimensionNota,
    evento: Event,
  ): void {
    const input = evento.target;
    if (!(input instanceof HTMLInputElement)) return;
    const id = `${trimestre}-${fila}-${clave}`;
    const valor = input.value;
    const mensaje = validarNota(dimension, valor);
    if (mensaje) {
      this.erroresNotas.update((errores) => ({ ...errores, [id]: mensaje }));
      input.value = this.model.notas[trimestre][fila][clave] ?? '';
      return;
    }
    const errores = { ...this.erroresNotas() };
    delete errores[id];
    this.erroresNotas.set(errores);
    this.model.notas[trimestre][fila][clave] = valor === '' ? null : valor;
    this.cambio();
  }

  seleccionarPestana(indice: number): void {
    this.pestana.set(Math.max(0, Math.min(this.pestanas.length - 1, indice)));
    this.irAlInicio();
  }

  pestanaAnterior(): void {
    this.seleccionarPestana(this.pestana() - 1);
  }

  pestanaSiguiente(): void {
    this.seleccionarPestana(this.pestana() + 1);
  }

  /** Lleva la vista al inicio (arriba y primera columna) de la tabla. */
  irAlInicio(): void {
    this.tablaScroll?.nativeElement.scrollTo({ left: 0, top: 0, behavior: 'smooth' });
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  /** Lleva la vista al final (abajo y última columna) de la tabla. */
  irAlFinal(): void {
    const tabla = this.tablaScroll?.nativeElement;
    tabla?.scrollTo({ left: tabla.scrollWidth, top: tabla.scrollHeight, behavior: 'smooth' });
    window.scrollTo({ top: document.body.scrollHeight, behavior: 'smooth' });
  }

  edad(fila: number): string {
    return calcularEdad(this.model.estudiantes[fila]?.fechaNac ?? '');
  }

  claseFiliacion(fila: number, columna: number): string {
    if (columna === 0) return fila % 3 === 0 ? 'c19' : 'c24';
    if (fila === 0) return ['c20', 'c20', 'c21', 'c22', 'c22', 'c23', 'c23'][columna - 1];
    if (columna === 1) return fila < 29 ? 'c20' : 'c26';
    if (columna === 2) return fila < 29 ? 'c20' : fila < 35 ? 'c27' : 'c29';
    if (columna === 3) return fila < 29 ? 'c21' : fila < 35 ? 'c28' : 'c25';
    if (columna === 4) return fila === 0 ? 'c22' : 'c25';
    if (columna === 5) return 'c22';
    return fila === 0 ? 'c23' : 'c26';
  }

  totalAsistencia(t: number, fila: number) {
    return totalesAsistencia(this.model.asistencia[t]?.[fila] ?? {}, this.model.fechas[t] ?? []);
  }

  cambiarMarca(t: number, fila: number, dia: number, valor: string): void {
    const marca = MARCAS_ASISTENCIA[valor.toUpperCase()];
    if (marca === undefined) {
      this.model.asistencia[t][fila][String(dia)] = '';
      this.errorMarca.set('Marca inválida. Usa ., L, F o A.');
    } else {
      this.model.asistencia[t][fila][String(dia)] = marca;
      this.errorMarca.set('');
    }
    this.cambio();
  }

  esPestanaAsistencia(): boolean {
    return [1, 3, 5].includes(this.pestana());
  }

  trimestreAsistenciaActual(): number | null {
    const pestaña = this.pestana();
    return pestaña === 1 ? 0 : pestaña === 3 ? 1 : pestaña === 5 ? 2 : null;
  }

  fechaPeriodo(fecha: string): string {
    return fecha.replace(/\//g, ' - ');
  }

  puedeMarcarPresentesATodos(): boolean {
    const trimestre = this.trimestreAsistenciaActual();
    return trimestre !== null &&
      Boolean(this.model.fechas[trimestre]?.[this.diaSeleccionado()]) &&
      this.model.estudiantes.some((fila) => Boolean(fila.apellidos.trim()));
  }

  marcarPresentesATodos(): void {
    const trimestre = this.trimestreAsistenciaActual();
    const dia = this.diaSeleccionado();
    if (trimestre === null) return;
    if (!this.model.fechas[trimestre]?.[dia]) {
      this.errorMarca.set('Selecciona una fecha para marcar presentes a todos.');
      return;
    }
    if (!this.model.estudiantes.some((fila) => fila.apellidos.trim())) {
      this.errorMarca.set('No hay estudiantes registrados para marcar presentes.');
      return;
    }
    this.model.estudiantes.forEach((fila, i) => {
      if (fila.apellidos.trim()) this.model.asistencia[trimestre][i][String(dia)] = '.';
    });
    this.errorMarca.set('');
    this.cambio();
  }

  efectivos(periodo: number, genero: 'M' | 'F' | 'T'): number {
    const resumen = this.resumenes()[periodo];
    return genero === 'M'
      ? resumen.efectivosM
      : genero === 'F'
        ? resumen.efectivosF
        : resumen.efectivosT;
  }

  irAFilaVacia(): void {
    const fila = this.model.estudiantes.findIndex((estudiante) => !estudiante.apellidos.trim());
    if (fila < 0) {
      this.error.set(`El registro admite hasta ${CANTIDAD_FILAS} filas de estudiantes.`);
      return;
    }
    this.filaSeleccionada.set(fila);
    this.aviso.set(`Fila ${fila + 1} lista para ingresar datos.`);
    const elemento = this.tablaScroll?.nativeElement.querySelector(
      `[data-estudiante-index="${fila}"]`,
    );
    elemento?.scrollIntoView({ block: 'center' });
    elemento?.querySelector<HTMLInputElement | HTMLSelectElement>('input, select')?.focus();
  }

  seleccionarFila(valor: number | null): void {
    this.filaSeleccionada.set(valor);
  }

  eliminarFilaSeleccionada(): void {
    const fila = this.filaSeleccionada();
    if (fila === null || !this.model.estudiantes[fila]) return;
    const nombre = this.model.estudiantes[fila].apellidos.trim() || `fila ${fila + 1}`;
    if (!window.confirm(`¿Eliminar ${nombre} y sus datos del registro?`)) return;
    this.model.estudiantes.splice(fila, 1);
    this.model.estudiantes.push({
      apellidos: '',
      ci: '',
      genero: '',
      fechaNac: '',
      nombrePadre: '',
      telefonoPadre: '',
    });
    for (let t = 0; t < 3; t++) {
      this.model.asistencia[t].splice(fila, 1);
      this.model.asistencia[t].push({});
      this.model.notas[t].splice(fila, 1);
      this.model.notas[t].push({});
    }
    this.model.observaciones.splice(fila, 1);
    this.model.observaciones.push('');
    this.erroresNotas.set({});
    this.filaSeleccionada.set(null);
    this.cambio();
  }

  /** Abre el diálogo de impresión; el usuario elige impresora o "Guardar como PDF". */
  imprimir(): void {
    window.print();
  }

  /** Abre el diálogo de impresión con destino "Guardar como PDF" cuando el navegador lo permita. */
  descargarPdf(): void {
    window.print();
  }

  async guardar(): Promise<void> {
    const curso = this.cursoActual.curso();
    if (!curso || this.guardando()) return;
    if (Object.keys(this.erroresNotas()).length) {
      this.error.set('Corrige las calificaciones inválidas antes de guardar.');
      return;
    }
    this.guardando.set(true);
    this.error.set('');
    this.aviso.set('');
    try {
      await this.datos.guardarRegistroOficial(curso.colegioId, curso.id, this.model);
      this.sucio.set(false);
      this.aviso.set('El registro oficial se guardó correctamente.');
    } catch {
      this.error.set('No se pudo guardar el registro. Verifica tu conexión y permisos.');
    } finally {
      this.guardando.set(false);
    }
  }
}
