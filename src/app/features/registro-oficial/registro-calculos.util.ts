// Estructura y cálculos del Registro pedagógico oficial (formato/registro_formato.md).

export const PESTANAS_REGISTRO = [
  'FILIACION',
  'ASIST. 1º T.',
  'REG 1º T.',
  'ASIST. 2º T.',
  'REG 2º T.',
  'ASIST. 3º T.',
  'REG 3º T.',
  'CENT. TRIM',
  'CENT. ANUAL',
  'ESTADISTICAS',
] as const;

export const CAMPOS_CABECERA = [
  'Unidad educativa',
  'Director(a)',
  'Maestro(a)',
  'Nivel',
  'Campo',
  'Área',
  'Grado',
  'Paralelo',
  'Gestión',
] as const;

export const TRIMESTRES_2026 = [
  { nombre: '1er trim.', inicio: '02/02/2026', fin: '08/05/2026' },
  { nombre: '2do trim.', inicio: '11/05/2026', fin: '31/08/2026' },
  { nombre: '3er trim.', inicio: '01/09/2026', fin: '04/12/2026' },
] as const;

// Etiquetas literales de formato/vista_previa_registro.html.
export const TRIMESTRES_VISTA_PREVIA = ['1º trimestre', '2º trimestre', '3º trimestre'] as const;
export const PERIODOS_FILAS = ['1º trim.', '2º trim.', '3º trim.', 'Anual'] as const;

export const CANTIDAD_FILAS = 35;
export const FECHAS_INICIALES = ['2026-02-03', '2026-05-12', '2026-09-08'];
export const CANTIDAD_FECHAS = [14, 17, 13];
export const COLUMNAS_ASISTENCIA = 31;
export const POSICIONES_FECHAS_INICIALES = [2, 1, 1];
export const CASILLAS_SABER = 9;
export const CASILLAS_HACER = 10;

export type DimensionNota = 'SER' | 'SABER' | 'HACER' | 'AUTOEVALUACIÓN';

// Nombres exactos de formato/vista_previa_registro.html (prevalece sobre el .md en formato).
export const ACTIVIDADES_SABER_INICIALES = [
  'Canto I',
  'Canto II',
  'Escrito I',
  'Escrito II',
  'Entrada Octaviana',
];
export const ACTIVIDADES_HACER_INICIALES = [
  'Práctico I',
  'Práctico II',
  'Práctico III',
  'Práctico IV',
  'Práctico V',
];

export type MarcaAsistencia = '.' | 'L' | 'F' | 'A' | '';

export interface FilaEstudiante {
  apellidos: string;
  ci: string;
  genero: 'M' | 'F' | '';
  fechaNac: string;
  nombrePadre: string;
  telefonoPadre: string;
}

export interface ActividadesTrimestre {
  saber: string[]; // T1 incluye Participación Entrada Octaviana; T2 y T3 solo 4.
  hacer: string[]; // T1 tiene 4; T2 y T3 tienen 5.
}

export interface RegistroFilasExcedentes {
  estudiantes: FilaEstudiante[];
  asistencia: Record<string, MarcaAsistencia>[][];
  notas: Record<string, string | null>[][];
  observaciones: string[];
}

export interface RegistroOficialDatos {
  cabecera: Record<string, string>;
  estudiantes: FilaEstudiante[];
  fechas: string[][];
  asistencia: Record<string, MarcaAsistencia>[][]; // [trimestre][fila][fecha]
  notas: Record<string, string | null>[][]; // [trimestre][fila][claveActividad]
  actividades: ActividadesTrimestre[];
  observaciones: string[];
  temasProgramadosAnual: number | null;
  temasAvanzados: (number | null)[];
  excedentes: RegistroFilasExcedentes;
}

export interface TotalesAsistencia {
  asistidos: number;
  licencias: number;
  faltas: number;
  atrasos: number;
  totalDias: number;
  serAsistencia: number | null;
}

