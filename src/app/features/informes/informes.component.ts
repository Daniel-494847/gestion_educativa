import { DecimalPipe } from '@angular/common';
import {
  Component,
  DestroyRef,
  ElementRef,
  effect,
  inject,
  signal,
  viewChild,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute } from '@angular/router';
import { combineLatest, map, of } from 'rxjs';
import { AuthService } from '../../core/auth/auth.service';
import { CalculosService } from '../../core/services/calculos.service';
import { CursoActualService } from '../../core/services/curso-actual.service';
import { DatosService } from '../../core/services/datos.service';
import {
  CodigoAsistencia,
  Colegio,
  Estudiante,
  GravedadLlamada,
  LlamadaAtencion,
  NotasEstudiante,
  RegistroEvaluacion,
  ResumenAsistencia,
  ResultadoEvaluacion,
  Trimestre,
} from '../../models/academico.model';

type InformeEval = Partial<RegistroEvaluacion> & Record<string, unknown>;
type VistaInforme = 'centralizador' | 'resumen' | 'estadistica';

interface EvaluacionIndividual {
  area: string;
  trimestre: Trimestre;
  registro: InformeEval | null;
}

interface DocumentoAsistencia extends Record<string, unknown> {
  trimestre: Trimestre;
  dias: string[];
  registros: Record<string, Record<string, CodigoAsistencia>>;
}

interface AsistenciaMensual {
  mes: string;
  trimestre: Trimestre;
  dias: string[];
  registros: Record<string, Record<string, CodigoAsistencia>>;
}

@Component({
  selector: 'app-informes',
  standalone: true,
  imports: [DecimalPipe, ReactiveFormsModule],
  templateUrl: './informes.component.html',
})
export class InformesComponent {
  private readonly datos = inject(DatosService);
  private readonly destroyRef = inject(DestroyRef);
  private readonly route = inject(ActivatedRoute);
  private readonly formBuilder = inject(FormBuilder);
  private readonly auth = inject(AuthService);
  readonly cursoActual = inject(CursoActualService);
  readonly calculos = inject(CalculosService);
  readonly estudiantes = signal<Estudiante[]>([]);
  readonly colegio = signal<Colegio | null>(null);
  readonly evaluaciones = signal<EvaluacionIndividual[]>([]);
  readonly asistencia = signal<AsistenciaMensual[]>([]);
  readonly llamadas = signal<LlamadaAtencion[]>([]);
  readonly error = signal('');
  readonly mensajeLlamada = signal('');
  readonly trimestres: Trimestre[] = ['t1', 't2', 't3'];
  readonly vista = signal<VistaInforme>('centralizador');
  readonly vistaPrevia = signal(false);
  readonly orientacion = signal<'portrait' | 'landscape'>('landscape');
  readonly modoFicha = signal(false);
  readonly estudianteFichaId = signal<string | null>(null);
  readonly guardandoLlamada = signal(false);
  readonly descargando = signal(false);
  readonly contenidoInforme = viewChild<ElementRef<HTMLElement>>('contenidoInforme');
  readonly marcoPreview = viewChild<ElementRef<HTMLIFrameElement>>('marcoPreview');
  readonly motivosLlamada = [
    'Incumplimiento de normas',
    'Falta de respeto',
    'Agresión verbal o física',
    'Daño a materiales',
    'Uso indebido del celular',
    'Otro',
  ];
  readonly gravedades: GravedadLlamada[] = ['Leve', 'Grave', 'Muy grave'];
  readonly formularioLlamada = this.formBuilder.nonNullable.group({
    fecha: [this.fechaHoy(), [Validators.required, Validators.pattern(/^\d{4}-\d{2}-\d{2}$/)]],
    motivo: [this.motivosLlamada[0], Validators.required],
    gravedad: ['Leve' as GravedadLlamada, Validators.required],
    descripcion: ['', [Validators.maxLength(300)]],
  });

