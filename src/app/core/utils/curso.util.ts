import { ConfigCurso, Curso, NivelEducativo } from '../../models/academico.model';

export const GRADOS_POR_DEFECTO = [
  'Primero',
  'Segundo',
  'Tercero',
  'Cuarto',
  'Quinto',
  'Sexto',
] as const;

export const PARALELOS_POR_DEFECTO = ['A', 'B'] as const;

export const CAMPOS_CURRICULARES = [
  'Cosmos y Pensamiento',
  'Comunidad y Sociedad',
  'Vida, Tierra y Territorio',
  'Ciencia, Tecnología y Producción',
] as const;

export interface MateriaPorDefecto {
  nombre: string;
  codigo: string;
  nivel: NivelEducativo;
  area: string;
  campo: string;
  detalle?: string;
  activa: boolean;
}

/** Materias oficiales de Primaria, agrupadas por los 4 campos curriculares. */
export const MATERIAS_PRIMARIA_POR_DEFECTO: MateriaPorDefecto[] = [
  {
    nombre: 'Valores, Espiritualidades y Religiones',
    codigo: 'VER-P',
    nivel: 'Primaria',
    area: 'Valores, Espiritualidades y Religiones',
    campo: 'Cosmos y Pensamiento',
    activa: true,
  },
  {
    nombre: 'Comunicación y Lenguajes',
    codigo: 'CL-P',
    nivel: 'Primaria',
    area: 'Comunicación y Lenguajes',
    campo: 'Comunidad y Sociedad',
    detalle:
      'Incluye lectura, escritura y, según el grado/material, apoyos de lengua originaria o lengua extranjera/inglés.',
    activa: true,
  },
  {
    nombre: 'Artes Plásticas y Visuales',
    codigo: 'APV-P',
    nivel: 'Primaria',
    area: 'Artes Plásticas y Visuales',
    campo: 'Comunidad y Sociedad',
    activa: true,
  },
  {
    nombre: 'Educación Musical',
    codigo: 'EM-P',
    nivel: 'Primaria',
    area: 'Educación Musical',
    campo: 'Comunidad y Sociedad',
    activa: true,
  },
  {
    nombre: 'Educación Física y Deportes',
    codigo: 'EFD-P',
    nivel: 'Primaria',
    area: 'Educación Física y Deportes',
    campo: 'Comunidad y Sociedad',
    activa: true,
  },
  {
    nombre: 'Ciencias Sociales',
    codigo: 'CS-P',
    nivel: 'Primaria',
    area: 'Ciencias Sociales',
    campo: 'Comunidad y Sociedad',
    activa: true,
  },
  {
    nombre: 'Ciencias Naturales',
    codigo: 'CN-P',
    nivel: 'Primaria',
    area: 'Ciencias Naturales',
    campo: 'Vida, Tierra y Territorio',
    activa: true,
  },
  {
    nombre: 'Matemática',
    codigo: 'MAT-P',
    nivel: 'Primaria',
    area: 'Matemática',
    campo: 'Ciencia, Tecnología y Producción',
    activa: true,
  },
  {
    nombre: 'Técnica Tecnológica',
    codigo: 'TT-P',
    nivel: 'Primaria',
    area: 'Técnica Tecnológica',
    campo: 'Ciencia, Tecnología y Producción',
    activa: true,
  },
];