export interface ResultadoTrimestre {
  ser: number | null;
  saber: number | null;
  hacer: number | null;
  autoevaluacion: number | null;
  trimestral: number | null;
  situacion: 'PROMOVIDO' | 'RETENIDO' | '';
}

export interface ResumenPeriodo {
  efectivosM: number;
  efectivosF: number;
  efectivosT: number;
  promovidosM: number;
  promovidosF: number;
  promovidosT: number;
  retenidosM: number;
  retenidosF: number;
  retenidosT: number;
  porcentajePromovidos: number;
  porcentajeRetenidos: number;
  promedio: number | null;
}

/** Fechas de cada asistencia en sus columnas originales del formato. */
export function fechasPorDefecto(trimestre: number): string[] {
  const fechas = Array.from({ length: CANTIDAD_FECHAS[trimestre] }, (_, i) => {
    const fecha = new Date(`${FECHAS_INICIALES[trimestre]}T12:00`);
    fecha.setDate(fecha.getDate() + 7 * i);
    const dia = String(fecha.getDate()).padStart(2, '0');
    const mes = String(fecha.getMonth() + 1).padStart(2, '0');
    return `${dia}/${mes}/${fecha.getFullYear()}`;
  });
  const columnas = Array.from({ length: COLUMNAS_ASISTENCIA }, () => '');
  fechas.forEach((fecha, i) => {
    columnas[POSICIONES_FECHAS_INICIALES[trimestre] + i] = fecha;
  });
  return columnas;
}

export function normalizarFechasAsistencia(
  fechasGuardadas: string[] | undefined,
  trimestre: number,
  gestion: number,
): string[] {
  if (!fechasGuardadas?.length) return fechasPorDefecto(trimestre);
  if (fechasGuardadas.length >= COLUMNAS_ASISTENCIA) {
    return Array.from({ length: COLUMNAS_ASISTENCIA }, (_, i) => fechasGuardadas[i] ?? '');
  }
  const posicionInicial = POSICIONES_FECHAS_INICIALES[trimestre];
  return Array.from({ length: COLUMNAS_ASISTENCIA }, (_, i) => {
    const fecha = fechasGuardadas[i - posicionInicial];
    if (!fecha) return '';
    return /^\d{2}\/\d{2}$/.test(fecha) ? `${fecha}/${gestion}` : fecha;
  });
}

export function normalizarMarcasAsistencia(
  filas: Record<string, MarcaAsistencia>[] | undefined,
  trimestre: number,
  cantidadColumnasOriginales: number,
): Record<string, MarcaAsistencia>[] {
  const desplazamiento =
    cantidadColumnasOriginales > 0 && cantidadColumnasOriginales < COLUMNAS_ASISTENCIA
      ? POSICIONES_FECHAS_INICIALES[trimestre]
      : 0;
  return Array.from({ length: CANTIDAD_FILAS }, (_, fila) => {
    const marcas = filas?.[fila] ?? {};
    if (!desplazamiento) return { ...marcas };
    return Object.entries(marcas).reduce<Record<string, MarcaAsistencia>>((resultado, [columna, marca]) => {
      const indice = Number(columna);
      const indiceAntiguo =
        Number.isInteger(indice) && String(indice) === columna &&
        indice >= 0 && indice < cantidadColumnasOriginales;
      resultado[indiceAntiguo ? String(indice + desplazamiento) : columna] = marca;
      return resultado;
    }, {});
  });
}

export function actividadesPorDefecto(): ActividadesTrimestre[] {
  return [0, 1, 2].map((trimestre) => ({
    saber: ACTIVIDADES_SABER_INICIALES.filter(
      (_, i) => trimestre === 0 || i < 4,
    ),
    hacer: ACTIVIDADES_HACER_INICIALES.filter(
      (_, i) => trimestre === 0 ? i < 4 : true,
    ),
  }));
}

function filaVacia(): FilaEstudiante {
  return {
    apellidos: '',
    ci: '',
    genero: '',
    fechaNac: '',
    nombrePadre: '',
    telefonoPadre: '',
  };
}

