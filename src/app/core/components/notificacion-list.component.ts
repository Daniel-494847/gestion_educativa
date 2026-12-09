import { Component, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { NotificacionService, TipoNotificacion } from '../services/notificacion.service';

const iconoPorTipo: Record<TipoNotificacion, string> = {
  exito: 'bi-check-circle-fill text-success',
  error: 'bi-exclamation-circle-fill text-danger',
  advertencia: 'bi-exclamation-triangle-fill text-warning',
  info: 'bi-info-circle-fill text-info',
};

@Component({
  selector: 'app-notificacion-list',
  standalone: true,
  imports: [CommonModule],
  template: `
    <div class="position-fixed bottom-0 end-0 p-3" style="z-index: 1055;">
      @for (notif of notificacion.activas(); track $index) {
        <div
          class="alert alert-dismissible fade show shadow"
          [class.alert-success]="notif.tipo === 'exito'"
          [class.alert-danger]="notif.tipo === 'error'"
          [class.alert-warning]="notif.tipo === 'advertencia'"
          [class.alert-info]="notif.tipo === 'info'"
          role="alert"
        >
          <i class="bi {{ iconoPorTipo[notif.tipo] }} me-2"></i>
          {{ notif.texto }}
          <button type="button" class="btn-close" (click)="notificacion.limpiar()" aria-label="Cerrar"></button>
        </div>
      }
    </div>
  `,
})
export class NotificacionListComponent {
  readonly notificacion = inject(NotificacionService);
  readonly iconoPorTipo = iconoPorTipo;
}