  constructor() {
    this.route.queryParamMap
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe((parametros) => {
        const vista = parametros.get('vista');
        this.vista.set(
          vista === 'estadistica' || vista === 'resumen' ? vista : 'centralizador',
        );
      });
    effect((onCleanup) => {
      const curso = this.cursoActual.curso();
      this.estudiantes.set([]);
      this.evaluaciones.set([]);
      this.colegio.set(null);
      this.asistencia.set([]);
      this.llamadas.set([]);
      this.modoFicha.set(false);
      this.estudianteFichaId.set(null);
      this.mensajeLlamada.set('');
      if (!curso) return;
      const areas = curso.config.areas;
      const meses = curso.config.meses;
      const evaluaciones$ = areas.length
        ? combineLatest(
            areas.flatMap((area) =>
              this.trimestres.map((trimestre) =>
                this.datos.observarDocumento<InformeEval>([
                  'colegios',
                  curso.colegioId,
                  'cursos',
                  curso.id,
                  'evaluaciones',
                  `${this.slug(area)}_${trimestre}`,
                ]),
              ),
            ),
          )
        : of([]);
      const asistencia$ = meses.length
        ? combineLatest(
            meses.map((mes) => {
              const trimestre = this.trimestreDelMes(mes, meses);
              return this.datos
                .observarDocumento<DocumentoAsistencia>([
                  'colegios',
                  curso.colegioId,
                  'cursos',
                  curso.id,
                  'asistencia',
                  `${trimestre}_${mes}`,
                ])
                .pipe(
                  map(
                    (documento): AsistenciaMensual => ({
                      mes,
                      trimestre,
                      dias: documento?.dias ?? [],
                      registros: documento?.registros ?? {},
                    }),
                  ),
                );
            }),
          )
        : of([]);
      const suscripcion = combineLatest({
        estudiantes: this.datos.observarEstudiantes(curso.colegioId, curso.id),
        evaluaciones: evaluaciones$,
        colegio: this.datos.observarDocumento<Colegio>(['colegios', curso.colegioId]),
        asistencia: asistencia$,
        llamadas: this.datos.observarLlamadasAtencion(curso.colegioId, curso.id),
      })
        .pipe(takeUntilDestroyed(this.destroyRef))
        .subscribe({
          next: ({ estudiantes, evaluaciones, colegio, asistencia, llamadas }) => {
            this.estudiantes.set(estudiantes);
            this.colegio.set(colegio ? { ...colegio, id: curso.colegioId } : null);
            this.asistencia.set(asistencia);
            this.llamadas.set(llamadas);
            this.evaluaciones.set(
              areas.flatMap((area, indiceArea) =>
                this.trimestres.map((trimestre, indiceTrimestre) => ({
                  area,
                  trimestre,
                  registro: evaluaciones[indiceArea * 3 + indiceTrimestre] ?? null,
                })),
              ),
            );
            const ficha = this.estudianteFichaId();
            if (!estudiantes.some((estudiante) => estudiante.id === ficha)) {
              this.estudianteFichaId.set(estudiantes[0]?.id ?? null);
            }
          },
          error: () => this.error.set('No se pudieron cargar los datos de los informes.'),
        });
      onCleanup(() => suscripcion.unsubscribe());
    });
  }

  cambiarVista(vista: VistaInforme): void {
    this.vista.set(vista);
    this.mensajeLlamada.set('');
    if (vista === 'resumen') {
      this.modoFicha.set(false);
      if (!this.estudianteFichaId()) {
        const primero = this.estudiantes()[0];
        if (primero) this.estudianteFichaId.set(primero.id);
      }
    }
  }

  seleccionarFicha(evento: Event): void {
    if (evento.target instanceof HTMLSelectElement) {
      this.estudianteFichaId.set(evento.target.value || null);
      this.mensajeLlamada.set('');
    }
  }

  verFicha(estudiante: Estudiante): void {
    this.estudianteFichaId.set(estudiante.id);
    this.vista.set('resumen');
    this.modoFicha.set(true);
    this.mensajeLlamada.set('');
  }