/** Crea un registro vacío: sin nombres, notas ni edades inventadas. */
export function registroVacio(cabecera: Record<string, string>): RegistroOficialDatos {
  return {
    cabecera: { ...cabecera },
    estudiantes: Array.from({ length: CANTIDAD_FILAS }, filaVacia),
    fechas: [0, 1, 2].map(fechasPorDefecto),
    asistencia: [0, 1, 2].map(() =>
      Array.from({ length: CANTIDAD_FILAS }, () => ({}) as Record<string, MarcaAsistencia>),
    ),
    notas: [0, 1, 2].map(() =>
      Array.from({ length: CANTIDAD_FILAS }, () => ({}) as Record<string, string | null>),
    ),
    actividades: actividadesPorDefecto(),
    observaciones: Array.from({ length: CANTIDAD_FILAS }, () => ''),
    temasProgramadosAnual: null,
    temasAvanzados: [null, null, null],
    excedentes: {
      estudiantes: [],
      asistencia: [[], [], []],
      notas: [[], [], []],
      observaciones: [],
    },
  };
}

export function numero(valor: string | number | null | undefined): number | null {
  if (valor === null || valor === undefined || valor === '') return null;
  const n = Number(valor);
  return Number.isFinite(n) ? n : null;
}

export function validarNota(dimension: DimensionNota, valor: string | number | null): string | null {
  const limites: Record<DimensionNota, { maximo: number; mensaje: string }> = {
    SER: {
      maximo: 10,
      mensaje: 'SER se evalúa sobre 10. Ingresa una nota de 0 a 10.',
    },
    SABER: {
      maximo: 45,
      mensaje: 'SABER se evalúa sobre 45. Ingresa una nota de 0 a 45.',
    },
    HACER: {
      maximo: 40,
      mensaje: 'HACER se evalúa sobre 40. Ingresa una nota de 0 a 40.',
    },
    AUTOEVALUACIÓN: {
      maximo: 5,
      mensaje: 'AUTOEVALUACIÓN se evalúa sobre 5. Ingresa una nota de 0 a 5.',
    },
  };
  if (valor === null || valor === '') return null;
  if (typeof valor === 'string' && valor.trim() === '') return limites[dimension].mensaje;
  const numeroNota = typeof valor === 'number' ? valor : Number(valor);
  return Number.isFinite(numeroNota) && numeroNota >= 0 && numeroNota <= limites[dimension].maximo
    ? null
    : limites[dimension].mensaje;
}

/** Promedio de las casillas llenas, redondeado; vacío devuelve null. */
export function promedioLlenos(valores: (number | null)[]): number | null {
  const llenos = valores.filter((valor): valor is number => valor !== null && Number.isFinite(valor));
  if (!llenos.length) return null;
  return Math.round(llenos.reduce((suma, valor) => suma + valor, 0) / llenos.length);
}

export function totalesAsistencia(
  fila: Record<string, MarcaAsistencia>,
  fechas: string[],
): TotalesAsistencia {
  const marcas = fechas.map((_, i) => fila[String(i)] ?? '');
  const asistidos = marcas.filter((marca) => marca === '.').length;
  const licencias = marcas.filter((marca) => marca === 'L').length;
  const faltas = marcas.filter((marca) => marca === 'F').length;
  const atrasos = marcas.filter((marca) => marca === 'A').length;
  const totalDias = asistidos + licencias + faltas + atrasos;
  return {
    asistidos,
    licencias,
    faltas,
    atrasos,
    totalDias,
    serAsistencia: totalDias ? (asistidos / totalDias) * 10 : null,
  };
}

