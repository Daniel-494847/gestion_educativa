import { Component, DestroyRef, effect, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { CursoActualService } from '../../core/services/curso-actual.service';
import { DatosService } from '../../core/services/datos.service';
import { NotificacionService } from '../../core/services/notificacion.service';
import { EstadoEstudiante, Estudiante } from '../../models/academico.model';

interface FilaImportacion {
  linea: number;
  resumen: string;
  errores: string[];
  estudiante: Omit<Estudiante, 'id' | 'nro'> | null;
}

@Component({
  selector: 'app-estudiantes',
  standalone: true,
  imports: [ReactiveFormsModule],
  templateUrl: './estudiantes.component.html',
})
export class EstudiantesComponent {
  private readonly datos = inject(DatosService);
  private readonly destroyRef = inject(DestroyRef);
  private readonly formBuilder = inject(FormBuilder);
  private readonly notificacion = inject(NotificacionService);
  readonly cursoActual = inject(CursoActualService);
  readonly estudiantes = signal<Estudiante[]>([]);
  readonly buscando = signal('');
  readonly mostrarFormulario = signal(false);
  readonly mostrarImportacion = signal(false);
  readonly textoImportacion = signal('');
  readonly guardando = signal(false);
  readonly error = signal('');
  readonly aviso = signal('');
  readonly editando = signal<string | null>(null);
  readonly estados: EstadoEstudiante[] = [
    'EFECTIVO',
    'NO INCORPORADO',
    'RETIRADO ABANDONO',
    'RETIRADO TRASLADO',
  ];
  readonly formulario = this.formBuilder.nonNullable.group({
    apellidos: ['', [Validators.required, Validators.maxLength(80)]],
    nombres: ['', [Validators.required, Validators.maxLength(80)]],
    rude: ['', [Validators.maxLength(24)]],
    ci: ['', [Validators.maxLength(24)]],
    fechaNac: [''],
    genero: ['F' as 'M' | 'F', Validators.required],
    procedencia: [''],
    apoderadoNombre: [''],
    apoderadoCelular: [''],
    domicilio: [''],
    estado: ['EFECTIVO' as EstadoEstudiante, Validators.required],
  });

  constructor() {
    effect((onCleanup) => {
      const curso = this.cursoActual.curso();
      this.estudiantes.set([]);
      this.cancelarEdicion();
      if (!curso) return;
      const suscripcion = this.datos
        .observarEstudiantes(curso.colegioId, curso.id)
        .pipe(takeUntilDestroyed(this.destroyRef))
        .subscribe({
          next: (estudiantes) => this.estudiantes.set(estudiantes),
          error: () => this.error.set('No se pudo cargar la lista de estudiantes.'),
        });
      onCleanup(() => suscripcion.unsubscribe());
    });
  }

  estudiantesFiltrados(): Estudiante[] {
    const termino = this.buscando().trim().toLocaleLowerCase('es');
    return this.estudiantes().filter((estudiante) => {
      const coincide =
        !termino ||
        `${estudiante.apellidos} ${estudiante.nombres} ${estudiante.rude}`
          .toLocaleLowerCase('es')
          .includes(termino);
      return coincide;
    });
  }

  actualizarBusqueda(evento: Event): void {
    if (evento.target instanceof HTMLInputElement) {
      this.buscando.set(evento.target.value);
    }
  }

  abrirNuevo(): void {
    this.editando.set(null);
    this.formulario.reset({
      apellidos: '',
      nombres: '',
      rude: '',
      ci: '',
      fechaNac: '',
      genero: 'F',
      procedencia: '',
      apoderadoNombre: '',
      apoderadoCelular: '',
      domicilio: '',
      estado: 'EFECTIVO',
    });
    this.aviso.set('');
    this.error.set('');
    this.mostrarFormulario.set(true);
  }

  actualizarTextoImportacion(evento: Event): void {
    if (evento.target instanceof HTMLTextAreaElement) {
      this.textoImportacion.set(evento.target.value);
    }
  }

  previsualizacionImportacion(): FilaImportacion[] {
    const lineas = this.textoImportacion()
      .split(/\r?\n/)
      .filter((linea) => linea.trim().length > 0);
    const resultado: FilaImportacion[] = [];
    const rudsExistentes = new Set(
      this.estudiantes().map((estudiante) => estudiante.rude.trim()).filter(Boolean),
    );
    const rudsVistos = new Set<string>();
    const inicio = lineas[0]?.toLocaleLowerCase('es').includes('apellido') ? 1 : 0;

    for (let indice = inicio; indice < lineas.length; indice += 1) {
      const columnas = lineas[indice].split('\t').map((columna) => columna.trim());
      const [apellidos = '', nombres = '', rude = '', ci = '', fechaNac = '', genero = ''] = columnas;
      const errores: string[] = [];
      if (columnas.length !== 6) errores.push('Se esperan 6 columnas separadas por tabuladores.');
      if (!apellidos) errores.push('Faltan los apellidos.');
      if (!nombres) errores.push('Faltan los nombres.');
      if (rude && rudsExistentes.has(rude)) errores.push('El RUDE ya está registrado en este curso.');
      if (rude && rudsVistos.has(rude)) errores.push('El RUDE está repetido en la importación.');
      if (rude) rudsVistos.add(rude);
      if (fechaNac && !this.fechaValida(fechaNac)) {
        errores.push('La fecha debe tener el formato AAAA-MM-DD.');
      }
      const generoNormalizado = genero.toLocaleUpperCase('es');
      const generoValido: 'M' | 'F' | null =
        generoNormalizado === 'M' || generoNormalizado === 'F' ? generoNormalizado : null;
      if (generoValido === null) {
        errores.push('El género debe ser M o F.');
      }
      resultado.push({
        linea: indice + 1,
        resumen: `${apellidos}, ${nombres}`,
        errores,
        estudiante:
          errores.length === 0 && generoValido !== null
            ? {
                apellidos,
                nombres,
                rude,
                ci,
                fechaNac,
                genero: generoValido,
                procedencia: '',
                apoderado: { nombre: '', celular: '' },
                domicilio: '',
                estado: 'EFECTIVO',
              }
            : null,
      });
    }
    return resultado;
  }

  importacionValida(): boolean {
    const filas = this.previsualizacionImportacion();
    return filas.length > 0 && filas.every((fila) => fila.errores.length === 0);
  }

  async importarLista(): Promise<void> {
    const curso = this.cursoActual.curso();
    const filas = this.previsualizacionImportacion();
    if (!curso || !filas.length || filas.some((fila) => fila.errores.length)) {
      this.error.set('Corrige los errores de la vista previa antes de importar.');
      return;
    }
    this.guardando.set(true);
    this.error.set('');
    const siguienteNumero = Math.max(0, ...this.estudiantes().map((item) => item.nro)) + 1;
    const validas = filas.filter(
      (fila): fila is FilaImportacion & { estudiante: NonNullable<FilaImportacion['estudiante']> } =>
        fila.estudiante !== null,
    );
    const nuevos = validas.map((fila, indice) => ({
      ...fila.estudiante,
      nro: siguienteNumero + indice,
    }));
    try {
      await this.datos.importarEstudiantes(curso.colegioId, curso.id, nuevos);
      this.mostrarImportacion.set(false);
      this.textoImportacion.set('');
      this.notificacion.exito(`Se importaron ${nuevos.length} estudiantes.`);
    } catch {
      this.notificacion.error('No se pudo importar la lista. No se guardó ningún estudiante.');
    } finally {
      this.guardando.set(false);
    }
  }

  editar(estudiante: Estudiante): void {
    this.editando.set(estudiante.id);
    this.formulario.reset({
      apellidos: estudiante.apellidos,
      nombres: estudiante.nombres,
      rude: estudiante.rude,
      ci: estudiante.ci,
      fechaNac: estudiante.fechaNac,
      genero: estudiante.genero,
      procedencia: estudiante.procedencia,
      apoderadoNombre: estudiante.apoderado?.nombre ?? '',
      apoderadoCelular: estudiante.apoderado?.celular ?? '',
      domicilio: estudiante.domicilio,
      estado: estudiante.estado,
    });
    this.aviso.set('');
    this.error.set('');
    this.mostrarFormulario.set(true);
  }

  async guardar(): Promise<void> {
    const curso = this.cursoActual.curso();
    if (!curso || this.formulario.invalid || this.guardando()) return;
    this.guardando.set(true);
    this.error.set('');
    const valor = this.formulario.getRawValue();
    const actualId = this.editando();
    try {
      if (actualId) {
        await this.datos.actualizarEstudiante(curso.colegioId, curso.id, actualId, {
          apellidos: valor.apellidos.trim(),
          nombres: valor.nombres.trim(),
          rude: valor.rude.trim(),
          ci: valor.ci.trim(),
          fechaNac: valor.fechaNac,
          genero: valor.genero,
          procedencia: valor.procedencia.trim(),
          apoderado: { nombre: valor.apoderadoNombre.trim(), celular: valor.apoderadoCelular.trim() },
          domicilio: valor.domicilio.trim(),
          estado: valor.estado,
        });
        this.notificacion.exito('Los datos del estudiante se actualizaron.');
      } else {
        const estudiante = {
          nro: Math.max(0, ...this.estudiantes().map((item) => item.nro)) + 1,
          apellidos: valor.apellidos.trim(),
          nombres: valor.nombres.trim(),
          rude: valor.rude.trim(),
          ci: valor.ci.trim(),
          fechaNac: valor.fechaNac,
          genero: valor.genero,
          procedencia: valor.procedencia.trim(),
          apoderado: { nombre: valor.apoderadoNombre.trim(), celular: valor.apoderadoCelular.trim() },
          domicilio: valor.domicilio.trim(),
          estado: valor.estado,
        };
        await this.datos.agregarEstudiante(curso.colegioId, curso.id, estudiante);
        this.notificacion.exito('El estudiante se agregó al curso.');
      }
      this.mostrarFormulario.set(false);
    } catch {
      this.notificacion.error('No se guardaron los cambios. Verifica tu conexión y los permisos del curso.');
    } finally {
      this.guardando.set(false);
    }
  }

  async retirar(estudiante: Estudiante): Promise<void> {
    const curso = this.cursoActual.curso();
    if (!curso || estudiante.estado !== 'EFECTIVO') return;
    const estado = window.prompt(
      'Escribe "abandono" o "traslado" para retirar sin borrar el historial:',
      'abandono',
    );
    if (!estado) return;
    const nuevoEstado: EstadoEstudiante =
      estado.toLocaleLowerCase('es') === 'traslado'
        ? 'RETIRADO TRASLADO'
        : estado.toLocaleLowerCase('es') === 'abandono'
          ? 'RETIRADO ABANDONO'
          : 'EFECTIVO';
    if (nuevoEstado === 'EFECTIVO') {
      this.notificacion.advertencia('Selecciona abandono o traslado para retirar al estudiante.');
      return;
    }
    if (!window.confirm(`¿Retirar a ${estudiante.nombres} ${estudiante.apellidos}? No se borrarán sus datos.`)) {
      return;
    }
    try {
      await this.datos.actualizarEstudiante(curso.colegioId, curso.id, estudiante.id, {
        estado: nuevoEstado,
      });
      this.notificacion.exito('El estudiante fue retirado. Su historial se conserva.');
    } catch {
      this.notificacion.error('No se pudo retirar al estudiante. Revisa los permisos del curso.');
    }
  }

  cancelarEdicion(): void {
    this.mostrarFormulario.set(false);
    this.editando.set(null);
  }

  private fechaValida(valor: string): boolean {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(valor)) return false;
    const fecha = new Date(`${valor}T00:00:00.000Z`);
    return !Number.isNaN(fecha.getTime()) && fecha.toISOString().slice(0, 10) === valor;
  }
}