  mostrarResumenCurso(): void {
    this.modoFicha.set(false);
    this.mensajeLlamada.set('');
  }

  estudianteFicha(): Estudiante | null {
    const id = this.estudianteFichaId();
    return id
      ? this.estudiantes().find((estudiante) => estudiante.id === id) ?? null
      : null;
  }

  notaArea(estudiante: Estudiante, area: string, trimestre: Trimestre): ResultadoEvaluacion | null {
    if (estudiante.estado !== 'EFECTIVO') return null;
    const curso = this.cursoActual.curso();
    const registro = this.buscar(area, trimestre);
    if (!curso || !registro?.notas) return null;
    const notas = registro.notas[estudiante.id] as NotasEstudiante | undefined;
    return this.calculos.evaluar(notas, curso.config);
  }

  promedioAnualArea(estudiante: Estudiante, area: string): number | null {
    const notas = this.trimestres.map(
      (trimestre) => this.notaArea(estudiante, area, trimestre)?.total ?? null,
    );
    if (notas.some((nota) => nota === null)) return null;
    return this.calculos.promedioDisponible(notas, this.cursoActual.curso()?.config);
  }

  promedioTrimestre(estudiante: Estudiante, trimestre: Trimestre): number | null {
    const notas = this.cursoActual.curso()?.config.areas.map(
      (area) => this.notaArea(estudiante, area, trimestre)?.total ?? null,
    );
    return this.calculos.promedioDisponible(notas ?? []);
  }

  promedioGeneralAnual(estudiante: Estudiante): number | null {
    const curso = this.cursoActual.curso();
    if (!curso || estudiante.estado !== 'EFECTIVO') return null;
    return this.calculos.promedioDisponible(
      curso.config.areas.map((area) => this.promedioAnualArea(estudiante, area)),
      curso.config,
    );
  }

  promedioAreaTrimestre(area: string, trimestre: Trimestre): number | null {
    return this.calculos.promedioDisponible(
      this.estudiantes().map((estudiante) => this.notaArea(estudiante, area, trimestre)?.total ?? null),
    );
  }

  situacionArea(estudiante: Estudiante, area: string): 'APROBADO' | 'REPROBADO' | '' {
    const curso = this.cursoActual.curso();
    const promedio = this.promedioAnualArea(estudiante, area);
    if (!curso || promedio === null) return '';
    return promedio >= curso.config.notaMinima ? 'APROBADO' : 'REPROBADO';
  }

  areasAprobadas(estudiante: Estudiante): number | null {
    const curso = this.cursoActual.curso();
    if (!curso || estudiante.estado !== 'EFECTIVO') return null;
    const promedios = curso.config.areas.map((area) => this.promedioAnualArea(estudiante, area));
    if (promedios.every((promedio) => promedio === null)) return null;
    return promedios.filter(
      (promedio): promedio is number =>
        promedio !== null && promedio >= curso.config.notaMinima,
    ).length;
  }

  porcentajeAprobacion(estudiante: Estudiante): number | null {
    const aprobadas = this.areasAprobadas(estudiante);
    const total = this.totalAreas();
    if (aprobadas === null || total === 0) return null;
    return Math.round((aprobadas / total) * 100);
  }

  totalAreas(): number {
    return this.cursoActual.curso()?.config.areas.length ?? 0;
  }

  resumenAsistencia(estudianteId: string): ResumenAsistencia {
    let atrasos = 0;
    let licencias = 0;
    let faltas = 0;
    let diasTrabajados = 0;
    let diasRegistrados = 0;
    for (const mes of this.asistencia()) {
      const registro = mes.registros[estudianteId] ?? {};
      const tieneMarcas = Object.values(registro).some((codigo) => codigo !== '');
      if (!tieneMarcas) continue;
      const resumen = this.calculos.resumenAsistencia(registro, mes.dias.length);
      atrasos += resumen.atrasos;
      licencias += resumen.licencias;
      faltas += resumen.faltas;
      diasTrabajados += resumen.diasTrabajados;
      diasRegistrados += mes.dias.length;
    }
    return {
      atrasos,
      licencias,
      faltas,
      diasTrabajados,
      porcentaje: diasRegistrados > 0 ? (diasTrabajados / diasRegistrados) * 100 : null,
    };
  }

