import { Routes } from '@angular/router';
import { authGuard } from './core/guards/auth.guard';
import { adminGuard } from './core/guards/admin.guard';

export const routes: Routes = [
  {
    path: 'ingresar',
    loadComponent: () =>
      import('./features/auth/login.component').then((modulo) => modulo.LoginComponent),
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
        path: 'estudiantes',
        loadComponent: () =>
          import('./features/estudiantes/estudiantes.component').then(
            (modulo) => modulo.EstudiantesComponent,
          ),
      },
      {
        path: 'asistencia',
        loadComponent: () =>
          import('./features/asistencia/asistencia.component').then(
            (modulo) => modulo.AsistenciaComponent,
          ),
      },
      {
        path: 'evaluacion',
        loadComponent: () =>
          import('./features/evaluacion/evaluacion.component').then(
            (modulo) => modulo.EvaluacionComponent,
          ),
      },
      {
        path: 'informes',
        loadComponent: () =>
          import('./features/informes/informes.component').then(
            (modulo) => modulo.InformesComponent,
          ),
      },
      {
        path: 'configuracion',
        canActivate: [adminGuard],
        loadComponent: () =>
          import('./features/configuracion/configuracion.component').then(
            (modulo) => modulo.ConfiguracionComponent,
          ),
      },
    ],
  },
  { path: '**', redirectTo: '' },
];
