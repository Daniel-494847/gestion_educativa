import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import { AuthService } from '../auth/auth.service';

export const adminGuard: CanActivateFn = async () => {
  const auth = inject(AuthService);
  const router = inject(Router);
  const usuario = await firstValueFrom(auth.usuario$);
  if (!usuario) return router.createUrlTree(['/ingresar']);
  const rol = await auth.obtenerRol(usuario);
  return rol === 'administrador' ? true : router.createUrlTree(['/']);
};
