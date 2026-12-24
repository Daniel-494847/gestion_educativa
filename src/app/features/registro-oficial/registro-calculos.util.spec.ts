import {
  CANTIDAD_FILAS,
  COLUMNAS_ASISTENCIA,
  MarcaAsistencia,
  actividadesPorDefecto,
  calcularAnual,
  calcularEdad,
  calcularTrimestre,
  fechasPorDefecto,
  normalizarFechasAsistencia,
  normalizarMarcasAsistencia,
  observacionPorNota,
  porcentajeTemas,
  promedioLlenos,
  registroVacio,
  resumenPeriodo,
  totalesAsistencia,
  validarNota,
} from './registro-calculos.util';

describe('Cálculos del Registro pedagógico oficial', () => {
  it('genera las fechas iniciales y cantidades de cada trimestre', () => {
    const primerTrimestre = fechasPorDefecto(0);
    const segundoTrimestre = fechasPorDefecto(1);
    const tercerTrimestre = fechasPorDefecto(2);
    expect(primerTrimestre).toHaveLength(COLUMNAS_ASISTENCIA);
    expect(segundoTrimestre).toHaveLength(COLUMNAS_ASISTENCIA);
    expect(tercerTrimestre).toHaveLength(COLUMNAS_ASISTENCIA);
    expect(primerTrimestre.filter(Boolean)).toHaveLength(14);
    expect(segundoTrimestre.filter(Boolean)).toHaveLength(17);
    expect(tercerTrimestre.filter(Boolean)).toHaveLength(13);
    expect(primerTrimestre[2]).toBe('03/02/2026');
    expect(segundoTrimestre[1]).toBe('12/05/2026');
    expect(tercerTrimestre[1]).toBe('08/09/2026');
  });

  it('migra fechas y marcas de registros guardados con la estructura anterior', () => {
    const fechas = normalizarFechasAsistencia(['03/02', '10/02'], 0, 2026);
    const asistencia = normalizarMarcasAsistencia([{ '0': '.', '1': 'F' }], 0, 14);
    expect(fechas).toHaveLength(COLUMNAS_ASISTENCIA);
    expect(fechas[2]).toBe('03/02/2026');
    expect(fechas[3]).toBe('10/02/2026');
    expect(asistencia).toHaveLength(CANTIDAD_FILAS);
    expect(asistencia[0]).toEqual({ '2': '.', '3': 'F' });
  });

  it('respeta las actividades de Saber y Hacer de cada trimestre', () => {
    const actividades = actividadesPorDefecto();
    expect(actividades[0].saber).toHaveLength(5);
    expect(actividades[0].hacer).toHaveLength(4);
    expect(actividades[1].saber).toHaveLength(4);
    expect(actividades[1].hacer).toHaveLength(5);
  });

  it('cuenta marcas de asistencia y calcula Ser de asistencia', () => {
    const fechas = fechasPorDefecto(0);
    const resultado = totalesAsistencia({ '0': '.', '1': 'L', '2': 'F', '3': 'A', '4': '.' }, fechas);
    expect(resultado.asistidos).toBe(2);
    expect(resultado.licencias).toBe(1);
    expect(resultado.faltas).toBe(1);
    expect(resultado.atrasos).toBe(1);
    expect(resultado.totalDias).toBe(5);
    expect(resultado.serAsistencia).toBe(4);
    expect(totalesAsistencia({}, fechas).serAsistencia).toBeNull();
  });

  it('promedia solo las casillas llenas y redondea', () => {
    expect(promedioLlenos([40, 50, null, 60])).toBe(50);
    expect(promedioLlenos([null, null])).toBeNull();
  });

  it('calcula Ser, Saber, Hacer, Autoevaluación, trimestral y situación', () => {
    const marcas: Record<string, MarcaAsistencia> = Object.fromEntries(
      fechasPorDefecto(0).map((_, i) => [String(i), i < 5 ? '.' : i < 7 ? 'F' : '']),
    ) as Record<string, MarcaAsistencia>;
    const resultado = calcularTrimestre(
      {
        ser_resp: '10',
        saber_0: '40',
        saber_1: '45',
        hacer_0: '30',
        hacer_1: '40',
        autoeval: '5',
      },
      marcas,
      fechasPorDefecto(0),
    );
    expect(resultado.ser).toBe(9);
    expect(resultado.saber).toBe(43);
    expect(resultado.hacer).toBe(35);
    expect(resultado.autoevaluacion).toBe(5);
    expect(resultado.trimestral).toBe(92);
    expect(resultado.situacion).toBe('PROMOVIDO');
    expect(calcularTrimestre({}, {}, fechasPorDefecto(0)).trimestral).toBeNull();
    expect(
      calcularTrimestre(
        { ser_resp: '10', saber_0: '40', hacer_0: '30' },
        marcas,
        fechasPorDefecto(0),
      ).trimestral,
    ).toBeNull();
  });

  it('incluye todas las casillas de las dimensiones aunque no tengan título', () => {
    const resultado = calcularTrimestre(
      { ser_resp: '10', ser_extra: '8', saber_8: '45', hacer_9: '40', autoeval: '5' },
      {},
      [],
    );
    expect(resultado.ser).toBe(9);
    expect(resultado.saber).toBe(45);
    expect(resultado.hacer).toBe(40);
  });

  it('valida los límites inclusivos de cada dimensión y rechaza texto o valores fuera de rango', () => {
    const casos = [
      ['SER', 10, 'SER se evalúa sobre 10. Ingresa una nota de 0 a 10.'],
      ['SABER', 45, 'SABER se evalúa sobre 45. Ingresa una nota de 0 a 45.'],
      ['HACER', 40, 'HACER se evalúa sobre 40. Ingresa una nota de 0 a 40.'],
      [
        'AUTOEVALUACIÓN',
        5,
        'AUTOEVALUACIÓN se evalúa sobre 5. Ingresa una nota de 0 a 5.',
      ],
    ] as const;
    for (const [dimension, maximo, mensaje] of casos) {
      expect(validarNota(dimension, 0)).toBeNull();
      expect(validarNota(dimension, maximo)).toBeNull();
      expect(validarNota(dimension, maximo + 1)).toBe(mensaje);
      expect(validarNota(dimension, -1)).toBe(mensaje);
      expect(validarNota(dimension, 'no es número')).toBe(mensaje);
      expect(validarNota(dimension, ' ')).toBe(mensaje);
      expect(validarNota(dimension, '')).toBeNull();
    }
  });

  it('define la observación según el puntaje anual', () => {
    expect(observacionPorNota(50)).toBe('En desarrollo');
    expect(observacionPorNota(51)).toBe('Desarrollo aceptable');
    expect(observacionPorNota(68)).toBe('Desarrollo aceptable');
    expect(observacionPorNota(69)).toBe('Desarrollo óptimo');
    expect(observacionPorNota(84)).toBe('Desarrollo óptimo');
    expect(observacionPorNota(85)).toBe('Desarrollo pleno');
    expect(observacionPorNota(null)).toBe('');
    expect(calcularAnual([50, 60, 70])).toBe(60);
    expect(calcularAnual([50, 60, null])).toBeNull();
  });

  it('resume promovidos y retenidos por género y total', () => {
    const resumen = resumenPeriodo(
      ['PROMOVIDO', 'PROMOVIDO', 'RETENIDO', '', 'PROMOVIDO'],
      ['M', 'F', 'M', 'F', ''],
      [80, 70, 40, null, 90],
      [true, true, true, true, true],
    );
    expect(resumen.efectivosM).toBe(2);
    expect(resumen.efectivosF).toBe(2);
    expect(resumen.efectivosT).toBe(5);
    expect(resumen.promovidosM).toBe(1);
    expect(resumen.promovidosF).toBe(1);
    expect(resumen.retenidosM).toBe(1);
    expect(resumen.promovidosT).toBe(3);
    expect(resumen.retenidosT).toBe(1);
    expect(resumen.porcentajePromovidos).toBe(60);
    expect(resumen.porcentajeRetenidos).toBe(20);
    expect(resumen.promedio).toBe(70);
  });

  it('calcula porcentaje de temas avanzados y edad sin inventar datos', () => {
    expect(porcentajeTemas(5, 20)).toBe(25);
    expect(porcentajeTemas(null, 20)).toBeNull();
    expect(calcularEdad('2014-06-15', new Date('2026-12-31T12:00'))).toBe('12');
    expect(calcularEdad('', new Date('2026-12-31T12:00'))).toBe('');
    const vacio = registroVacio({ Nivel: 'Primaria' });
    expect(vacio.estudiantes).toHaveLength(35);
    expect(vacio.estudiantes.every((fila) => !fila.apellidos && !fila.fechaNac)).toBe(true);
  });
});
