import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { of } from 'rxjs';
import { vi } from 'vitest';
import { DatosService } from '../../core/services/datos.service';
import {
  areasPorDefecto,
  camposPorDefecto,
  materiasPorDefecto,
} from '../../core/utils/curso.util';
import { Colegio } from '../../models/academico.model';
import { ColegiosComponent } from './colegios.component';

const colegiosPrueba: Colegio[] = [
  {
    id: 'col-1',
    nombre: 'U.E. Oscar Alfaro',
    sie: '1234',
    departamento: 'Tarija',
    distrito: 'Bermejo',
    turno: 'Mañana',
    dependencia: 'Fiscal',
    nivel: 'Primaria',
    director: 'Dir.',
  },
];

describe('ColegiosComponent', () => {
  let crearColegioMock: ReturnType<typeof vi.fn>;

  beforeEach(async () => {
    crearColegioMock = vi.fn().mockResolvedValue('col-2');

    await TestBed.configureTestingModule({
      imports: [ColegiosComponent],
      providers: [
        provideRouter([]),
        {
          provide: DatosService,
          useValue: {
            observarColegios: () => of(colegiosPrueba),
            observarCursos: () => of([]),
            observarUsuarios: () => of([]),
            crearColegio: crearColegioMock,
            crearCursos: vi.fn().mockResolvedValue(undefined),
            eliminarColegio: vi.fn().mockResolvedValue(undefined),
          },
        },
      ],
    }).compileComponents();
  });

  it('muestra los colegios registrados', async () => {
    const fixture = TestBed.createComponent(ColegiosComponent);
    fixture.detectChanges();
    await fixture.whenStable();

    expect(fixture.componentInstance.colegios()).toEqual(colegiosPrueba);
  });

  it('añade un colegio con sus áreas y campos por defecto', async () => {
    const fixture = TestBed.createComponent(ColegiosComponent);
    fixture.detectChanges();
    await fixture.whenStable();

    const componente = fixture.componentInstance;
    componente.formulario.setValue({
      nombre: 'U.E. Nueva',
      sie: '5678',
      departamento: 'Tarija',
      distrito: 'Bermejo',
      turno: 'Tarde',
      dependencia: 'Fiscal',
      nivel: 'Secundaria',
      director: 'Ana',
    });

    await componente.crearColegio();

    expect(crearColegioMock).toHaveBeenCalledWith({
      nombre: 'U.E. Nueva',
      sie: '5678',
      departamento: 'Tarija',
      distrito: 'Bermejo',
      turno: 'Tarde',
      dependencia: 'Fiscal',
      nivel: 'Secundaria',
      director: 'Ana',
      areas: areasPorDefecto('Secundaria'),
      campos: camposPorDefecto(),
    });
    expect(componente.aviso()).toContain('se creó correctamente');
    expect(componente.error()).toBe('');
    expect(componente.formulario.controls.nombre.value).toBe('');
  });

  it('ofrece las materias oficiales de Primaria y Secundaria agrupadas en 4 campos', async () => {
    const fixture = TestBed.createComponent(ColegiosComponent);
    fixture.detectChanges();
    await fixture.whenStable();

    const componente = fixture.componentInstance;
    expect(componente.camposDelNivel).toHaveLength(4);
    expect(materiasPorDefecto('Primaria')).toHaveLength(9);
    expect(materiasPorDefecto('Secundaria')).toHaveLength(14);
    expect(areasPorDefecto('Primaria')).toHaveLength(9);
    expect(areasPorDefecto('Secundaria')).toHaveLength(14);
    expect(
      componente.materiasDelCampo('Cosmos y Pensamiento').map((materia) => materia.nombre),
    ).toContain('Valores, Espiritualidades y Religiones');
  });

  it('muestra un error si no se puede crear el colegio', async () => {
    crearColegioMock.mockRejectedValueOnce(new Error('permission-denied'));
    const fixture = TestBed.createComponent(ColegiosComponent);
    fixture.detectChanges();
    await fixture.whenStable();

    const componente = fixture.componentInstance;
    componente.formulario.patchValue({ nombre: 'U.E. Nueva', sie: '5678' });

    await componente.crearColegio();

    expect(componente.aviso()).toBe('');
    expect(componente.error()).toContain('permisos de administrador');
  });
});
