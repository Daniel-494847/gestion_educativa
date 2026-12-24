import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { of } from 'rxjs';
import { vi } from 'vitest';
import { AuthService } from '../../core/auth/auth.service';
import { DatosService } from '../../core/services/datos.service';
import { RUTAS_POR_DEFECTO_DOCENTE } from '../../core/utils/rutas-menu.util';
import { Colegio, UsuarioDocente } from '../../models/academico.model';
import { DocentesComponent } from './docentes.component';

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

const docentesPrueba: UsuarioDocente[] = [
  {
    uid: 'doc-1',
    nombre: 'Ana Pérez',
    correo: 'ana@colegio.edu.bo',
    rol: 'docente',
    colegios: ['col-1'],
  },
];

describe('DocentesComponent', () => {
  let crearDocenteMock: ReturnType<typeof vi.fn>;
  let guardarPerfilDocenteMock: ReturnType<typeof vi.fn>;
  let asignarDocenteACursosMock: ReturnType<typeof vi.fn>;
  let eliminarDocenteMock: ReturnType<typeof vi.fn>;

  beforeEach(async () => {
    crearDocenteMock = vi.fn().mockResolvedValue({ uid: 'doc-nuevo' });
    guardarPerfilDocenteMock = vi.fn().mockResolvedValue(undefined);
    asignarDocenteACursosMock = vi.fn().mockResolvedValue(undefined);
    eliminarDocenteMock = vi.fn().mockResolvedValue(undefined);

    await TestBed.configureTestingModule({
      imports: [DocentesComponent],
      providers: [
        provideRouter([]),
        {
          provide: DatosService,
          useValue: {
            observarMaterias: () => of([]),
            observarDocumento: () => of({ rol: 'administrador' }),
            observarColegios: () => of(colegiosPrueba),
            observarUsuarios: () => of(docentesPrueba),
            observarCursos: () => of([]),
            crearDocente: crearDocenteMock,
            guardarPerfilDocente: guardarPerfilDocenteMock,
            asignarDocenteACursos: asignarDocenteACursosMock,
            eliminarDocente: eliminarDocenteMock,
          },
        },
        {
          provide: AuthService,
          useValue: {
            usuario$: of({ uid: 'admin-1', email: 'admin@colegio.edu.bo' }),
            obtenerRol: () => Promise.resolve('administrador'),
          },
        },
      ],
    }).compileComponents();
  });

  it('crea un docente con rol, colegio, asignación de curso/materia y rutas sin Cloud Functions', async () => {
    const fixture = TestBed.createComponent(DocentesComponent);
    fixture.detectChanges();
    await fixture.whenStable();

    const componente = fixture.componentInstance;
    componente.formulario.setValue({
      nombre: 'Luis Gómez',
      correo: 'Luis@Colegio.edu.bo',
      clave: 'Password123',
      uidManual: '',
      rol: 'docente',
    });
    componente.asignacionesSeleccionadas.set([
      {
        colegioId: 'col-1',
        cursoId: 'cur-1',
        etiquetaCurso: 'Primero A · 2026',
        materiaId: 'mat-1',
        materiaNombre: 'Matemática',
      },
    ]);

    await componente.guardar();

    expect(crearDocenteMock).toHaveBeenCalledWith({
      nombre: 'Luis Gómez',
      correo: 'luis@colegio.edu.bo',
      clave: 'Password123',
      rol: 'docente',
      colegios: ['col-1'],
      cursos: ['cur-1'],
      rutas: [...RUTAS_POR_DEFECTO_DOCENTE],
      asignaciones: [
        {
          colegioId: 'col-1',
          cursoId: 'cur-1',
          etiquetaCurso: 'Primero A · 2026',
          materiaId: 'mat-1',
          materiaNombre: 'Matemática',
        },
      ],
    });
    expect(asignarDocenteACursosMock).toHaveBeenCalled();
    expect(componente.cuentaCreada()).toEqual({
      uid: 'doc-nuevo',
      nombre: 'Luis Gómez',
      correo: 'luis@colegio.edu.bo',
    });
  });

  it('permite vincular un usuario existente por UID con rol director', async () => {
    const fixture = TestBed.createComponent(DocentesComponent);
    fixture.detectChanges();
    await fixture.whenStable();

    const componente = fixture.componentInstance;
    componente.formulario.setValue({
      nombre: 'María López',
      correo: 'maria@colegio.edu.bo',
      clave: '',
      uidManual: 'uid-existente',
      rol: 'director',
    });
    componente.seleccionados.set(['col-1']);

    await componente.guardar();

    expect(guardarPerfilDocenteMock).toHaveBeenCalledWith('uid-existente', {
      nombre: 'María López',
      correo: 'maria@colegio.edu.bo',
      rol: 'director',
      colegios: ['col-1'],
    });
  });

  it('exige curso y materia al crear un docente', async () => {
    const fixture = TestBed.createComponent(DocentesComponent);
    fixture.detectChanges();
    await fixture.whenStable();

    const componente = fixture.componentInstance;
    componente.formulario.setValue({
      nombre: 'Luis Gómez',
      correo: 'luis@colegio.edu.bo',
      clave: 'Password123',
      uidManual: '',
      rol: 'docente',
    });
    componente.seleccionados.set(['col-1']);

    await componente.guardar();

    expect(crearDocenteMock).not.toHaveBeenCalled();
    expect(componente.error()).toContain('Selecciona al menos un curso y materia');
  });

  it('carga asignaciones y rutas al editar un docente', async () => {
    const fixture = TestBed.createComponent(DocentesComponent);
    fixture.detectChanges();
    await fixture.whenStable();

    const componente = fixture.componentInstance;
    const asignacion = {
      colegioId: 'col-1',
      cursoId: 'cur-1',
      etiquetaCurso: 'Primero A · 2026',
      materiaId: 'mat-1',
      materiaNombre: 'Matemática',
    };
    componente.editar({ ...docentesPrueba[0], asignaciones: [asignacion], rutas: ['estudiantes'] });

    expect(componente.formulario.controls.uidManual.value).toBe('doc-1');
    expect(componente.asignacionesSeleccionadas()).toEqual([asignacion]);
    expect(componente.rutasSeleccionadas()).toEqual(['estudiantes']);
  });

  it('elimina el perfil del docente sin requerir Cloud Functions', async () => {
    const fixture = TestBed.createComponent(DocentesComponent);
    fixture.detectChanges();
    await fixture.whenStable();

    vi.spyOn(window, 'confirm').mockReturnValue(true);
    const componente = fixture.componentInstance;

    await componente.eliminar(docentesPrueba[0]);

    expect(eliminarDocenteMock).toHaveBeenCalledWith('doc-1');
    expect(componente.aviso()).toContain('Se eliminó el perfil');
    expect(componente.error()).toBe('');
  });

  it('muestra el motivo si el docente tiene cursos activos', async () => {
    eliminarDocenteMock.mockRejectedValueOnce(
      new Error('El docente tiene cursos activos asignados. Reasigna esos cursos antes de eliminarlo.'),
    );
    const fixture = TestBed.createComponent(DocentesComponent);
    fixture.detectChanges();
    await fixture.whenStable();

    vi.spyOn(window, 'confirm').mockReturnValue(true);
    const componente = fixture.componentInstance;

    await componente.eliminar(docentesPrueba[0]);

    expect(componente.aviso()).toBe('');
    expect(componente.error()).toContain('cursos activos');
  });

  it('no confirma el borrado si Firestore deniega la eliminación', async () => {
    eliminarDocenteMock.mockRejectedValueOnce({ code: 'permission-denied' });
    const fixture = TestBed.createComponent(DocentesComponent);
    fixture.detectChanges();
    await fixture.whenStable();

    vi.spyOn(window, 'confirm').mockReturnValue(true);
    const componente = fixture.componentInstance;

    await componente.eliminar(docentesPrueba[0]);

    expect(componente.aviso()).toBe('');
    expect(componente.error()).not.toBe('');
  });
});
