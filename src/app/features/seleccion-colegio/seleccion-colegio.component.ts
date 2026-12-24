import { Component, DestroyRef, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { AuthService } from '../../core/auth/auth.service';
import { ColegioActivoService } from '../../core/services/colegio-activo.service';
import { DatosService } from '../../core/services/datos.service';
import { Colegio, UsuarioPerfil } from '../../models/academico.model';

@Component({
  selector: 'app-seleccion-colegio',
  standalone: true,
  templateUrl: './seleccion-colegio.component.html',
})
export class SeleccionColegioComponent {
  private readonly auth = inject(AuthService);
  private readonly datos = inject(DatosService);
  private readonly destroyRef = inject(DestroyRef);
  readonly colegioActivo = inject(ColegioActivoService);

  readonly colegios = signal<Colegio[]>([]);
  readonly permitidos = signal<string[] | null>(null);
  readonly cargando = signal(true);
  readonly error = signal('');

  readonly visibles = computed(() => {
    const permitidos = this.permitidos();
    return permitidos
      ? this.colegios().filter((colegio) => permitidos.includes(colegio.id))
      : this.colegios();
  });

  constructor() {
    this.datos
      .observarColegios()
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (colegios) => {
          this.colegios.set(colegios);
          this.cargando.set(false);
          const activo = this.colegioActivo.colegio();
          if (activo && !colegios.some((item) => item.id === activo.id)) {
            this.colegioActivo.limpiar();
          }
        },
        error: () => {
          this.error.set('No se pudieron cargar las unidades educativas.');
          this.cargando.set(false);
        },
      });
    this.auth.usuario$
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe((usuario) => {
        if (!usuario) return;
        this.datos
          .observarDocumento<UsuarioPerfil>(['usuarios', usuario.uid])
          .pipe(takeUntilDestroyed(this.destroyRef))
          .subscribe({
            next: (perfil) => this.permitidos.set(perfil?.colegios ?? []),
            error: () => undefined,
          });
      });
  }

  elegir(colegio: Colegio): void {
    this.colegioActivo.seleccionar(colegio);
  }
}
