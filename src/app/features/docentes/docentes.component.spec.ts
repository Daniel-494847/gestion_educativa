import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { of } from 'rxjs';
import { vi } from 'vitest';
import { AuthService } from '../../core/auth/auth.service';
import { DatosService } from '../../core/services/datos.service';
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
    rol: 'maestro',
    colegios: ['col-1'],
  },
];

describe('DocentesComponent', () => {
  let crearDocenteMock: ReturnType<typeof vi.fn>;
  let guardarPerfilDocenteMock: ReturnType<typeof vi.fn>;
  let eliminarDocenteMock: ReturnType<typeof vi.fn>;
  let enviarRecuperacionMock: ReturnType<typeof vi.fn>;

  beforeEach(async () => {
    crearDocenteMock = vi.fn().mockResolvedValue({ uid: 'doc-nuevo' });
    guardarPerfilDocenteMock = vi.fn().mockResolvedValue(undefined);
    eliminarDocenteMock = vi.fn().mockResolvedValue(undefined);
    enviarRecuperacionMock = vi.fn().mockResolvedValue(undefined);

    await TestBed.configureTestingModule({
      imports: [DocentesComponent],
      providers: [
        provideRouter([]),
        {
          provide: DatosService,
          useValue: {
            observarColegios: () => of(colegiosPrueba),
            observarUsuarios: () => of(docentesPrueba),
            observarCursos: () => of([]),
            crearDocente: crearDocenteMock,
            guardarPerfilDocente: guardarPerfilDocenteMock,
            eliminarDocente: eliminarDocenteMock,
          },
        },
        {
          provide: AuthService,
          useValue: {
            usuario$: of({ uid: 'admin-1', email: 'admin@colegio.edu.bo' }),
            obtenerRol: () => Promise.resolve('administrador'),
            enviarRecuperacion: enviarRecuperacionMock,
          },
        },
      ],
    }).compileComponents();
  });

  it('crea un docente nuevo sin requerir Cloud Functions', async () => {
    const fixture = TestBed.createComponent(DocentesComponent);
    fixture.detectChanges();
    await fixture.whenStable();

    const componente = fixture.componentInstance;
    componente.formulario.setValue({
      uid: '',
      nombre: 'Luis Gómez',
      correo: 'Luis@Colegio.edu.bo',
      clave: 'Password123',
    });
    componente.seleccionados.set(['col-1']);

    await componente.guardar();

    expect(crearDocenteMock).toHaveBeenCalledWith({
      nombre: 'Luis Gómez',
      correo: 'luis@colegio.edu.bo',
      clave: 'Password123',
      colegios: ['col-1'],
    });
    expect(componente.guardado()).toEqual({
      uid: 'doc-nuevo',
      nombre: 'Luis Gómez',
      correo: 'luis@colegio.edu.bo',
    });
  });

  it('permite vincular un docente existente por UID', async () => {
    const fixture = TestBed.createComponent(DocentesComponent);
    fixture.detectChanges();
    await fixture.whenStable();

    const componente = fixture.componentInstance;
    componente.cambiarModo('vincular');
    componente.formulario.setValue({
      uid: 'uid-existente',
      nombre: 'María López',
      correo: 'maria@colegio.edu.bo',
      clave: '',
    });
    componente.seleccionados.set(['col-1']);

    await componente.guardar();

    expect(guardarPerfilDocenteMock).toHaveBeenCalledWith('uid-existente', {
      nombre: 'María López',
      correo: 'maria@colegio.edu.bo',
      rol: 'maestro',
      colegios: ['col-1'],
    });
  });

  it('muestra un mensaje claro si el correo ya existe en Firebase Auth', async () => {
    crearDocenteMock.mockRejectedValueOnce({ code: 'auth/email-already-in-use' });

    const fixture = TestBed.createComponent(DocentesComponent);
    fixture.detectChanges();
    await fixture.whenStable();

    const componente = fixture.componentInstance;
    componente.formulario.setValue({
      uid: '',
      nombre: 'Ana Pérez',
      correo: 'ana@colegio.edu.bo',
      clave: 'Password123',
    });
    componente.seleccionados.set(['col-1']);

    await componente.guardar();

    expect(componente.error()).toContain('Vincular por UID');
  });

  it('envía enlace de recuperación al editar un docente', async () => {
    const fixture = TestBed.createComponent(DocentesComponent);
    fixture.detectChanges();
    await fixture.whenStable();

    const componente = fixture.componentInstance;
    vi.spyOn(window, 'scrollTo').mockImplementation(() => undefined);
    componente.editar(docentesPrueba[0]);
    await componente.enviarRecuperacion();

    expect(enviarRecuperacionMock).toHaveBeenCalledWith('ana@colegio.edu.bo');
    expect(componente.aviso()).toContain('ana@colegio.edu.bo');
  });

  it('elimina al docente mediante el backend y confirma el borrado completo', async () => {
    const fixture = TestBed.createComponent(DocentesComponent);
    fixture.detectChanges();
    await fixture.whenStable();

    vi.spyOn(window, 'confirm').mockReturnValue(true);
    const componente = fixture.componentInstance;

    await componente.eliminar(docentesPrueba[0]);

    expect(eliminarDocenteMock).toHaveBeenCalledWith('doc-1');
    expect(componente.aviso()).toContain('cuenta de acceso');
    expect(componente.error()).toBe('');
  });

  it('no confirma el borrado si la Cloud Function de eliminación no está desplegada', async () => {
    eliminarDocenteMock.mockRejectedValueOnce({ code: 'functions/not-found' });
    const fixture = TestBed.createComponent(DocentesComponent);
    fixture.detectChanges();
    await fixture.whenStable();

    vi.spyOn(window, 'confirm').mockReturnValue(true);
    const componente = fixture.componentInstance;

    await componente.eliminar(docentesPrueba[0]);

    expect(componente.aviso()).toBe('');
    expect(componente.error()).toContain('Despliega las Cloud Functions');
  });

  it('muestra instrucciones útiles si el backend devuelve internal', async () => {
    eliminarDocenteMock.mockRejectedValueOnce({
      code: 'functions/internal',
      message: 'INTERNAL [0]',
    });
    const fixture = TestBed.createComponent(DocentesComponent);
    fixture.detectChanges();
    await fixture.whenStable();

    vi.spyOn(window, 'confirm').mockReturnValue(true);
    const componente = fixture.componentInstance;

    await componente.eliminar(docentesPrueba[0]);

    expect(componente.aviso()).toBe('');
    expect(componente.error()).toContain('registros de Cloud Functions');
  });
});