/** Ser (Asistencia + Resp. y solidaridad), Saber, Hacer y Autoevaluación del trimestre. */
export function calcularTrimestre(
  notas: Record<string, string | null>,
  marcas: Record<string, MarcaAsistencia>,
  fechas: string[],
): ResultadoTrimestre {
  const serAsistencia = totalesAsistencia(marcas, fechas).serAsistencia;
  const ser = promedioLlenos([
    serAsistencia,
    numero(notas['ser_resp']),
    numero(notas['ser_extra']),
  ]);
  const saber = promedioLlenos(
    Array.from({ length: CASILLAS_SABER }, (_, i) => numero(notas[`saber_${i}`])),
  );
  const hacer = promedioLlenos(
    Array.from({ length: CASILLAS_HACER }, (_, i) => numero(notas[`hacer_${i}`])),
  );
  const autoevaluacion = numero(notas['autoeval']);
  const dimensiones = [ser, saber, hacer, autoevaluacion];
  const trimestral = dimensiones.every((valor) => valor !== null)
    ? dimensiones.reduce((suma, valor) => suma + (valor ?? 0), 0)
    : null;
  const situacion =
    trimestral === null ? '' : trimestral >= 51 ? 'PROMOVIDO' : 'RETENIDO';
  return { ser, saber, hacer, autoevaluacion, trimestral, situacion };
}

export function observacionPorNota(nota: number | null): string {
  if (nota === null) return '';
  if (nota <= 50) return 'En desarrollo';
  if (nota <= 68) return 'Desarrollo aceptable';
  if (nota <= 84) return 'Desarrollo óptimo';
  return 'Desarrollo pleno';
}

export function calcularAnual(notasTrimestre: (number | null)[]): number | null {
  if (notasTrimestre.length !== 3 || notasTrimestre.some((nota) => nota === null)) return null;
  return promedioLlenos(notasTrimestre);
}

export function resumenPeriodo(
  situaciones: ('PROMOVIDO' | 'RETENIDO' | '')[],
  generos: ('M' | 'F' | '')[],
  promedios: (number | null)[],
  estudiantesPresentes: boolean[],
): ResumenPeriodo {
  let efectivosM = 0;
  let efectivosF = 0;
  let efectivosT = 0;
  let promovidosM = 0;
  let promovidosF = 0;
  let promovidosT = 0;
  let retenidosM = 0;
  let retenidosF = 0;
  let retenidosT = 0;
  estudiantesPresentes.forEach((presente, i) => {
    if (!presente) return;
    efectivosT++;
    if (generos[i] === 'M') efectivosM++;
    if (generos[i] === 'F') efectivosF++;
  });
  situaciones.forEach((situacion, i) => {
    if (!situacion) return;
    if (situacion === 'PROMOVIDO') {
      promovidosT++;
      if (generos[i] === 'M') promovidosM++;
      if (generos[i] === 'F') promovidosF++;
    } else {
      retenidosT++;
      if (generos[i] === 'M') retenidosM++;
      if (generos[i] === 'F') retenidosF++;
    }
  });
  return {
    efectivosM,
    efectivosF,
    efectivosT,
    promovidosM,
    promovidosF,
    promovidosT,
    retenidosM,
    retenidosF,
    retenidosT,
    porcentajePromovidos: efectivosT ? Math.round((promovidosT / efectivosT) * 100) : 0,
    porcentajeRetenidos: efectivosT ? Math.round((retenidosT / efectivosT) * 100) : 0,
    promedio: promedioLlenos(promedios),
  };
}

export function porcentajeTemas(avanzados: number | null, programados: number | null): number | null {
  if (avanzados === null || !programados) return null;
  return Math.round((avanzados / programados) * 100);
}

export function calcularEdad(fechaNac: string, referencia = new Date()): string {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(fechaNac)) return '';
  const nacimiento = new Date(`${fechaNac}T12:00`);
  let edad = referencia.getFullYear() - nacimiento.getFullYear();
  const mes = referencia.getMonth() - nacimiento.getMonth();
  if (mes < 0 || (mes === 0 && referencia.getDate() < nacimiento.getDate())) edad--;
  return edad >= 0 && edad <= 120 ? String(edad) : '';
}
