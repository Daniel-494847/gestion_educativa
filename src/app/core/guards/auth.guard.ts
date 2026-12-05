import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { filter, firstValueFrom } from 'rxjs';
import { AuthService } from '../auth/auth.service';

export const authGuard: CanActivateFn = async () => {
  const auth = inject(AuthService);
  const router = inject(Router);
  const usuario = await firstValueFrom(
    auth.usuario$.pipe(filter((valor) => valor !== undefined)),
  );
  if (!usuario) return router.createUrlTree(['/ingresar']);
  const rol = await auth.obtenerRol(usuario);
  return rol ? true : router.createUrlTree(['/ingresar'], { queryParams: { error: 'rol' } });
};
