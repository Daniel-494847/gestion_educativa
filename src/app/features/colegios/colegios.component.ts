import { Component, DestroyRef, computed, inject, input, signal } from '@angular/core';
import { takeUntilDestroyed, toSignal } from '@angular/core/rxjs-interop';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { ColegioActivoService } from '../../core/services/colegio-activo.service';
import { DatosService } from '../../core/services/datos.service';
import {
  GRADOS_POR_DEFECTO,
  MateriaPorDefecto,
  PARALELOS_POR_DEFECTO,
  areasPorDefecto,
  camposPorDefecto,
  cursosPorDefecto,
  materiasPorDefecto,
} from '../../core/utils/curso.util';
import { Colegio, Curso, NivelEducativo, UsuarioDocente } from '../../models/academico.model';

interface PlantillaCurso {
  clave: string;
  etiqueta: string;
  grado: string;
  paralelo: string;
  existe: boolean;
}

@Component({
  selector: 'app-colegios',
  standalone: true,
  imports: [ReactiveFormsModule, RouterLink],
  templateUrl: './colegios.component.html',
})
export class ColegiosComponent {
  private readonly datos = inject(DatosService);
  private readonly destroyRef = inject(DestroyRef);
  private readonly formBuilder = inject(FormBuilder);
  private readonly route = inject(ActivatedRoute);
  readonly colegioActivo = inject(ColegioActivoService);
  readonly modoSeleccion = input(false);

  readonly colegios = signal<Colegio[]>([]);
  readonly cursos = signal<Curso[]>([]);
  readonly docentes = signal<UsuarioDocente[]>([]);
  readonly escudo = signal('');
  readonly guardando = signal(false);
  readonly guardandoCursos = signal(false);
  readonly eliminandoId = signal<string | null>(null);
  readonly error = signal('');
  readonly aviso = signal('');
  readonly colegioSeleccionadoId = signal('');
  readonly gestion = signal(2026);
  readonly maestroUid = signal('');
  readonly seleccionados = signal<string[]>([]);

  readonly formulario = this.formBuilder.nonNullable.group({
    nombre: ['', [Validators.required, Validators.maxLength(120)]],
    sie: ['', [Validators.required, Validators.maxLength(30)]],
    departamento: ['Tarija', Validators.required],
    distrito: ['Bermejo', Validators.required],
    turno: ['Mañana', Validators.required],
    dependencia: ['Fiscal'],
    nivel: ['Primaria' as NivelEducativo, Validators.required],
    director: [''],
  });

  readonly clavesPorDefecto = GRADOS_POR_DEFECTO.flatMap((grado) =>
    PARALELOS_POR_DEFECTO.map((paralelo) => `${grado}_${paralelo}`),
  );

  readonly nivelFormulario = toSignal(this.formulario.controls.nivel.valueChanges, {
    initialValue: this.formulario.controls.nivel.value,
  });
  readonly camposDelNivel = camposPorDefecto();
  readonly areasSeleccionadas = signal<string[]>(areasPorDefecto('Primaria'));
  readonly areasDelNivel = computed(() => areasPorDefecto(this.nivelFormulario()));
  readonly materiasPorDefecto = computed(() => materiasPorDefecto(this.nivelFormulario()));

  materiasDelCampo(campo: string): MateriaPorDefecto[] {
    return this.materiasPorDefecto().filter((materia) => materia.campo === campo);
  }

  alternarArea(area: string, evento: Event): void {
    if (!(evento.target instanceof HTMLInputElement)) return;
    const seleccionadas = new Set(this.areasSeleccionadas());
    if (evento.target.checked) seleccionadas.add(area);
    else seleccionadas.delete(area);
    this.areasSeleccionadas.set([...seleccionadas]);
  }