/** Materias oficiales de Secundaria, agrupadas por los 4 campos curriculares. */
export const MATERIAS_SECUNDARIA_POR_DEFECTO: MateriaPorDefecto[] = [
  {
    nombre: 'Cosmovisiones, Filosofía y Psicología',
    codigo: 'CFP-S',
    nivel: 'Secundaria',
    area: 'Cosmovisiones, Filosofía y Psicología',
    campo: 'Cosmos y Pensamiento',
    activa: true,
  },
  {
    nombre: 'Valores, Espiritualidad y Religiones',
    codigo: 'VER-S',
    nivel: 'Secundaria',
    area: 'Valores, Espiritualidad y Religiones',
    campo: 'Cosmos y Pensamiento',
    activa: true,
  },
  {
    nombre: 'Comunicación y Lenguajes: Lengua Castellana y Lengua Originaria',
    codigo: 'CL-S',
    nivel: 'Secundaria',
    area: 'Comunicación y Lenguajes: Lengua Castellana y Lengua Originaria',
    campo: 'Comunidad y Sociedad',
    activa: true,
  },
  {
    nombre: 'Lengua Extranjera (inglés)',
    codigo: 'LE-S',
    nivel: 'Secundaria',
    area: 'Lengua Extranjera (inglés)',
    campo: 'Comunidad y Sociedad',
    activa: true,
  },
  {
    nombre: 'Ciencias Sociales',
    codigo: 'CS-S',
    nivel: 'Secundaria',
    area: 'Ciencias Sociales',
    campo: 'Comunidad y Sociedad',
    activa: true,
  },
  {
    nombre: 'Educación Física y Deportes',
    codigo: 'EFD-S',
    nivel: 'Secundaria',
    area: 'Educación Física y Deportes',
    campo: 'Comunidad y Sociedad',
    activa: true,
  },
  {
    nombre: 'Educación Musical',
    codigo: 'EM-S',
    nivel: 'Secundaria',
    area: 'Educación Musical',
    campo: 'Comunidad y Sociedad',
    activa: true,
  },
  {
    nombre: 'Artes Plásticas y Visuales',
    codigo: 'APV-S',
    nivel: 'Secundaria',
    area: 'Artes Plásticas y Visuales',
    campo: 'Comunidad y Sociedad',
    activa: true,
  },
  {
    nombre: 'Ciencias Naturales: Biología – Geografía',
    codigo: 'CN-BG-S',
    nivel: 'Secundaria',
    area: 'Ciencias Naturales: Biología – Geografía',
    campo: 'Vida, Tierra y Territorio',
    activa: true,
  },
  {
    nombre: 'Ciencias Naturales: Física',
    codigo: 'CN-F-S',
    nivel: 'Secundaria',
    area: 'Ciencias Naturales: Física',
    campo: 'Vida, Tierra y Territorio',
    activa: true,
  },
  {
    nombre: 'Ciencias Naturales: Química',
    codigo: 'CN-Q-S',
    nivel: 'Secundaria',
    area: 'Ciencias Naturales: Química',
    campo: 'Vida, Tierra y Territorio',
    activa: true,
  },
  {
    nombre: 'Matemática',
    codigo: 'MAT-S',
    nivel: 'Secundaria',
    area: 'Matemática',
    campo: 'Ciencia, Tecnología y Producción',
    activa: true,
  },
  {
    nombre: 'Técnica Tecnológica General',
    codigo: 'TTG-S',
    nivel: 'Secundaria',
    area: 'Técnica Tecnológica General',
    campo: 'Ciencia, Tecnología y Producción',
    activa: true,
  },
  {
    nombre: 'Técnica Tecnológica',
    codigo: 'TT-S',
    nivel: 'Secundaria',
    area: 'Técnica Tecnológica',
    campo: 'Ciencia, Tecnología y Producción',
    activa: true,
  },
];

export const MATERIAS_POR_NIVEL: Record<NivelEducativo, MateriaPorDefecto[]> = {
  Primaria: MATERIAS_PRIMARIA_POR_DEFECTO,
  Secundaria: MATERIAS_SECUNDARIA_POR_DEFECTO,
};

/** Unión de áreas de ambos niveles para listados generales. */
export const AREAS_INICIALES = [
  ...new Set([
    ...MATERIAS_PRIMARIA_POR_DEFECTO,
    ...MATERIAS_SECUNDARIA_POR_DEFECTO,
  ].map((materia) => materia.area)),
];

export const MESES_INICIALES = ['feb', 'mar', 'abr', 'may', 'jun', 'jul'];

/** Áreas, campos y materias guardados en Firestore al crear el colegio. */
export function areasPorDefecto(nivel: NivelEducativo | string = 'Primaria'): string[] {
  return [
    ...new Set(
      materiasPorDefecto(nivel).map((materia) => materia.area),
    ),
  ];
}

export function camposPorDefecto(): string[] {
  return [...CAMPOS_CURRICULARES];
}

export function materiasPorDefecto(nivel: NivelEducativo | string): MateriaPorDefecto[] {
  return [...(MATERIAS_POR_NIVEL[nivel as NivelEducativo] ?? MATERIAS_PRIMARIA_POR_DEFECTO)];
}

export function configuracionPorDefecto(areas: string[] = AREAS_INICIALES): ConfigCurso {
  return {
    dimensiones: {
      ser: { max: 10, criterios: 2 },
      saber: { max: 45, criterios: 6 },
      hacer: { max: 40, criterios: 6 },
      auto: { max: 5, criterios: 1 },
    },
    notaMinima: 51,
    areas: [...(areas.length ? areas : AREAS_INICIALES)],
    meses: [...MESES_INICIALES],
  };
}

export type CursoNuevo = Omit<Curso, 'id' | 'colegioId'>;

/** Genera por defecto 1 A, 1 B, 2 A, 2 B, ..., 6 A y 6 B. */
export function cursosPorDefecto(
  gestion: number,
  nivel: NivelEducativo | string,
  maestroUid = '',
  areas: string[] = AREAS_INICIALES,
): CursoNuevo[] {
  return GRADOS_POR_DEFECTO.flatMap((grado) =>
    PARALELOS_POR_DEFECTO.map((paralelo) => ({
      grado,
      paralelo,
      nivel,
      gestion,
      maestroUid,
      docenteUids: maestroUid ? [maestroUid] : [],
      archivado: false,
      config: configuracionPorDefecto(areas),
      trimestres: {
        t1: { estado: 'abierto' as const, cierre: null },
        t2: { estado: 'abierto' as const, cierre: null },
        t3: { estado: 'abierto' as const, cierre: null },
      },
    })),
  );
}