  llamadasDe(estudianteId: string): LlamadaAtencion[] {
    return this.llamadas()
      .filter((llamada) => llamada.estudianteId === estudianteId)
      .sort((a, b) => b.fecha.localeCompare(a.fecha));
  }

  totalLlamadas(estudianteId: string): number {
    return this.llamadasDe(estudianteId).length;
  }

  fechaCorta(fecha: string): string {
    const [anio, mes, dia] = fecha.split('-');
    return anio && mes && dia ? `${dia}/${mes}/${anio}` : fecha;
  }

  llamadasGraves(estudianteId: string): number {
    return this.llamadasDe(estudianteId).filter((llamada) => llamada.gravedad !== 'Leve').length;
  }

  totalLlamadasCurso(): number {
    return this.llamadas().length;
  }

  promedioCurso(): number | null {
    const curso = this.cursoActual.curso();
    if (!curso) return null;
    return this.calculos.promedioDisponible(
      this.estudiantes()
        .filter((estudiante) => estudiante.estado === 'EFECTIVO')
        .map((estudiante) => this.promedioGeneralAnual(estudiante)),
      curso.config,
    );
  }

  asistenciaPromedioCurso(): number | null {
    const porcentajes = this.estudiantes()
      .filter((estudiante) => estudiante.estado === 'EFECTIVO')
      .map((estudiante) => this.resumenAsistencia(estudiante.id).porcentaje)
      .filter((porcentaje): porcentaje is number => porcentaje !== null);
    if (!porcentajes.length) return null;
    return Math.round(
      porcentajes.reduce((suma, porcentaje) => suma + porcentaje, 0) / porcentajes.length,
    );
  }

  ranking(trimestre: Trimestre | 'anual'): { estudiante: Estudiante; promedio: number }[] {
    const efectivos = this.estudiantes().filter((estudiante) => estudiante.estado === 'EFECTIVO');
    return efectivos
      .map((estudiante) => ({
        estudiante,
        promedio:
          trimestre === 'anual'
            ? this.promedioGeneralAnual(estudiante)
            : this.promedioTrimestre(estudiante, trimestre),
        saber: this.promedioSaber(estudiante, trimestre === 'anual' ? null : trimestre),
      }))
      .filter(
        (dato): dato is { estudiante: Estudiante; promedio: number; saber: number } =>
          dato.promedio !== null,
      )
      .sort(
        (a, b) =>
          b.promedio - a.promedio ||
          b.saber - a.saber ||
          a.estudiante.apellidos.localeCompare(b.estudiante.apellidos, 'es') ||
          a.estudiante.nombres.localeCompare(b.estudiante.nombres, 'es'),
      )
      .slice(0, 3);
  }

  conteoEstado(estado: Estudiante['estado'], genero?: Estudiante['genero']): number {
    return this.estudiantes().filter(
      (estudiante) =>
        estudiante.estado === estado && (!genero || estudiante.genero === genero),
    ).length;
  }

  efectivos(genero?: Estudiante['genero']): number {
    return this.conteoEstado('EFECTIVO', genero);
  }

