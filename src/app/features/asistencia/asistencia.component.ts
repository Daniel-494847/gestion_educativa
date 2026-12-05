import { Component, DestroyRef, effect, inject, signal } from '@angular/core';
import { DecimalPipe } from '@angular/common';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { CursoActualService } from '../../core/services/curso-actual.service';
import { DatosService } from '../../core/services/datos.service';
import { CalculosService } from '../../core/services/calculos.service';
import { CodigoAsistencia, Estudiante, Trimestre } from '../../models/academico.model';

interface DocumentoAsistencia extends Record<string, unknown> {
  trimestre: Trimestre;
  dias: string[];
  registros: Record<string, Record<string, CodigoAsistencia>>;
}

@Component({
  selector: 'app-asistencia',
  standalone: true,
  imports: [DecimalPipe],
  templateUrl: './asistencia.component.html',
})
export class AsistenciaComponent {
  private readonly datos = inject(DatosService);
  private readonly destroyRef = inject(DestroyRef);
  readonly cursoActual = inject(CursoActualService);
  readonly calculos = inject(CalculosService);
  readonly estudiantes = signal<Estudiante[]>([]);
  readonly meses = signal<string[]>([]);
  readonly mesSeleccionado = signal('');
  readonly dias = signal<string[]>([]);
  readonly registros = signal<Record<string, Record<string, CodigoAsistencia>>>({});
  readonly registrosGuardados = signal<Record<string, Record<string, CodigoAsistencia>>>({});
  readonly diasGuardados = signal<string[]>([]);
  readonly error = signal('');
  readonly mensaje = signal('');
  readonly guardando = signal(false);
  readonly codigos: { codigo: CodigoAsistencia; etiqueta: string }[] = [
    { codigo: '', etiqueta: '—' },
    { codigo: 'p', etiqueta: 'Presente' },
    { codigo: 'A', etiqueta: 'Atraso' },
    { codigo: 'L', etiqueta: 'Licencia' },
    { codigo: 'F', etiqueta: 'Falta' },
  ];

  constructor() {
    effect((onCleanup) => {
      const curso = this.cursoActual.curso();
      const mes = this.mesSeleccionado();
      this.estudiantes.set([]);
      this.dias.set([]);
      this.registros.set({});
      if (!curso) return;
      this.meses.set(curso.config.meses);
      if (!mes && curso.config.meses[0]) {
        this.mesSeleccionado.set(curso.config.meses[0]);
        return;
      }
      if (!mes) return;

      const trimestre = this.trimestreDelMes(mes);
      const suscripciones = [
        this.datos
          .observarEstudiantes(curso.colegioId, curso.id)
          .subscribe({
            next: (estudiantes) => this.estudiantes.set(estudiantes),
            error: () => this.error.set('No se pudo cargar la lista del curso.'),
          }),
        this.datos
          .observarDocumento<DocumentoAsistencia>([
            'colegios',
            curso.colegioId,
            'cursos',
            curso.id,
            'asistencia',
            `${trimestre}_${mes}`,
          ])
          .subscribe({
            next: (documento) => {
              this.dias.set(documento?.dias ?? []);
              this.registros.set(documento?.registros ?? {});
              this.diasGuardados.set(documento?.dias ?? []);
              this.registrosGuardados.set(structuredClone(documento?.registros ?? {}));
            },
            error: () => this.error.set('No se pudo cargar la asistencia de este mes.'),
          }),
      ];
      onCleanup(() => suscripciones.forEach((suscripcion) => suscripcion.unsubscribe()));
    });
  }

  trimestreDelMes(mes: string): Trimestre {
    const meses = this.cursoActual.curso()?.config.meses ?? [];
    const indice = meses.indexOf(mes);
    const posicion = indice < 0 ? 0 : indice;
    return `t${Math.min(3, Math.floor((posicion * 3) / Math.max(meses.length, 1)) + 1)}` as Trimestre;
  }

  bloqueado(): boolean {
    const trimestre = this.trimestreDelMes(this.mesSeleccionado());
    return this.cursoActual.curso()?.trimestres[trimestre]?.estado === 'bloqueado';
  }

  seleccionarMes(evento: Event): void {
    if (evento.target instanceof HTMLSelectElement) {
      this.mesSeleccionado.set(evento.target.value);
    }
  }

  seleccionarCodigo(estudianteId: string, dia: string, evento: Event): void {
    if (!(evento.target instanceof HTMLSelectElement)) return;
    const codigo = evento.target.value as CodigoAsistencia;
    this.registros.update((registros) => ({
      ...registros,
      [estudianteId]: { ...(registros[estudianteId] ?? {}), [dia]: codigo },
    }));
    this.mensaje.set('');
  }

  resumen(estudianteId: string) {
    return this.calculos.resumenAsistencia(
      this.registros()[estudianteId] ?? {},
      this.dias().length,
    );
  }

  agregarDia(): void {
    if (this.bloqueado()) return;
    const valor = window.prompt('Número del día (1–31):');
    if (!valor) return;
    const numero = Number(valor);
    if (!Number.isInteger(numero) || numero < 1 || numero > 31) {
      this.error.set('El día debe ser un número entero entre 1 y 31.');
      return;
    }
    const dia = String(numero);
    if (this.dias().includes(dia)) {
      this.error.set('Ese día ya está agregado.');
      return;
    }
    this.dias.update((dias) => [...dias, dia].sort((a, b) => Number(a) - Number(b)));
    this.error.set('');
  }

  quitarDia(dia: string): void {
    if (this.bloqueado()) return;
    const cantidad = this.estudiantes().filter((estudiante) => {
      return Boolean(this.registros()[estudiante.id]?.[dia]);
    }).length;
    if (cantidad && !window.confirm(`Se eliminarán ${cantidad} marcas del día ${dia}. ¿Continuar?`)) {
      return;
    }
    this.dias.update((dias) => dias.filter((actual) => actual !== dia));
    this.registros.update((registros) =>
      Object.fromEntries(
        Object.entries(registros).map(([id, marcas]) => {
          const nuevasMarcas = { ...marcas };
          delete nuevasMarcas[dia];
          return [id, nuevasMarcas];
        }),
      ),
    );
  }

  marcarTodosPresentes(): void {
    if (this.bloqueado() || this.estudiantes().length === 0 || this.dias().length === 0) return;
    if (!window.confirm('Se marcará presente a todo el curso en los días de esta tabla. ¿Continuar?')) {
      return;
    }
    const registros = { ...this.registros() };
    for (const estudiante of this.estudiantes()) {
      registros[estudiante.id] = { ...(registros[estudiante.id] ?? {}) };
      for (const dia of this.dias()) registros[estudiante.id][dia] = 'p';
    }
    this.registros.set(registros);
  }

  async guardar(): Promise<void> {
    const curso = this.cursoActual.curso();
    const mes = this.mesSeleccionado();
    if (!curso || !mes || this.bloqueado() || this.guardando()) return;
    this.guardando.set(true);
    this.error.set('');
    try {
      const trimestre = this.trimestreDelMes(mes);
      await this.datos.guardarAsistencia(
        {
          colegioId: curso.colegioId,
          cursoId: curso.id,
          trimestre,
          mes,
          dias: this.dias(),
          registros: this.registros(),
        },
      );
      this.diasGuardados.set([...this.dias()]);
      this.registrosGuardados.set(structuredClone(this.registros()));
      this.mensaje.set('La asistencia se guardó correctamente.');
    } catch {
      this.error.set('No se guardó la asistencia. Verifica el estado del trimestre y tus permisos.');
    } finally {
      this.guardando.set(false);
    }
  }
}
