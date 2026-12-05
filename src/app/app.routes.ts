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
        path: 'docentes',
        canActivate: [adminGuard],
        loadComponent: () =>
          import('./features/docentes/docentes.component').then(
            (modulo) => modulo.DocentesComponent,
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
