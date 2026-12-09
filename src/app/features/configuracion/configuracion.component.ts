import { Component, DestroyRef, effect, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import { serverTimestamp } from 'firebase/firestore';
import { AuthService } from '../../core/auth/auth.service';
import { CursoActualService } from '../../core/services/curso-actual.service';
import { DatosService } from '../../core/services/datos.service';
import {
  Colegio,
  ConfigCurso,
  Curso,
  DimensionConfig,
  NivelEducativo,
  Trimestre,
  UsuarioDocente,
} from '../../models/academico.model';

type DimensionNombre = keyof ConfigCurso['dimensiones'];

@Component({
  selector: 'app-configuracion',
  standalone: true,
  imports: [ReactiveFormsModule, RouterLink],
  templateUrl: './configuracion.component.html',
})
export class ConfiguracionComponent {
  private readonly datos = inject(DatosService);
  private readonly auth = inject(AuthService);
  private readonly destroyRef = inject(DestroyRef);
  private readonly formBuilder = inject(FormBuilder);
  readonly cursoActual = inject(CursoActualService);
  readonly colegios = signal<Colegio[]>([]);
  readonly docentes = signal<UsuarioDocente[]>([]);
  readonly dimensiones = signal<ConfigCurso['dimensiones']>({
    ser: { max: 10, criterios: 2 },
    saber: { max: 45, criterios: 6 },
    hacer: { max: 40, criterios: 6 },
    auto: { max: 5, criterios: 1 },
  });
  readonly notaMinima = signal(51);
  readonly areas = signal<string[]>([]);
  readonly meses = signal<string[]>([]);
  readonly escudo = signal('');
  readonly aviso = signal('');
  readonly error = signal('');
  readonly guardando = signal(false);
  readonly esAdministrador = signal(false);
  readonly trimestres: Trimestre[] = ['t1', 't2', 't3'];
  readonly nombresDimensiones: { id: DimensionNombre; nombre: string }[] = [
    { id: 'ser', nombre: 'SER' },
    { id: 'saber', nombre: 'SABER' },
    { id: 'hacer', nombre: 'HACER' },
    { id: 'auto', nombre: 'AUTOEVALUACIÓN' },
  ];
  readonly formularioColegio = this.formBuilder.nonNullable.group({
    nombre: ['', [Validators.required, Validators.maxLength(120)]],
    sie: ['', [Validators.required, Validators.maxLength(30)]],
    departamento: ['Tarija', Validators.required],
    distrito: ['Bermejo', Validators.required],
    turno: ['Mañana', Validators.required],
    dependencia: ['Fiscal'],
    nivel: ['Primaria' as NivelEducativo, Validators.required],
    director: [''],
  });
  readonly formularioCurso = this.formBuilder.nonNullable.group({
    colegioId: ['', Validators.required],
    grado: ['Primero', Validators.required],
    paralelo: ['A', [Validators.required, Validators.maxLength(4)]],
    nivel: ['Primaria', Validators.required],
    gestion: [2026, [Validators.required, Validators.min(2000), Validators.max(2100)]],
    maestroUid: ['', Validators.required],
  });
  readonly grados = ['Primero', 'Segundo', 'Tercero', 'Cuarto', 'Quinto', 'Sexto'];
  readonly areasIniciales = [
    'Comunicación y Lenguajes',
    'Ciencias Sociales',
    'Educación Física y Deportes',
    'Educación Musical',
    'Artes Plásticas y Visuales',
    'Matemática',
    'Técnica Tecnológica',
    'Ciencias Naturales',
    'Valores, Espiritualidad y Religiones',
  ];

  constructor() {
    void this.cargarRol();
    this.formularioCurso.controls.colegioId.valueChanges
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe((colegioId) => {
        const colegio = this.colegios().find((actual) => actual.id === colegioId);
        if (colegio?.nivel) {
          this.formularioCurso.controls.nivel.setValue(colegio.nivel);
        }
        const asignado = this.formularioCurso.controls.maestroUid.value;
        const sigueDisponible = this.docentes().some(
          (docente) => docente.uid === asignado && docente.colegios?.includes(colegioId),
        );
        if (asignado && !sigueDisponible) {
          this.formularioCurso.controls.maestroUid.setValue('');
        }
      });
    effect(() => {
      const curso = this.cursoActual.curso();
      if (!curso) return;
      this.dimensiones.set(structuredClone(curso.config.dimensiones));
      this.notaMinima.set(curso.config.notaMinima);
      this.areas.set([...curso.config.areas]);
      this.meses.set([...curso.config.meses]);
    });
  }

  private async cargarRol(): Promise<void> {
    const usuario = await firstValueFrom(this.auth.usuario$);
    if (!usuario) return;
    const rol = await this.auth.obtenerRol(usuario);
    const administrador = rol === 'administrador';
    this.esAdministrador.set(administrador);
    if (!administrador) return;
    this.datos
      .observarColegios()
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (colegios) => {
          this.colegios.set(colegios);
          if (!this.formularioCurso.controls.colegioId.value && colegios[0]) {
            this.formularioCurso.controls.colegioId.setValue(colegios[0].id);
          }
        },
        error: () => this.error.set('No se pudieron cargar los colegios.'),
      });
    this.datos
      .observarUsuarios()
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (usuarios) =>
          this.docentes.set(usuarios.filter((usuario) => usuario.rol === 'maestro')),
        error: () => this.error.set('No se pudo cargar la lista de docentes.'),
      });
  }

  totalPuntajes(): number {
    return Object.values(this.dimensiones()).reduce((suma, dimension) => suma + dimension.max, 0);
  }

  actualizarDimension(nombre: DimensionNombre, clave: keyof DimensionConfig, evento: Event): void {
    if (!(evento.target instanceof HTMLInputElement)) return;
    const valor = Number(evento.target.value);
    if (!Number.isInteger(valor) || valor < 1 || valor > 100) return;
    this.dimensiones.update((actuales) => ({
      ...actuales,
      [nombre]: { ...actuales[nombre], [clave]: valor },
    }));
  }

  actualizarNotaMinima(evento: Event): void {
    if (!(evento.target instanceof HTMLInputElement)) return;
    const valor = Number(evento.target.value);
    if (Number.isInteger(valor) && valor >= 1 && valor <= 100) this.notaMinima.set(valor);
  }

  agregarArea(): void {
    const area = window.prompt('Nombre del área curricular:');
    if (area?.trim() && !this.areas().includes(area.trim())) {
      this.areas.update((areas) => [...areas, area.trim()]);
    }
  }

  quitarArea(area: string): void {
    if (!window.confirm(`¿Quitar "${area}" de este curso? Las notas históricas no se borrarán.`)) return;
    this.areas.update((areas) => areas.filter((actual) => actual !== area));
  }

  agregarMes(): void {
    const mes = window.prompt('Abreviatura del mes (por ejemplo, ago):');
    if (mes?.trim() && !this.meses().includes(mes.trim().toLocaleLowerCase('es'))) {
      this.meses.update((meses) => [...meses, mes.trim().toLocaleLowerCase('es')]);
    }
  }

  quitarMes(mes: string): void {
    if (!window.confirm(`¿Quitar el mes ${mes} de la lista? La asistencia ya guardada se conservará.`)) return;
    this.meses.update((meses) => meses.filter((actual) => actual !== mes));
  }

  async guardarConfiguracion(): Promise<void> {
    const curso = this.cursoActual.curso();
    if (!curso || this.guardando()) return;
    if (this.totalPuntajes() !== 100) {
      this.error.set(`Los puntajes deben sumar 100. Actualmente suman ${this.totalPuntajes()}.`);
      return;
    }
    if (!this.areas().length || !this.meses().length) {
      this.error.set('Debe existir al menos un área curricular y un mes de asistencia.');
      return;
    }
    this.guardando.set(true);
    this.error.set('');
    const config: ConfigCurso = {
      ...curso.config,
      dimensiones: this.dimensiones(),
      notaMinima: this.notaMinima(),
      areas: this.areas(),
      meses: this.meses(),
    };
    try {
      const usuario = await firstValueFrom(this.auth.usuario$);
      if (!usuario) throw new Error('La sesión no está activa.');
      await this.datos.guardarConAuditoria(
        ['colegios', curso.colegioId, 'cursos', curso.id],
        { config },
        ['colegios', curso.colegioId, 'cursos', curso.id, 'auditoria'],
        {
          accion: 'configuracion_actualizada',
          usuarioUid: usuario.uid,
          fecha: serverTimestamp(),
          anterior: curso.config,
          nuevo: config,
        },
      );
      this.cursoActual.seleccionar({ ...curso, config });
      this.aviso.set('La configuración del curso se guardó correctamente.');
    } catch {
      this.error.set('No se guardó la configuración. Verifica los permisos de administrador.');
    } finally {
      this.guardando.set(false);
    }
  }

  async cambiarBloqueo(trimestre: Trimestre): Promise<void> {
    const curso = this.cursoActual.curso();
    if (!curso || this.guardando()) return;
    const estadoAnterior = curso.trimestres[trimestre];
    const bloquear = estadoAnterior.estado === 'abierto';
    const motivo = bloquear
      ? 'Cierre de notas'
      : window.prompt('Motivo para desbloquear este trimestre:')?.trim() ?? '';
    if (!motivo) {
      if (!bloquear) this.error.set('Escribe un motivo para desbloquear el trimestre.');
      return;
    }
    if (!window.confirm(`¿${bloquear ? 'Bloquear' : 'Desbloquear'} el ${trimestre.toUpperCase()}?`)) return;
    const trimestres = {
      ...curso.trimestres,
      [trimestre]: {
        estado: bloquear ? 'bloqueado' : 'abierto',
        cierre: bloquear ? new Date().toISOString() : null,
      },
    } as Curso['trimestres'];
    const usuario = await firstValueFrom(this.auth.usuario$);
    if (!usuario) {
      this.error.set('La sesión ya no está activa.');
      return;
    }
    this.guardando.set(true);
    try {
      await this.datos.guardarConAuditoria(
        ['colegios', curso.colegioId, 'cursos', curso.id],
        { trimestres },
        ['colegios', curso.colegioId, 'cursos', curso.id, 'auditoria'],
        {
          accion: bloquear ? 'trimestre_bloqueado' : 'trimestre_desbloqueado',
          trimestre,
          usuarioUid: usuario.uid,
          fecha: serverTimestamp(),
          motivo,
          anterior: estadoAnterior,
          nuevo: trimestres[trimestre],
        },
      );
      this.cursoActual.seleccionar({ ...curso, trimestres });
      this.error.set('');
      this.aviso.set(`El ${trimestre.toUpperCase()} quedó ${trimestres[trimestre].estado}.`);
    } catch {
      this.error.set('No se pudo cambiar el bloqueo. Verifica los permisos de administrador.');
    } finally {
      this.guardando.set(false);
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
      this.aviso.set('Vista previa lista. Guarda el escudo para aplicarlo al colegio.');
    } catch {
      this.error.set('No se pudo procesar la imagen seleccionada.');
    }
  }

  async crearColegio(): Promise<void> {
    if (this.formularioColegio.invalid || this.guardando()) return;
    this.guardando.set(true);
    this.error.set('');
    const datos = this.formularioColegio.getRawValue();
    try {
      const colegioId = await this.datos.crearColegio({
        ...datos,
        ...(this.escudo() ? { escudoBase64: this.escudo() } : {}),
      });
      this.formularioCurso.controls.colegioId.setValue(colegioId);
      this.formularioCurso.controls.nivel.setValue(datos.nivel);
      this.formularioColegio.reset({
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

  docentesDisponibles(): UsuarioDocente[] {
    const colegioId = this.formularioCurso.controls.colegioId.value;
    if (!colegioId) return [];
    return this.docentes().filter((docente) => docente.colegios?.includes(colegioId));
  }

  async crearCurso(): Promise<void> {
    if (this.formularioCurso.invalid || this.guardando()) return;
    const datos = this.formularioCurso.getRawValue();
    const docente = this.docentesDisponibles().find((actual) => actual.uid === datos.maestroUid);
    if (!docente) {
      this.error.set('Selecciona un docente con acceso al colegio del curso.');
      return;
    }
    this.guardando.set(true);
    this.error.set('');
    const curso = {
      grado: datos.grado,
      paralelo: datos.paralelo.trim().toUpperCase(),
      nivel: datos.nivel,
      gestion: datos.gestion,
      maestroUid: datos.maestroUid.trim(),
      archivado: false,
      config: {
        dimensiones: this.dimensionesPorDefecto(),
        notaMinima: 51,
        areas: [...this.areasIniciales],
        meses: ['feb', 'mar', 'abr', 'may', 'jun', 'jul'],
      },
      trimestres: {
        t1: { estado: 'abierto', cierre: null },
        t2: { estado: 'abierto', cierre: null },
        t3: { estado: 'abierto', cierre: null },
      },
    } satisfies Omit<Curso, 'id' | 'colegioId'>;
    try {
      await this.datos.crearCurso(datos.colegioId, curso);
      this.aviso.set('El curso se creó con las dimensiones y áreas iniciales.');
    } catch {
      this.error.set('No se pudo crear el curso. Verifica que el colegio exista y tengas permisos.');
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

  private dimensionesPorDefecto(): ConfigCurso['dimensiones'] {
    return {
      ser: { max: 10, criterios: 2 },
      saber: { max: 45, criterios: 6 },
      hacer: { max: 40, criterios: 6 },
      auto: { max: 5, criterios: 1 },
    };
  }
}
