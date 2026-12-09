import { TestBed } from '@angular/core/testing';
import { BehaviorSubject, of } from 'rxjs';
import { vi } from 'vitest';
import { CursoActualService } from '../../core/services/curso-actual.service';
import { DatosService } from '../../core/services/datos.service';
import { Curso, Estudiante } from '../../models/academico.model';
import { AsistenciaComponent } from './asistencia.component';

function crearCurso(id: string, meses: string[]): Curso {
  return {
    id,
    colegioId: 'col-1',
    grado: 'Primero',
    paralelo: 'A',
    nivel: 'Primaria',
    gestion: 2026,
    maestroUid: 'doc-1',
    archivado: false,
    config: {
      dimensiones: {
        ser: { max: 10, criterios: 2 },
        saber: { max: 45, criterios: 6 },
        hacer: { max: 40, criterios: 6 },
        auto: { max: 5, criterios: 1 },
      },
      notaMinima: 51,
      areas: ['Matemática'],
      meses,
    },
    trimestres: {
      t1: { estado: 'abierto', cierre: null },
      t2: { estado: 'abierto', cierre: null },
      t3: { estado: 'abierto', cierre: null },
    },
  };
}

const estudiantesPrueba: Estudiante[] = [
  {
    id: 'est-1',
    nro: 1,
    apellidos: 'Arias',
    nombres: 'Ana',
    rude: '100',
    ci: '200',
    fechaNac: '2015-01-01',
    genero: 'F',
    procedencia: '',
    apoderado: { nombre: '', celular: '' },
    domicilio: '',
    estado: 'EFECTIVO',
  },
];

describe('AsistenciaComponent', () => {
  let docSubject: BehaviorSubject<Record<string, unknown> | null>;
  let guardarAsistenciaMock: ReturnType<typeof vi.fn>;

  beforeEach(async () => {
    docSubject = new BehaviorSubject<Record<string, unknown> | null>({
      trimestre: 't1',
      dias: ['5', '10'],
      registros: { 'est-1': { '5': 'p', '10': 'F' } },
    });
    guardarAsistenciaMock = vi.fn().mockResolvedValue(undefined);

    await TestBed.configureTestingModule({
      imports: [AsistenciaComponent],
      providers: [
        {
          provide: DatosService,
          useValue: {
            observarEstudiantes: () => of(estudiantesPrueba),
            observarDocumento: () => docSubject.asObservable(),
            guardarAsistencia: guardarAsistenciaMock,
          },
        },
      ],
    }).compileComponents();
  });

  it('reajusta mesSeleccionado al cambiar a un curso con otros meses', async () => {
    const cursoActual = TestBed.inject(CursoActualService);
    cursoActual.seleccionar(crearCurso('c1', ['feb', 'mar']));

    const fixture = TestBed.createComponent(AsistenciaComponent);
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();

    const componente = fixture.componentInstance;
    expect(componente.mesSeleccionado()).toBe('feb');

    cursoActual.seleccionar(crearCurso('c2', ['ago', 'sep']));
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();

    expect(componente.mesSeleccionado()).toBe('ago');
  });

  it('elimina las marcas de un día quitado antes de guardar', async () => {
    const cursoActual = TestBed.inject(CursoActualService);
    cursoActual.seleccionar(crearCurso('c1', ['feb', 'mar']));

    const fixture = TestBed.createComponent(AsistenciaComponent);
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();

    const componente = fixture.componentInstance;
    vi.spyOn(window, 'confirm').mockReturnValue(true);
    componente.quitarDia('10');
    await componente.guardar();

    expect(guardarAsistenciaMock).toHaveBeenCalledTimes(1);
    const payload = guardarAsistenciaMock.mock.calls[0][0];
    expect(payload.dias).toEqual(['5']);
    expect(payload.registros['est-1']).toEqual({ '5': 'p' });
  });
});