  constructor() {
    this.formulario.controls.nivel.valueChanges
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe((nivel) => this.areasSeleccionadas.set(areasPorDefecto(nivel)));
    const colegioInicial = this.route.snapshot.queryParamMap.get('colegio');
    this.datos
      .observarColegios()
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (colegios) => {
          this.colegios.set(colegios);
          const activo = this.colegioActivo.colegio();
          if (activo && !colegios.some((colegio) => colegio.id === activo.id)) {
            this.colegioActivo.limpiar();
          }
          const inicial = colegioInicial || (!this.modoSeleccion() ? activo?.id : '') || '';
          if (inicial && colegios.some((colegio) => colegio.id === inicial)) {
            this.seleccionarColegio(inicial, false);
          }
        },
        error: () => this.error.set('No se pudieron cargar los colegios.'),
      });
    this.datos
      .observarCursos('', 'administrador')
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (cursos) => this.cursos.set(cursos),
        error: () => this.error.set('No se pudieron cargar los cursos.'),
      });
    this.datos
      .observarUsuarios()
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (usuarios) =>
          this.docentes.set(
            usuarios.filter((usuario) => usuario.rol === 'docente'),
          ),
        error: () => this.error.set('No se pudo cargar la lista de docentes.'),
      });
  }

  colegioSeleccionado(): Colegio | undefined {
    const id = this.colegioSeleccionadoId();
    return id ? this.colegios().find((colegio) => colegio.id === id) : undefined;
  }

  cursosDe(colegioId: string): Curso[] {
    return this.cursos().filter((curso) => curso.colegioId === colegioId);
  }

  docentesDisponibles(): UsuarioDocente[] {
    const id = this.colegioSeleccionadoId();
    if (!id) return [];
    return this.docentes().filter((docente) => docente.colegios?.includes(id));
  }

  plantillaCursos(): PlantillaCurso[] {
    const id = this.colegioSeleccionadoId();
    const gestion = this.gestion();
    const existentes = new Set(
      this.cursos()
        .filter((curso) => curso.colegioId === id && !curso.archivado && curso.gestion === gestion)
        .map((curso) => `${curso.grado}_${curso.paralelo}`),
    );
    return GRADOS_POR_DEFECTO.flatMap((grado, indice) =>
      PARALELOS_POR_DEFECTO.map((paralelo) => {
        const clave = `${grado}_${paralelo}`;
        return {
          clave,
          etiqueta: `${indice + 1} ${paralelo}`,
          grado,
          paralelo,
          existe: existentes.has(clave),
        };
      }),
    );
  }

  elegirColegio(colegio: Colegio): void {
    this.colegioActivo.seleccionar(colegio);
  }

  seleccionarColegio(id: string, desplazar = true): void {
    this.colegioSeleccionadoId.set(id);
    this.maestroUid.set('');
    this.seleccionados.set([...this.clavesPorDefecto]);
    this.error.set('');
    if (desplazar) {
      document.getElementById('panel-cursos')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  }

  cambiarGestion(evento: Event): void {
    if (!(evento.target instanceof HTMLInputElement)) return;
    const valor = Number(evento.target.value);
    if (Number.isInteger(valor) && valor >= 2000 && valor <= 2100) {
      this.gestion.set(valor);
    }
  }

  cambiarDocente(evento: Event): void {
    if (evento.target instanceof HTMLSelectElement) {
      this.maestroUid.set(evento.target.value);
    }
  }

  alternarCurso(clave: string, evento: Event): void {
    if (!(evento.target instanceof HTMLInputElement)) return;
    const seleccionados = new Set(this.seleccionados());
    if (evento.target.checked) seleccionados.add(clave);
    else seleccionados.delete(clave);
    this.seleccionados.set([...seleccionados]);
  }

  async crearCursosSeleccionados(): Promise<void> {
    const colegio = this.colegioSeleccionado();
    if (!colegio || this.guardandoCursos()) return;
    const seleccionados = new Set(this.seleccionados());
    const existentes = new Set(
      this.plantillaCursos().filter((item) => item.existe).map((item) => item.clave),
    );
    const areasCurso = colegio.areas?.length ? colegio.areas : areasPorDefecto(colegio.nivel);
    const nuevos = cursosPorDefecto(
      this.gestion(),
      colegio.nivel,
      this.maestroUid(),
      areasCurso,
    ).filter(
      (curso) =>
        seleccionados.has(`${curso.grado}_${curso.paralelo}`) &&
        !existentes.has(`${curso.grado}_${curso.paralelo}`),
    );
    if (!nuevos.length) {
      this.error.set('No hay cursos nuevos seleccionados para crear.');
      return;
    }
    this.guardandoCursos.set(true);
    this.error.set('');
    this.aviso.set('');
    try {
      await this.datos.crearCursos(colegio.id, nuevos);
      this.aviso.set(`Se crearon ${nuevos.length} curso(s) para ${colegio.nombre}.`);
      this.seleccionados.set([...this.clavesPorDefecto]);
    } catch {
      this.error.set('No se pudieron crear los cursos. Verifica los permisos de administrador.');
    } finally {
      this.guardandoCursos.set(false);
    }
  }

  async eliminarColegio(colegio: Colegio): Promise<void> {
    if (this.eliminandoId()) return;
    const asociados = this.cursosDe(colegio.id);
    if (asociados.length) {
      this.error.set(
        `No se puede eliminar ${colegio.nombre}: tiene ${asociados.length} curso(s) registrado(s). Elimínalos antes de borrar el colegio.`,
      );
      return;
    }
    const confirmado = window.confirm(
      `¿Eliminar el colegio ${colegio.nombre} (SIE ${colegio.sie})?\n\nEsta acción no se puede deshacer.`,
    );
    if (!confirmado) return;

    this.eliminandoId.set(colegio.id);
    this.error.set('');
    this.aviso.set('');
    try {
      await this.datos.eliminarColegio(colegio.id);
      if (this.colegioSeleccionadoId() === colegio.id) {
        this.colegioSeleccionadoId.set('');
        this.seleccionados.set([]);
      }
      this.aviso.set(`Se eliminó el colegio ${colegio.nombre}.`);
    } catch (error) {
      const mensaje = (error as { message?: string })?.message ?? '';
      this.error.set(
        mensaje || 'No se pudo eliminar el colegio. Verifica los permisos de administrador.',
      );
    } finally {
      this.eliminandoId.set(null);
    }
  }

  async guardarEscudo(evento: Event): Promise<void> {
    if (!(evento.target instanceof HTMLInputElement)) return;
    const archivo = evento.target.files?.[0];
    if (!archivo) return;
    const tiposPermitidos = ['image/png', 'image/jpeg', 'image/webp'];
    if (!tiposPermitidos.includes(archivo.type)) {
      this.error.set('El escudo debe ser una imagen PNG, JPG o WEBP.');
      evento.target.value = '';
      return;
    }
    try {
      const base64 = await this.reducirImagen(archivo);
      if (base64.length > 150 * 1024) {
        this.error.set('La imagen reducida supera el límite de 150 KB.');
        return;
      }
      this.escudo.set(base64);
      this.error.set('');
      this.aviso.set('Vista previa lista. Guarda el colegio para aplicarlo.');
    } catch {
      this.error.set('No se pudo procesar la imagen seleccionada.');
    }
  }

  async crearColegio(): Promise<void> {
    if (this.formulario.invalid || this.guardando()) return;
    this.guardando.set(true);
    this.error.set('');
    this.aviso.set('');
    const datos = this.formulario.getRawValue();
    try {
      const areas = this.areasSeleccionadas().length
        ? this.areasSeleccionadas()
        : areasPorDefecto(datos.nivel);
      const campos = camposPorDefecto();
      const id = await this.datos.crearColegio({
        ...datos,
        areas,
        campos,
        ...(this.escudo() ? { escudoBase64: this.escudo() } : {}),
      });
      if (this.modoSeleccion()) {
        this.colegioActivo.seleccionar({ id, ...datos, areas, campos });
      }
      this.formulario.reset({
        nombre: '',
        sie: '',
        departamento: 'Tarija',
        distrito: 'Bermejo',
        turno: 'Mañana',
        dependencia: 'Fiscal',
        nivel: 'Primaria',
        director: '',
      });
      this.escudo.set('');
      this.aviso.set('El colegio se creó correctamente.');
    } catch {
      this.error.set('No se pudo crear el colegio. Verifica los permisos de administrador.');
    } finally {
      this.guardando.set(false);
    }
  }

  private reducirImagen(archivo: File): Promise<string> {
    return new Promise((resolve, reject) => {
      const imagen = new Image();
      const url = URL.createObjectURL(archivo);
      imagen.onload = () => {
        const escala = Math.min(1, 300 / Math.max(imagen.width, imagen.height));
        const lienzo = document.createElement('canvas');
        lienzo.width = Math.max(1, Math.round(imagen.width * escala));
        lienzo.height = Math.max(1, Math.round(imagen.height * escala));
        const contexto = lienzo.getContext('2d');
        if (!contexto) {
          URL.revokeObjectURL(url);
          reject(new Error('No se pudo procesar la imagen.'));
          return;
        }
        contexto.drawImage(imagen, 0, 0, lienzo.width, lienzo.height);
        const resultado = lienzo.toDataURL(archivo.type, 0.88);
        URL.revokeObjectURL(url);
        resolve(resultado);
      };
      imagen.onerror = () => {
        URL.revokeObjectURL(url);
        reject(new Error('La imagen no se pudo abrir.'));
      };
      imagen.src = url;
    });
  }
}
