import { Routes } from '@angular/router';
import { authGuard } from './core/guards/auth.guard';
import { adminGuard } from './core/guards/admin.guard';
import { adminODirectorGuard } from './core/guards/director.guard';
import { rutaGuard } from './core/guards/ruta.guard';

export const routes: Routes = [
  {
    path: 'ingresar',
    loadComponent: () =>
      import('./features/auth/login.component').then((modulo) => modulo.LoginComponent),
  },
  {
    path: 'recuperar',
    loadComponent: () =>
      import('./features/auth/recuperar.component').then((modulo) => modulo.RecuperarComponent),
  },
  {
    path: 'restablecer',
    loadComponent: () =>
      import('./features/auth/restablecer.component').then((modulo) => modulo.RestablecerComponent),
  },
  {
    path: '',
    canActivate: [authGuard],
    loadComponent: () =>
      import('./layout/app-shell.component').then((modulo) => modulo.AppShellComponent),
    children: [
      {
        path: '',
        loadComponent: () =>
          import('./features/dashboard/dashboard.component').then(
            (modulo) => modulo.DashboardComponent,
          ),
      },
      {
        path: 'perfil',
        loadComponent: () =>
          import('./features/perfil/perfil.component').then((modulo) => modulo.PerfilComponent),
      },
      {
        path: 'estudiantes',
        canActivate: [rutaGuard],
        data: { ruta: 'estudiantes' },
        loadComponent: () =>
          import('./features/estudiantes/estudiantes.component').then(
            (modulo) => modulo.EstudiantesComponent,
          ),
      },
      {
        path: 'asistencia',
        canActivate: [rutaGuard],
        data: { ruta: 'asistencia' },
        loadComponent: () =>
          import('./features/asistencia/asistencia.component').then(
            (modulo) => modulo.AsistenciaComponent,
          ),
      },
      {
        path: 'evaluacion',
        canActivate: [rutaGuard],
        data: { ruta: 'evaluacion' },
        loadComponent: () =>
          import('./features/evaluacion/evaluacion.component').then(
            (modulo) => modulo.EvaluacionComponent,
          ),
      },
      {
        path: 'informes',
        canActivate: [rutaGuard],
        data: { ruta: 'informes' },
        loadComponent: () =>
          import('./features/informes/informes.component').then(
            (modulo) => modulo.InformesComponent,
          ),
      },
      {
        path: 'registro-oficial',
        canActivate: [rutaGuard],
        data: { ruta: 'registro' },
        loadComponent: () =>
          import('./features/registro-oficial/registro-oficial.component').then(
            (modulo) => modulo.RegistroOficialComponent,
          ),
      },
      {
        path: 'actividades',
        canActivate: [rutaGuard],
        data: { ruta: 'actividades' },
        loadComponent: () =>
          import('./features/actividades/actividades.component').then(
            (modulo) => modulo.ActividadesComponent,
          ),
      },
      {
        path: 'materias',
        canActivate: [adminGuard],
        loadComponent: () =>
          import('./features/materias/materias.component').then(
            (modulo) => modulo.MateriasComponent,
          ),
      },
      {
        path: 'colegios',
        canActivate: [adminGuard],
        loadComponent: () =>
          import('./features/colegios/colegios.component').then(
            (modulo) => modulo.ColegiosComponent,
          ),
      },
      {
        path: 'docentes',
        canActivate: [adminODirectorGuard],
        loadComponent: () =>
          import('./features/docentes/docentes.component').then(
            (modulo) => modulo.DocentesComponent,
          ),
      },
      {
        path: 'configuracion',
        canActivate: [rutaGuard],
        data: { ruta: 'configuracion' },
        loadComponent: () =>
          import('./features/configuracion/configuracion.component').then(
            (modulo) => modulo.ConfiguracionComponent,
          ),
      },
    ],
  },
  { path: '**', redirectTo: '' },
];
