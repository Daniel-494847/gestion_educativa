import { Component, inject, signal } from '@angular/core';
import {
  AbstractControl,
  FormBuilder,
  ReactiveFormsModule,
  ValidationErrors,
  Validators,
} from '@angular/forms';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { AuthService } from '../../core/auth/auth.service';

type EstadoRestablecer = 'verificando' | 'listo' | 'invalido' | 'guardado';

@Component({
  selector: 'app-restablecer',
  standalone: true,
  imports: [ReactiveFormsModule, RouterLink],
  templateUrl: './restablecer.component.html',
})
export class RestablecerComponent {
  private readonly auth = inject(AuthService);
  private readonly route = inject(ActivatedRoute);
  private readonly formBuilder = inject(FormBuilder);
  readonly estado = signal<EstadoRestablecer>('verificando');
  readonly correo = signal('');
  readonly error = signal('');
  readonly cargando = signal(false);
  private codigo = '';
  readonly formulario = this.formBuilder.nonNullable.group(
    {
      clave: ['', [Validators.required, Validators.minLength(8)]],
      confirmar: ['', [Validators.required]],
    },
    {
      validators: (grupo: AbstractControl): ValidationErrors | null =>
        grupo.get('clave')?.value === grupo.get('confirmar')?.value ? null : { noCoincide: true },
    },
  );

  constructor() {
    this.codigo = this.route.snapshot.queryParamMap.get('oobCode') ?? '';
    if (!this.codigo) {
      this.estado.set('invalido');
      this.error.set('El enlace no contiene un código de recuperación válido. Solicita uno nuevo.');
      return;
    }
    void this.verificar();
  }

  async restablecer(): Promise<void> {
    if (this.formulario.invalid || this.cargando()) return;
    this.cargando.set(true);
    this.error.set('');
    const { clave } = this.formulario.getRawValue();
    try {
      await this.auth.restablecerContrasena(this.codigo, clave);
      this.formulario.reset();
      this.estado.set('guardado');
    } catch (error) {
      this.error.set(this.mensajeError((error as { code?: string }).code ?? ''));
    } finally {
      this.cargando.set(false);
    }
  }

  private async verificar(): Promise<void> {
    try {
      const correo = await this.auth.verificarCodigoRecuperacion(this.codigo);
      this.correo.set(correo);
      this.estado.set('listo');
    } catch (error) {
      this.estado.set('invalido');
      this.error.set(this.mensajeError((error as { code?: string }).code ?? ''));
    }
  }

  private mensajeError(codigo: string): string {
    switch (codigo) {
      case 'auth/expired-action-code':
        return 'El enlace de recuperación caducó. Solicita uno nuevo.';
      case 'auth/invalid-action-code':
        return 'El enlace de recuperación no es válido o ya fue utilizado. Solicita uno nuevo.';
      case 'auth/weak-password':
        return 'La contraseña es demasiado débil. Usa al menos 8 caracteres.';
      case 'auth/network-request-failed':
        return 'No hay conexión. Revisa tu internet e inténtalo de nuevo.';
      case 'auth/too-many-requests':
        return 'Se hicieron demasiados intentos. Espera unos minutos e inténtalo otra vez.';
      default:
        return 'No se pudo restablecer la contraseña. Solicita un nuevo enlace e inténtalo de nuevo.';
    }
  }
}