  async registrarLlamada(): Promise<void> {
    const curso = this.cursoActual.curso();
    const estudiante = this.estudianteFicha();
    if (!curso || !estudiante || this.formularioLlamada.invalid || this.guardandoLlamada()) {
      return;
    }
    this.guardandoLlamada.set(true);
    this.mensajeLlamada.set('');
    this.error.set('');
    try {
      const usuario = this.auth.usuarioActual;
      if (!usuario) {
        this.error.set('La sesión expiró. Vuelve a ingresar.');
        return;
      }
      const valor = this.formularioLlamada.getRawValue();
      await this.datos.agregarLlamadaAtencion(curso.colegioId, curso.id, {
        estudianteId: estudiante.id,
        fecha: valor.fecha,
        motivo: valor.motivo.trim(),
        descripcion: valor.descripcion.trim(),
        gravedad: valor.gravedad as GravedadLlamada,
        registradoPor: usuario.uid,
      });
      this.mensajeLlamada.set('La llamada de atención se registró correctamente.');
      this.formularioLlamada.patchValue({ fecha: this.fechaHoy(), descripcion: '' });
    } catch {
      this.error.set(
        'No se pudo registrar la llamada de atención. Verifica los permisos del curso.',
      );
    } finally {
      this.guardandoLlamada.set(false);
    }
  }

  imprimir(): void {
    window.print();
  }

  abrirVistaPrevia(): void {
    this.vistaPrevia.set(true);
    setTimeout(() => this.actualizarVistaPrevia());
  }

  cerrarVistaPrevia(): void {
    this.vistaPrevia.set(false);
  }

  cambiarOrientacion(orientacion: 'portrait' | 'landscape'): void {
    if (this.orientacion() === orientacion) return;
    this.orientacion.set(orientacion);
    this.actualizarVistaPrevia();
  }

  imprimirVistaPrevia(): void {
    const marco = this.marcoPreview()?.nativeElement;
    if (!marco?.contentWindow) return;
    marco.contentWindow.focus();
    marco.contentWindow.print();
  }

  async descargar(): Promise<void> {
    if (this.descargando()) return;
    this.descargando.set(true);
    this.error.set('');
    try {
      const contenido = this.contenidoInforme()?.nativeElement.outerHTML ?? '';
      const estilos = await this.estilosIncrustados();
      const html = this.documentoHtml(contenido, estilos);
      const blob = new Blob([html], { type: 'text/html;charset=utf-8' });
      const url = URL.createObjectURL(blob);
      const enlace = document.createElement('a');
      enlace.href = url;
      enlace.download = this.nombreArchivo();
      enlace.style.display = 'none';
      document.body.appendChild(enlace);
      enlace.click();
      document.body.removeChild(enlace);
      window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    } catch {
      this.error.set('No se pudo descargar el informe. Inténtalo de nuevo.');
    } finally {
      this.descargando.set(false);
    }
  }

  private actualizarVistaPrevia(): void {
    const contenido = this.contenidoInforme()?.nativeElement.outerHTML ?? '';
    const marco = this.marcoPreview()?.nativeElement;
    if (!marco) return;
    marco.srcdoc = this.documentoHtml(contenido, this.enlacesEstilos());
  }

  private enlacesEstilos(): string {
    return Array.from(document.querySelectorAll('link[rel="stylesheet"]'))
      .map((enlace) => enlace.outerHTML)
      .join('\n');
  }

  private async estilosIncrustados(): Promise<string> {
    const enlaces = Array.from(document.querySelectorAll<HTMLLinkElement>('link[rel="stylesheet"]'));
    const hojas = await Promise.all(
      enlaces.map(async (enlace) => {
        try {
          const respuesta = await fetch(enlace.href);
          if (!respuesta.ok) throw new Error('No se pudo leer la hoja de estilos.');
          const css = (await respuesta.text()).replace(/<\/style/gi, '<\\/style');
          return `<style>${css}</style>`;
        } catch {
          return enlace.outerHTML;
        }
      }),
    );
    return hojas.join('\n');
  }

