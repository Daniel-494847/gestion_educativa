import { Component, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { AuthService } from '../../core/auth/auth.service';

@Component({
  selector: 'app-recuperar',
  standalone: true,
  imports: [ReactiveFormsModule, RouterLink],
  templateUrl: './recuperar.component.html',
})
export class RecuperarComponent {
  private readonly auth = inject(AuthService);
  private readonly formBuilder = inject(FormBuilder);
  readonly cargando = signal(false);
  readonly enviado = signal(false);
  readonly error = signal('');
  readonly formulario = this.formBuilder.nonNullable.group({
    correo: ['', [Validators.required, Validators.email]],
  });

  async enviar(): Promise<void> {
    if (this.formulario.invalid || this.cargando()) return;
    this.cargando.set(true);
    this.error.set('');
    const { correo } = this.formulario.getRawValue();
    try {
      await this.auth.enviarRecuperacion(correo);
      this.enviado.set(true);
    } catch (error) {
      const codigo = (error as { code?: string }).code ?? '';
      // No revelamos si la cuenta existe: se muestra el mismo aviso.
      if (codigo === 'auth/user-not-found') {
        this.enviado.set(true);
      } else {
        this.error.set(this.mensajeError(codigo));
      }
    } finally {
      this.cargando.set(false);
    }
  }

  private mensajeError(codigo: string): string {
    switch (codigo) {
      case 'auth/invalid-email':
        return 'El correo no tiene un formato válido.';
      case 'auth/too-many-requests':
        return 'Se hicieron demasiados intentos. Espera unos minutos e inténtalo otra vez.';
      case 'auth/network-request-failed':
        return 'No hay conexión. Revisa tu internet e inténtalo de nuevo.';
      case 'auth/unauthorized-continue-uri':
        return 'El enlace de recuperación no está autorizado. Contacta al administrador del sistema.';
      default:
        return 'No se pudo enviar el correo de recuperación. Inténtalo de nuevo.';
    }
  }
}
