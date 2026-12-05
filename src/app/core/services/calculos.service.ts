import { Injectable } from '@angular/core';
import {
  CodigoAsistencia,
  ConfigCurso,
  Estudiante,
  NotasEstudiante,
  ResumenAsistencia,
  ResultadoEvaluacion,
} from '../../models/academico.model';

@Injectable({ providedIn: 'root' })
export class CalculosService {
  evaluar(
    notas: NotasEstudiante | undefined,
    config: ConfigCurso,
  ): ResultadoEvaluacion {
    const vacio: ResultadoEvaluacion = {
      ser: null,
      saber: null,
      hacer: null,
      auto: notas?.auto ?? null,
      total: null,
      situacion: '',
    };
    if (!notas) return vacio;

    const ser = this.promediar(notas.ser);
    const saber = this.promediar(notas.saber);
    const hacer = this.promediar(notas.hacer);
    const valores = [ser, saber, hacer, notas.auto].filter(
      (valor): valor is number => valor !== null,
    );
    if (valores.length === 0) return vacio;

    const total = this.redondear(valores.reduce((suma, valor) => suma + valor, 0));
    return {
      ser,
      saber,
      hacer,
      auto: notas.auto,
      total,
      situacion:
        total === 0 ? '' : total >= config.notaMinima ? 'APROBADO' : 'REPROBADO',
    };
  }

  validarNotas(notas: NotasEstudiante, config: ConfigCurso): string[] {
    const errores: string[] = [];
    const dimensiones = [
      ['Ser', notas.ser, config.dimensiones.ser.max],
      ['Saber', notas.saber, config.dimensiones.saber.max],
      ['Hacer', notas.hacer, config.dimensiones.hacer.max],
    ] as const;
    for (const [nombre, valores, maximo] of dimensiones) {
      valores.forEach((valor, indice) => {
        if (valor !== null && (!Number.isInteger(valor) || valor < 0 || valor > maximo)) {
          errores.push(`${nombre}, criterio ${indice + 1}: debe estar entre 0 y ${maximo}.`);
        }
      });
    }
    if (
      notas.auto !== null &&
      (!Number.isInteger(notas.auto) ||
        notas.auto < 0 ||
        notas.auto > config.dimensiones.auto.max)
    ) {
      errores.push(`Autoevaluación: debe estar entre 0 y ${config.dimensiones.auto.max}.`);
    }
    return errores;
  }

  validarPesos(dimensiones: ConfigCurso['dimensiones']): {
    validos: boolean;
    diferencia: number;
  } {
    const suma = Object.values(dimensiones).reduce((total, dimension) => total + dimension.max, 0);
    return { validos: suma === 100, diferencia: 100 - suma };
  }

  promedioDisponible(valores: (number | null | undefined)[], config?: ConfigCurso): number | null {
    const presentes = valores.filter((valor): valor is number => valor !== null && valor !== undefined);
    if (presentes.length === 0) return null;
    const promedio = presentes.reduce((suma, valor) => suma + valor, 0) / presentes.length;
    return config ? this.redondear(promedio) : Math.round(promedio);
  }

  resumenAsistencia(
    registro: Record<string, CodigoAsistencia>,
    diasDelMes: number,
  ): ResumenAsistencia {
    const codigos = Object.values(registro);
    const atrasos = codigos.filter((codigo) => codigo === 'A').length;
    const licencias = codigos.filter((codigo) => codigo === 'L').length;
    const faltas = codigos.filter((codigo) => codigo === 'F').length;
    const diasTrabajados =
      codigos.filter((codigo) => codigo === 'p').length + atrasos;
    return {
      atrasos,
      licencias,
      faltas,
      diasTrabajados,
      porcentaje:
        diasDelMes > 0 && codigos.some((codigo) => codigo !== '')
          ? (diasTrabajados / diasDelMes) * 100
          : null,
    };
  }

  topEstudiantes(
    estudiantes: Estudiante[],
    notasPorEstudiante: Map<string, number[]>,
    config: ConfigCurso,
    limite = 3,
  ): { estudiante: Estudiante; promedio: number }[] {
    return estudiantes
      .filter((estudiante) => estudiante.estado === 'EFECTIVO')
      .map((estudiante) => ({
        estudiante,
        promedio: this.promedioDisponible(notasPorEstudiante.get(estudiante.id) ?? [], config),
      }))
      .filter((item): item is { estudiante: Estudiante; promedio: number } => item.promedio !== null)
      .sort(
        (a, b) =>
          b.promedio - a.promedio ||
          a.estudiante.apellidos.localeCompare(b.estudiante.apellidos, 'es') ||
          a.estudiante.nombres.localeCompare(b.estudiante.nombres, 'es'),
      )
      .slice(0, limite);
  }

  private promediar(valores: (number | null)[]): number | null {
    const presentes = valores.filter((valor): valor is number => valor !== null);
    if (presentes.length === 0) return null;
    return Math.round(presentes.reduce((suma, valor) => suma + valor, 0) / presentes.length);
  }

  private redondear(valor: number): number {
    return Math.round(valor);
  }
}
