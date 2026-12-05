export type RolUsuario = 'administrador' | 'maestro';
export type EstadoEstudiante =
  | 'EFECTIVO'
  | 'NO INCORPORADO'
  | 'RETIRADO ABANDONO'
  | 'RETIRADO TRASLADO';
export type CodigoAsistencia = 'p' | 'A' | 'L' | 'F' | '';
export type Trimestre = 't1' | 't2' | 't3';

export interface UsuarioPerfil {
  nombre: string;
  correo: string;
  rol: RolUsuario;
  colegios: string[];
}

export interface Estudiante {
  id: string;
  nro: number;
  apellidos: string;
  nombres: string;
  rude: string;
  ci: string;
  fechaNac: string;
  genero: 'M' | 'F';
  procedencia: string;
  apoderado: { nombre: string; celular: string };
  domicilio: string;
  estado: EstadoEstudiante;
}

export interface DimensionConfig {
  max: number;
  criterios: number;
}

export interface ConfigCurso {
  dimensiones: {
    ser: DimensionConfig;
    saber: DimensionConfig;
    hacer: DimensionConfig;
    auto: DimensionConfig;
  };
  notaMinima: number;
  areas: string[];
  meses: string[];
}

export interface Curso {
  id: string;
  colegioId: string;
  grado: string;
  paralelo: string;
  nivel: string;
  gestion: number;
  maestroUid: string;
  archivado: boolean;
  config: ConfigCurso;
  trimestres: Record<Trimestre, { estado: 'abierto' | 'bloqueado'; cierre: string | null }>;
}

export interface NotasEstudiante {
  ser: (number | null)[];
  saber: (number | null)[];
  hacer: (number | null)[];
  auto: number | null;
}

export interface RegistroEvaluacion {
  criterios: {
    ser: { nombre: string }[];
    saber: { nombre: string }[];
    hacer: { nombre: string }[];
  };
  notas: Record<string, NotasEstudiante>;
}

export interface ResultadoEvaluacion {
  ser: number | null;
  saber: number | null;
  hacer: number | null;
  auto: number | null;
  total: number | null;
  situacion: 'APROBADO' | 'REPROBADO' | '';
}

export interface ResumenAsistencia {
  atrasos: number;
  licencias: number;
  faltas: number;
  diasTrabajados: number;
  porcentaje: number | null;
}

export interface Colegio extends Record<string, unknown> {
  id: string;
  nombre: string;
  sie: string;
  departamento: string;
  distrito: string;
  turno: string;
  director: string;
  escudoBase64?: string;
}
