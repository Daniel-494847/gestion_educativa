import { RolUsuario } from '../../models/academico.model';

export interface OpcionRol {
  id: RolUsuario;
  nombre: string;
  descripcion: string;
}

export const ROLES: OpcionRol[] = [
  {
    id: 'administrador',
    nombre: 'Administrador',
    descripcion: 'Acceso total al sistema: colegios, materias, docentes y todos los cursos.',
  },
  {
    id: 'director',
    nombre: 'Director',
    descripcion: 'Acceso a toda la información de su unidad educativa.',
  },
  {
    id: 'docente',
    nombre: 'Docente',
    descripcion: 'Solo a los cursos y materias que le sean asignados.',
  },
];

export function normalizarRol(valor: unknown): RolUsuario | null {
  if (valor === 'administrador' || valor === 'director') return valor;
  if (valor === 'docente' || valor === 'maestro' || valor === 'Docente') return 'docente';
  if (valor === 'Director') return 'director';
  return null;
}

export function etiquetaRol(rol: RolUsuario | null): string {
  return ROLES.find((item) => item.id === rol)?.nombre ?? (rol ?? 'Sin rol');
}
