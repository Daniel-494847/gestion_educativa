import { CalculosService } from './calculos.service';
import { ConfigCurso, Estudiante, NotasEstudiante } from '../../models/academico.model';

const config: ConfigCurso = {
  dimensiones: {
    ser: { max: 10, criterios: 2 },
    saber: { max: 45, criterios: 6 },
    hacer: { max: 40, criterios: 6 },
    auto: { max: 5, criterios: 1 },
  },
  notaMinima: 51,
  areas: [],
  meses: [],
};

describe('CalculosService', () => {
  const calculos = new CalculosService();

  it('calcula el ejemplo del README y redondea el promedio de cada dimensión', () => {
    const notas: NotasEstudiante = {
      ser: [8, 9],
      saber: [40, 38, 42, 41, 39, 40],
      hacer: [35, 36, 34, 38, 37, 36],
      auto: 5,
    };

    expect(calculos.evaluar(notas, config)).toEqual({
      ser: 9,
      saber: 40,
      hacer: 36,
      auto: 5,
      total: 90,
      situacion: 'APROBADO',
    });
  });

  it('ignora criterios vacíos y deja vacía la situación cuando el total es cero', () => {
    const parcial: NotasEstudiante = {
      ser: [null, 8],
      saber: [null],
      hacer: [],
      auto: null,
    };
    const cero: NotasEstudiante = {
      ser: [0],
      saber: [],
      hacer: [],
      auto: null,
    };

    expect(calculos.evaluar(parcial, config).total).toBe(8);
    expect(calculos.evaluar(cero, config).situacion).toBe('');
    expect(calculos.evaluar(undefined, config).total).toBeNull();
  });

  it('valida límites de nota y exige que las dimensiones sumen cien', () => {
    const fueraDeRango: NotasEstudiante = {
      ser: [11],
      saber: [46],
      hacer: [40],
      auto: 6,
    };
    expect(calculos.validarNotas(fueraDeRango, config)).toHaveLength(3);
    expect(calculos.validarPesos(config.dimensiones)).toEqual({ validos: true, diferencia: 0 });
    expect(
      calculos.validarPesos({
        ...config.dimensiones,
        ser: { ...config.dimensiones.ser, max: 9 },
      }),
    ).toEqual({ validos: false, diferencia: 1 });
  });

  it('cuenta los atrasos como días asistidos y deja porcentaje vacío sin días', () => {
    const resumen = calculos.resumenAsistencia({ '1': 'p', '2': 'A', '3': 'F', '4': 'L' }, 4);
    expect(resumen).toEqual({
      atrasos: 1,
      licencias: 1,
      faltas: 1,
      diasTrabajados: 2,
      porcentaje: 50,
    });
    expect(calculos.resumenAsistencia({}, 0).porcentaje).toBeNull();
  });

  it('excluye estudiantes retirados del ranking', () => {
    const estudiantes: Estudiante[] = [
      { id: 'a', nro: 1, apellidos: 'Arias', nombres: 'Ana', rude: '', ci: '', fechaNac: '', genero: 'F', procedencia: '', apoderado: { nombre: '', celular: '' }, domicilio: '', estado: 'EFECTIVO' },
      { id: 'b', nro: 2, apellidos: 'Burgos', nombres: 'Beto', rude: '', ci: '', fechaNac: '', genero: 'M', procedencia: '', apoderado: { nombre: '', celular: '' }, domicilio: '', estado: 'RETIRADO TRASLADO' },
    ];

    expect(calculos.topEstudiantes(estudiantes, new Map([['a', [90]], ['b', [100]]]), config)).toEqual([
      { estudiante: estudiantes[0], promedio: 90 },
    ]);
  });
});