  private documentoHtml(contenido: string, estilos: string): string {
    const orientacion = this.orientacion();
    const ancho = orientacion === 'portrait' ? '8.5in' : '11in';
    const alto = orientacion === 'portrait' ? '11in' : '8.5in';
    return `<!doctype html>
<html lang="es">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <base href="${document.baseURI}">
  ${estilos}
  <style>
    @page { size: letter ${orientacion}; margin: 12mm; }
    * { box-sizing: border-box; }
    body { margin: 0; font-family: system-ui, -apple-system, "Segoe UI", Roboto, Arial, sans-serif; color: #111; background: #dee2e6; }
    .informe-imprimible { padding: 12mm; background: #fff; color: #111; }
    .informe-imprimible .d-none.d-print-flex { display: flex !important; }
    .informe-imprimible .d-print-none { display: none !important; }
    .informe-imprimible .nav-tabs,
    .informe-imprimible .btn { display: none !important; }
    .informe-imprimible .card { box-shadow: none !important; }
    .informe-imprimible .table-responsive { overflow: visible !important; }
    .informe-imprimible .table { width: 100% !important; border-collapse: collapse; font-size: 8pt; }
    .informe-imprimible .table th,
    .informe-imprimible .table td { padding: 3px !important; border: 1px solid #000 !important; }
    .informe-imprimible .table-light th { background: #f2f2f2 !important; }
    .informe-imprimible .ficha-estudiante { break-before: page; }
    @media screen {
      .informe-imprimible {
        width: ${ancho};
        min-height: ${alto};
        margin: 16px auto;
        box-shadow: 0 8px 24px rgba(0, 0, 0, 0.28);
      }
      .informe-imprimible .card { border: 1px solid #dee2e6 !important; }
    }
    @media print {
      body { background: #fff; }
      .informe-imprimible { width: auto; min-height: 0; margin: 0; padding: 0; box-shadow: none; }
      .informe-imprimible .card { border: 0 !important; }
      .informe-imprimible .badge { color: #000 !important; background: transparent !important; border: 1px solid #000; }
      .informe-imprimible .text-success,
      .informe-imprimible .text-primary { color: #000 !important; }
      .informe-imprimible .text-body-secondary { color: #333 !important; }
    }
  </style>
</head>
<body>${contenido}</body>
</html>`;
  }

  private nombreArchivo(): string {
    const curso = this.cursoActual.curso();
    const partes: string[] = ['informe', this.vista()];
    if (curso) {
      partes.push(curso.grado, curso.paralelo, String(curso.gestion));
    }
    if (this.vista() === 'resumen') {
      const estudiante = this.estudianteFicha();
      if (estudiante) partes.push(estudiante.apellidos, estudiante.nombres);
    }
    const base = this.slug(partes.join(' '));
    return `${base || 'informe'}.html`;
  }

  private fechaHoy(): string {
    const fecha = new Date();
    const local = new Date(fecha.getTime() - fecha.getTimezoneOffset() * 60000);
    return local.toISOString().slice(0, 10);
  }

  private trimestreDelMes(mes: string, meses: string[]): Trimestre {
    const indice = meses.indexOf(mes);
    const posicion = indice < 0 ? 0 : indice;
    return `t${Math.min(3, Math.floor((posicion * 3) / Math.max(meses.length, 1)) + 1)}` as Trimestre;
  }

  private promedioSaber(estudiante: Estudiante, trimestre: Trimestre | null): number {
    const curso = this.cursoActual.curso();
    if (!curso) return 0;
    const notas = curso.config.areas.flatMap((area) => {
      const trimestres = trimestre ? [trimestre] : this.trimestres;
      return trimestres.map((trim) => {
        const registro = this.buscar(area, trim);
        const estudianteNotas = registro?.notas?.[estudiante.id] as NotasEstudiante | undefined;
        const valores = estudianteNotas?.saber.filter(
          (valor): valor is number => valor !== null && valor !== undefined,
        );
        return valores?.length
          ? Math.round(valores.reduce((suma, valor) => suma + valor, 0) / valores.length)
          : null;
      });
    });
    return this.calculos.promedioDisponible(notas) ?? 0;
  }

  private buscar(area: string, trimestre: Trimestre): InformeEval | null {
    return (
      this.evaluaciones().find(
        (evaluacion) => evaluacion.area === area && evaluacion.trimestre === trimestre,
      )?.registro ?? null
    );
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
