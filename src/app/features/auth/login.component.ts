import { Component, inject, signal } from '@angular/core';
import { ReactiveFormsModule, FormBuilder, Validators } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { AuthService } from '../../core/auth/auth.service';

@Component({
  selector: 'app-login',
  standalone: true,
  imports: [ReactiveFormsModule, RouterLink],
  templateUrl: './login.component.html',
})
export class LoginComponent {
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);
  private readonly formBuilder = inject(FormBuilder);
  readonly cargando = signal(false);
  readonly error = signal('');
  readonly aviso = signal('');
  readonly formulario = this.formBuilder.nonNullable.group({
    correo: ['', [Validators.required, Validators.email]],
    clave: ['', [Validators.required, Validators.minLength(8)]],
  });

  constructor() {
    if (this.route.snapshot.queryParamMap.get('error') === 'rol') {
      this.error.set('Tu cuenta no tiene un rol habilitado. Solicita acceso al administrador.');
    }
    if (this.route.snapshot.queryParamMap.get('recuperado') === '1') {
      this.aviso.set('Tu contraseña se actualizó correctamente. Ya puedes ingresar.');
    }
  }

  async ingresar(): Promise<void> {
    if (this.formulario.invalid || this.cargando()) return;
    this.cargando.set(true);
    this.error.set('');
    this.aviso.set('');
    const { correo, clave } = this.formulario.getRawValue();
    try {
      const { user } = await this.auth.iniciarSesion(correo, clave);
      if (!(await this.auth.obtenerRol(user))) {
        await this.auth.cerrarSesion();
        this.error.set('Tu cuenta no tiene un rol habilitado. Solicita acceso al administrador.');
        return;
      }
      await this.router.navigateByUrl('/');
    } catch {
      this.error.set(
        'No se pudo iniciar sesión. Revisa el correo y la contraseña e inténtalo de nuevo.',
      );
    } finally {
      this.cargando.set(false);
    }
  }
}
