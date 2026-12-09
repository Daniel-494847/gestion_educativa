import { TestBed } from '@angular/core/testing';
import { BehaviorSubject, of } from 'rxjs';
import { vi } from 'vitest';
import { CursoActualService } from '../../core/services/curso-actual.service';
import { DatosService } from '../../core/services/datos.service';
import { Curso, Estudiante } from '../../models/academico.model';
import { EvaluacionComponent } from './evaluacion.component';

const cursoPrueba: Curso = {
  id: 'curso-1',
  colegioId: 'col-1',
  grado: 'Primero',
  paralelo: 'A',
  nivel: 'Primaria',
  gestion: 2026,
  maestroUid: 'doc-1',
  archivado: false,
  config: {
    dimensiones: {
      ser: { max: 10, criterios: 1 },
      saber: { max: 45, criterios: 1 },
      hacer: { max: 40, criterios: 1 },
      auto: { max: 5, criterios: 1 },
    },
    notaMinima: 51,
    areas: ['Matemática'],
    meses: ['feb', 'mar', 'abr'],
  },
  trimestres: {
    t1: { estado: 'abierto', cierre: null },
    t2: { estado: 'abierto', cierre: null },
    t3: { estado: 'abierto', cierre: null },
  },
};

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

describe('EvaluacionComponent', () => {
  let docSubject: BehaviorSubject<Record<string, unknown> | null>;
  let guardarEvaluacionMock: ReturnType<typeof vi.fn>;

  beforeEach(async () => {
    docSubject = new BehaviorSubject<Record<string, unknown> | null>(null);
    guardarEvaluacionMock = vi.fn().mockResolvedValue(undefined);

    await TestBed.configureTestingModule({
      imports: [EvaluacionComponent],
      providers: [
        {
          provide: DatosService,
          useValue: {
            observarEstudiantes: () => of(estudiantesPrueba),
            observarDocumento: () => docSubject.asObservable(),
            guardarEvaluacion: guardarEvaluacionMock,
          },
        },
      ],
    }).compileComponents();
  });

  it('envía criterios y notas al guardar la evaluación', async () => {
    const cursoActual = TestBed.inject(CursoActualService);
    cursoActual.seleccionar(cursoPrueba);

    const fixture = TestBed.createComponent(EvaluacionComponent);
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();

    const componente = fixture.componentInstance;
    vi.spyOn(window, 'prompt').mockReturnValue('Participación');
    componente.agregarCriterio('ser');
    await componente.guardar();

    expect(guardarEvaluacionMock).toHaveBeenCalledTimes(1);
    const payload = guardarEvaluacionMock.mock.calls[0][0];
    expect(payload.criterios.ser).toEqual([{ nombre: 'Ser 1' }, { nombre: 'Participación' }]);
    expect(payload.notas['est-1'].ser).toEqual([null, null]);
  });

  it('usa criterios por defecto cuando un documento existente llega sin criterios', async () => {
    docSubject.next({
      trimestre: 't1',
      notas: {
        'est-1': { ser: [9], saber: [40], hacer: [35], auto: 5 },
      },
    });

    const cursoActual = TestBed.inject(CursoActualService);
    cursoActual.seleccionar(cursoPrueba);

    const fixture = TestBed.createComponent(EvaluacionComponent);
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();

    const componente = fixture.componentInstance;
    expect(componente.registro().criterios.ser).toEqual([{ nombre: 'Ser 1' }]);
    expect(componente.notas('est-1')).toEqual({ ser: [9], saber: [40], hacer: [35], auto: 5 });
  });
});

