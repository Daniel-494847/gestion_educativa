import { Component, DestroyRef, inject } from '@angular/core';
import { RouterOutlet } from '@angular/router';

@Component({
  imports: [RouterOutlet],
  selector: 'app-root',
  templateUrl: './app.html',
})
export class App {
  private readonly destroyRef = inject(DestroyRef);

  constructor() {
    const evitarCambioPorRueda = (evento: WheelEvent): void => {
      const objetivo = evento.target as Element | null;
      const control = objetivo?.closest<HTMLElement>(
        'select, input[type="number"], input[type="date"], input[type="month"], input[type="time"], input[type="datetime-local"], input[type="range"]',
      );
      if (!control) return;
      if (control instanceof HTMLSelectElement && document.activeElement === control) {
        evento.preventDefault();
      }
      control.blur();
    };

    document.addEventListener('wheel', evitarCambioPorRueda, {
      passive: false,
      capture: true,
    });
    this.destroyRef.onDestroy(() =>
      document.removeEventListener('wheel', evitarCambioPorRueda, { capture: true }),
    );
  }
}
