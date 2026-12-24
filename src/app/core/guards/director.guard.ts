import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import { AuthService } from '../auth/auth.service';

/** Permite a administradores y directores gestionar la información de la unidad educativa. */
export const adminODirectorGuard: CanActivateFn = async () => {
  const auth = inject(AuthService);
  const router = inject(Router);
  const usuario = await firstValueFrom(auth.usuario$);
  if (!usuario) return router.createUrlTree(['/ingresar']);
  const rol = await auth.obtenerRol(usuario);
  return rol === 'administrador' || rol === 'director'
    ? true
    : router.createUrlTree(['/']);
};
