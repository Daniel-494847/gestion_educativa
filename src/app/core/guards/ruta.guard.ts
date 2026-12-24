import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import { AuthService } from '../auth/auth.service';
import { DatosService } from '../services/datos.service';
import { UsuarioPerfil } from '../../models/academico.model';
import { rutasPermitidas } from '../utils/rutas-menu.util';

export const rutaGuard: CanActivateFn = async (ruta) => {
  const auth = inject(AuthService);
  const datos = inject(DatosService);
  const router = inject(Router);
  const usuario = await firstValueFrom(auth.usuario$);
  if (!usuario) return router.createUrlTree(['/ingresar']);
  const rol = await auth.obtenerRol(usuario);
  if (rol === 'administrador') return true;
  const idRuta = ruta.data['ruta'] as string | undefined;
  if (!idRuta) return true;
  const perfil = await datos.obtenerDocumento<UsuarioPerfil>(['usuarios', usuario.uid]);
  return rutasPermitidas(rol, perfil?.rutas).includes(idRuta)
    ? true
    : router.createUrlTree(['/']);
};
