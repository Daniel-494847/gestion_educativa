export interface RutaMenu {
  id: string;
  nombre: string;
  icono: string;
  ruta: string;
  queryParams?: Record<string, string>;
}

// Las opciones del sidebar abren las pestañas oficiales de vista_previa_registro.html.
export const RUTAS_MENU: RutaMenu[] = [
  {
    id: 'estudiantes',
    nombre: 'Filiaciones',
    icono: 'bi-people',
    ruta: 'registro-oficial',
    queryParams: { pestana: '0' },
  },
  {
    id: 'evaluacion',
    nombre: 'Calificaciones',
    icono: 'bi-pencil-square',
    ruta: 'registro-oficial',
    queryParams: { pestana: '2' },
  },
  {
    id: 'asistencia',
    nombre: 'Asistencias',
    icono: 'bi-calendar-check',
    ruta: 'registro-oficial',
    queryParams: { pestana: '1' },
  },
  {
    id: 'informes',
    nombre: 'Centralizadores',
    icono: 'bi-file-earmark-bar-graph',
    ruta: 'registro-oficial',
    queryParams: { pestana: '7' },
  },
  {
    id: 'reportes',
    nombre: 'Reportes',
    icono: 'bi-person-lines-fill',
    ruta: 'registro-oficial',
    queryParams: { pestana: '9' },
  },
  {
    id: 'registro',
    nombre: 'Registro oficial',
    icono: 'bi-journal-text',
    ruta: 'registro-oficial',
  },
  { id: 'actividades', nombre: 'Actividades', icono: 'bi-link-45deg', ruta: 'actividades' },
  { id: 'configuracion', nombre: 'Configuraciones', icono: 'bi-sliders', ruta: 'configuracion' },
];

export const RUTAS_POR_DEFECTO_DOCENTE = [
  'estudiantes',
  'evaluacion',
  'asistencia',
  'informes',
  'reportes',
  'registro',
  'actividades',
];

export const RUTAS_POR_DEFECTO_DIRECTOR = RUTAS_MENU.map((ruta) => ruta.id);

export const TODAS_LAS_RUTAS = RUTAS_MENU.map((ruta) => ruta.id);

/** Perfiles anteriores sin rutas guardadas conservan el acceso completo a las secciones académicas. */
export function rutasPermitidas(rol: string | null, rutasPerfil: string[] | null | undefined): string[] {
  if (rol === 'administrador' || rol === 'director' || !rutasPerfil) return TODAS_LAS_RUTAS;
  return rutasPerfil;
}
