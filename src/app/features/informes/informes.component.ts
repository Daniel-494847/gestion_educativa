import { Component, DestroyRef, ElementRef, effect, inject, signal, viewChild } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { ActivatedRoute } from '@angular/router';
import { combineLatest } from 'rxjs';
import { CalculosService } from '../../core/services/calculos.service';
import { CursoActualService } from '../../core/services/curso-actual.service';
import { DatosService } from '../../core/services/datos.service';
import {
  Estudiante,
  Colegio,
  NotasEstudiante,
  RegistroEvaluacion,
  ResultadoEvaluacion,
  Trimestre,
} from '../../models/academico.model';

type InformeEval = Partial<RegistroEvaluacion> & Record<string, unknown>;
interface EvaluacionIndividual {
  area: string;
  trimestre: Trimestre;
  registro: InformeEval | null;
}

@Component({
  selector: 'app-informes',
  standalone: true,
  templateUrl: './informes.component.html',
})
export class InformesComponent {
  private readonly datos = inject(DatosService);
  private readonly destroyRef = inject(DestroyRef);
  private readonly route = inject(ActivatedRoute);
  readonly cursoActual = inject(CursoActualService);
  readonly calculos = inject(CalculosService);
  readonly estudiantes = signal<Estudiante[]>([]);
  readonly colegio = signal<Colegio | null>(null);
  readonly evaluaciones = signal<EvaluacionIndividual[]>([]);
  readonly error = signal('');
  readonly trimestres: Trimestre[] = ['t1', 't2', 't3'];
  readonly vista = signal<'centralizador' | 'estadistica'>('centralizador');
  readonly vistaPrevia = signal(false);
  readonly orientacion = signal<'portrait' | 'landscape'>('landscape');
  readonly contenidoInforme = viewChild<ElementRef<HTMLElement>>('contenidoInforme');
  readonly marcoPreview = viewChild<ElementRef<HTMLIFrameElement>>('marcoPreview');

  constructor() {
    this.route.queryParamMap
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe((parametros) =>
        this.vista.set(parametros.get('vista') === 'estadistica' ? 'estadistica' : 'centralizador'),
      );
    effect((onCleanup) => {
      const curso = this.cursoActual.curso();
      this.estudiantes.set([]);
      this.evaluaciones.set([]);
      this.colegio.set(null);
      if (!curso) return;
      const areas = curso.config.areas;
      const evaluaciones$ = combineLatest(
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
      );
      const suscripcion = combineLatest({
        estudiantes: this.datos.observarEstudiantes(curso.colegioId, curso.id),
        evaluaciones: evaluaciones$,
        colegio: this.datos.observarDocumento<Colegio>(['colegios', curso.colegioId]),
      })
        .pipe(takeUntilDestroyed(this.destroyRef))
        .subscribe({
          next: ({ estudiantes, evaluaciones, colegio }) => {
            this.estudiantes.set(estudiantes);
            this.colegio.set(colegio ? { ...colegio, id: curso.colegioId } : null);
            this.evaluaciones.set(
              areas.flatMap((area, indiceArea) =>
                this.trimestres.map((trimestre, indiceTrimestre) => ({
                  area,
                  trimestre,
                  registro: evaluaciones[indiceArea * 3 + indiceTrimestre] ?? null,
                })),
              ),
            );
          },
          error: () => this.error.set('No se pudieron cargar los datos de los informes.'),
        });
      onCleanup(() => suscripcion.unsubscribe());
    });
  }

  cambiarVista(vista: 'centralizador' | 'estadistica'): void {
    this.vista.set(vista);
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
    return this.calculos.promedioDisponible(
      notas,
      this.cursoActual.curso()?.config,
    );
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
      .filter((dato): dato is { estudiante: Estudiante; promedio: number; saber: number } => dato.promedio !== null)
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

  private actualizarVistaPrevia(): void {
    const contenido = this.contenidoInforme()?.nativeElement.outerHTML ?? '';
    const marco = this.marcoPreview()?.nativeElement;
    if (!marco) return;
    const estilos = Array.from(document.querySelectorAll('link[rel="stylesheet"]'))
      .map((enlace) => enlace.outerHTML)
      .join('\n');
    const orientacion = this.orientacion();
    const ancho = orientacion === 'portrait' ? '8.5in' : '11in';
    const alto = orientacion === 'portrait' ? '11in' : '8.5in';
    marco.srcdoc = `<!doctype html>
<html lang="es">
<head>
  <meta charset="utf-8">
  <base href="${document.baseURI}">
  ${estilos}
  <style>
    @page { size: letter ${orientacion}; margin: 12mm; }
    * { box-sizing: border-box; }
    body { margin: 0; font-family: system-ui, -apple-system, "Segoe UI", Roboto, Arial, sans-serif; color: #111; background: #dee2e6; }
    .informe-imprimible { padding: 12mm; background: #fff; color: #111; }
    .informe-imprimible .d-none.d-print-flex { display: flex !important; }
    .informe-imprimible .nav-tabs,
    .informe-imprimible .btn { display: none !important; }
    .informe-imprimible .card { box-shadow: none !important; }
    .informe-imprimible .table-responsive { overflow: visible !important; }
    .informe-imprimible .table { width: 100% !important; border-collapse: collapse; font-size: 8pt; }
    .informe-imprimible .table th,
    .informe-imprimible .table td { padding: 3px !important; border: 1px solid #000 !important; }
    .informe-imprimible .table-light th { background: #f2f2f2 !important; }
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
