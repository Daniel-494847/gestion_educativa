import { Injectable } from '@angular/core';
import { deleteApp, initializeApp } from 'firebase/app';
import {
  createUserWithEmailAndPassword,
  deleteUser,
  inMemoryPersistence,
  initializeAuth,
  signOut,
  updateProfile,
} from 'firebase/auth';
import {
  addDoc,
  collection,
  collectionGroup,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  onSnapshot,
  query,
  Query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  DocumentData,
  writeBatch,
} from 'firebase/firestore';
import { combineLatest, map, Observable, of } from 'rxjs';
import { slug } from '../utils/slug.util';
import { environment } from '../../../environments/environment';
import {
  Actividad,
  AsignacionDocente,
  Colegio,
  Curso,
  Materia,
  NivelEducativo,
  Estudiante,
  LlamadaAtencion,
  RegistroEvaluacion,
  RolUsuario,
  UsuarioDocente,
} from '../../models/academico.model';
import { RegistroOficialDatos } from '../../features/registro-oficial/registro-calculos.util';
import {
  areasPorDefecto,
  camposPorDefecto,
  materiasPorDefecto,
} from '../utils/curso.util';
import { FirebaseService } from './firebase.service';

@Injectable({ providedIn: 'root' })
export class DatosService {
  constructor(private readonly firebase: FirebaseService) {}

  observarCursos(
    uid: string,
    rol: RolUsuario,
    colegios: string[] = [],
  ): Observable<Curso[]> {
    const cursos = collectionGroup(this.firebase.db, 'cursos');
    const consultas: Query<DocumentData>[] = [];
    if (rol === 'administrador') {
      consultas.push(query(cursos));
    } else if (rol === 'director') {
      // La regla de collectionGroup exige filtrar por colegioId; `in` admite hasta 10 valores.
      const ids = [...new Set(colegios)].filter(Boolean);
      for (let i = 0; i < ids.length; i += 10) {
        consultas.push(query(cursos, where('colegioId', 'in', ids.slice(i, i + 10))));
      }
    } else {
      consultas.push(
        query(
          cursos,
          where('docenteUids', 'array-contains', uid),
          where('archivado', '==', false),
        ),
      );
    }
    if (!consultas.length) return of([] as Curso[]);

    const observadores = consultas.map(
      (consulta) =>
        new Observable<Curso[]>((observer) => {
          const cancelar = onSnapshot(
            consulta,
            (snapshot) =>
              observer.next(
                snapshot.docs.map((registro) => ({
                  id: registro.id,
                  colegioId: registro.ref.parent.parent?.id ?? '',
                  ...(registro.data() as Omit<Curso, 'id' | 'colegioId'>),
                })),
              ),
            (error) => observer.error(error),
          );
          return () => cancelar();
        }),
    );

    return combineLatest(observadores).pipe(
      map((grupos) => {
        const porClave = new Map<string, Curso>();
        for (const grupo of grupos) {
          for (const curso of grupo) {
            porClave.set(`${curso.colegioId}/${curso.id}`, curso);
          }
        }
        return [...porClave.values()];
      }),
    );
  }

  observarColegios(): Observable<Colegio[]> {
    return new Observable((observer) => {
      const cancelar = onSnapshot(
        collection(this.firebase.db, 'colegios'),
        (snapshot) =>
          observer.next(
            snapshot.docs.map(
              (registro) => ({ id: registro.id, ...registro.data() }) as Colegio,
            ),
          ),
        (error) => observer.error(error),
      );
      return () => cancelar();
    });
  }

  observarUsuarios(): Observable<UsuarioDocente[]> {
    return new Observable((observer) => {
      const cancelar = onSnapshot(
        collection(this.firebase.db, 'usuarios'),
        (snapshot) =>
          observer.next(
            snapshot.docs.map(
              (registro) =>
                ({
                  uid: registro.id,
                  ...registro.data(),
                }) as UsuarioDocente,
            ),
          ),
        (error) => observer.error(error),
      );
      return () => cancelar();
    });
  }

  observarLlamadasAtencion(
    colegioId: string,
    cursoId: string,
  ): Observable<LlamadaAtencion[]> {
    const llamadas = collection(
      this.firebase.db,
      'colegios',
      colegioId,
      'cursos',
      cursoId,
      'llamadasAtencion',
    );
    return new Observable((observer) => {
      const cancelar = onSnapshot(
        llamadas,
        (snapshot) =>
          observer.next(
            snapshot.docs
              .map(
                (registro) =>
                  ({ id: registro.id, ...registro.data() }) as LlamadaAtencion,
              )
              .sort((a, b) => b.fecha.localeCompare(a.fecha)),
          ),
        (error) => observer.error(error),
      );
      return () => cancelar();
    });
  }

  async agregarLlamadaAtencion(
    colegioId: string,
    cursoId: string,
    llamada: Omit<LlamadaAtencion, 'id' | 'creadoEn'>,
  ): Promise<void> {
    const llamadas = collection(
      this.firebase.db,
      'colegios',
      colegioId,
      'cursos',
      cursoId,
      'llamadasAtencion',
    );
    await addDoc(llamadas, { ...llamada, creadoEn: serverTimestamp() });
  }

  async crearColegio(colegio: Omit<Colegio, 'id'>): Promise<string> {
    // Guarda en Firestore los campos, áreas y materias oficiales según el nivel.
    const nivel = colegio['nivel'] as NivelEducativo;
    const areasGuardadas = colegio['areas'] as string[] | undefined;
    const camposGuardados = colegio['campos'] as string[] | undefined;
    const documento: Omit<Colegio, 'id'> = {
      ...colegio,
      areas: areasGuardadas?.length ? areasGuardadas : areasPorDefecto(nivel),
      campos: camposGuardados?.length ? camposGuardados : camposPorDefecto(),
    };
    const referencia = await addDoc(collection(this.firebase.db, 'colegios'), documento);
    await this.crearMateriasPorDefecto(nivel);
    return referencia.id;
  }

  /** Crea una sola vez las materias por defecto del nivel (sin duplicados). */
  async crearMateriasPorDefecto(nivel: Colegio['nivel']): Promise<number> {
    const referencia = collection(this.firebase.db, 'materias');
    const existentes = await getDocs(referencia);
    const yaCreadas = new Set(
      existentes.docs.map((item) => `${item.data()['nivel']}|${item.data()['nombre']}`),
    );
    const lote = writeBatch(this.firebase.db);
    let creadas = 0;
    for (const materia of materiasPorDefecto(nivel)) {
      const clave = `${materia.nivel}|${materia.nombre}`;
      if (yaCreadas.has(clave)) continue;
      lote.set(doc(referencia), {
        nombre: materia.nombre,
        codigo: materia.codigo,
        nivel: materia.nivel,
        area: materia.area,
        ...(materia.campo ? { campo: materia.campo } : {}),
        ...(materia.detalle ? { detalle: materia.detalle } : {}),
        activa: materia.activa,
      });
      creadas++;
    }
    if (creadas) await lote.commit();
    return creadas;
  }

  async crearCurso(
    colegioId: string,
    curso: Omit<Curso, 'id' | 'colegioId'>,
  ): Promise<string> {
    const cursos = collection(this.firebase.db, 'colegios', colegioId, 'cursos');
    const referencia = await addDoc(cursos, { ...curso, colegioId });
    return referencia.id;
  }

  async crearCursos(
    colegioId: string,
    cursos: Omit<Curso, 'id' | 'colegioId'>[],
  ): Promise<void> {
    const referencia = collection(this.firebase.db, 'colegios', colegioId, 'cursos');
    const lote = writeBatch(this.firebase.db);
    for (const curso of cursos) {
      lote.set(doc(referencia), { ...curso, colegioId });
    }
    await lote.commit();
  }

  async eliminarColegio(colegioId: string): Promise<void> {
    const cursos = await getDocs(
      collection(this.firebase.db, 'colegios', colegioId, 'cursos'),
    );
    if (!cursos.empty) {
      throw new Error(
        'El colegio tiene cursos registrados. Elimina o archiva sus cursos antes de borrarlo.',
      );
    }
    await deleteDoc(doc(this.firebase.db, 'colegios', colegioId));
  }

  observarEstudiantes(colegioId: string, cursoId: string): Observable<Estudiante[]> {
    const estudiantes = collection(
      this.firebase.db,
      'colegios',
      colegioId,
      'cursos',
      cursoId,
      'estudiantes',
    );
    return new Observable((observer) => {
      const cancelar = onSnapshot(
        estudiantes,
        (snapshot) =>
          observer.next(
            snapshot.docs
              .map((registro) => ({ id: registro.id, ...registro.data() }) as Estudiante)
              .sort((a, b) => a.nro - b.nro),
          ),
        (error) => observer.error(error),
      );
      return () => cancelar();
    });
  }

  agregarEstudiante(
    colegioId: string,
    cursoId: string,
    estudiante: Omit<Estudiante, 'id'>,
  ): Promise<void> {
    const estudiantes = collection(
      this.firebase.db,
      'colegios',
      colegioId,
      'cursos',
      cursoId,
      'estudiantes',
    );
    return addDoc(estudiantes, estudiante).then(() => undefined);
  }

  async importarEstudiantes(
    colegioId: string,
    cursoId: string,
    estudiantes: Omit<Estudiante, 'id'>[],
  ): Promise<void> {
    const referencia = collection(
      this.firebase.db,
      'colegios',
      colegioId,
      'cursos',
      cursoId,
      'estudiantes',
    );
    const lote = writeBatch(this.firebase.db);
    for (const estudiante of estudiantes) {
      lote.set(doc(referencia), estudiante);
    }
    await lote.commit();
  }

  actualizarEstudiante(
    colegioId: string,
    cursoId: string,
    estudianteId: string,
    cambios: Partial<Estudiante>,
  ): Promise<void> {
    return updateDoc(
      doc(
        this.firebase.db,
        'colegios',
        colegioId,
        'cursos',
        cursoId,
        'estudiantes',
        estudianteId,
      ),
      cambios,
    );
  }

  guardarDocumento(path: string[], datos: Record<string, unknown>): Promise<void> {
    return setDoc(doc(this.firebase.db, path.join('/')), datos, { merge: true });
  }

  async guardarConAuditoria(
    path: string[],
    datos: Record<string, unknown>,
    rutaAuditoria: string[],
    auditoria: Record<string, unknown>,
  ): Promise<void> {
    const lote = writeBatch(this.firebase.db);
    lote.set(doc(this.firebase.db, path.join('/')), datos, { merge: true });
    lote.set(doc(collection(this.firebase.db, rutaAuditoria.join('/'))), auditoria);
    await lote.commit();
  }

  async guardarEvaluacion(datos: {
    colegioId: string;
    cursoId: string;
    area: string;
    trimestre: string;
    criterios: RegistroEvaluacion['criterios'];
    notas: Record<string, unknown>;
  }): Promise<void> {
    const id = `${slug(datos.area)}_${datos.trimestre}`;
    await setDoc(
      doc(this.firebase.db, 'colegios', datos.colegioId, 'cursos', datos.cursoId, 'evaluaciones', id),
      {
        area: datos.area,
        trimestre: datos.trimestre,
        criterios: datos.criterios,
        notas: datos.notas,
        actualizadoEn: serverTimestamp(),
      },
    );
  }

  async crearDocente(datos: {
    nombre: string;
    correo: string;
    clave: string;
    rol: RolUsuario;
    colegios: string[];
    cursos?: string[];
    rutas?: string[];
    asignaciones?: AsignacionDocente[];
  }): Promise<{ uid: string }> {
    const nombre = datos.nombre.trim();
    const correo = datos.correo.trim().toLowerCase();
    const colegios = [...new Set(datos.colegios)];
    // Usa una instancia secundaria en memoria para crear la cuenta sin cerrar la sesión del administrador.
    const appSecundaria = initializeApp(
      environment.firebase,
      `docente-${Date.now()}-${Math.random().toString(36).slice(2)}`,
    );
    const authSecundaria = initializeAuth(appSecundaria, {
      persistence: inMemoryPersistence,
    });
    let usuarioCreado: Awaited<ReturnType<typeof createUserWithEmailAndPassword>>['user'] | null =
      null;
    try {
      const credencial = await createUserWithEmailAndPassword(
        authSecundaria,
        correo,
        datos.clave,
      );
      usuarioCreado = credencial.user;
      try {
        await updateProfile(usuarioCreado, { displayName: nombre });
      } catch {
        // El nombre principal se conserva en el perfil de Firestore.
      }
      await setDoc(doc(this.firebase.db, 'usuarios', usuarioCreado.uid), {
        nombre,
        correo,
        rol: datos.rol,
        colegios,
        ...(datos.cursos ? { cursos: [...new Set(datos.cursos)] } : {}),
        ...(datos.rutas ? { rutas: [...new Set(datos.rutas)] } : {}),
        ...(datos.asignaciones ? { asignaciones: datos.asignaciones } : {}),
      });
      return { uid: usuarioCreado.uid };
    } catch (error) {
      if (usuarioCreado) {
        try {
          await deleteUser(usuarioCreado);
        } catch {
          // Si falla la limpieza, el administrador puede vincular el UID existente.
        }
      }
      throw error;
    } finally {
      await signOut(authSecundaria).catch(() => undefined);
      await deleteApp(appSecundaria).catch(() => undefined);
    }
  }

  async guardarPerfilDocente(
    uid: string,
    perfil: {
      nombre: string;
      correo: string;
      rol: RolUsuario;
      colegios: string[];
      cursos?: string[];
      rutas?: string[];
      asignaciones?: AsignacionDocente[];
    },
  ): Promise<void> {
    await setDoc(doc(this.firebase.db, 'usuarios', uid), perfil, { merge: true });
  }

  /** Actualiza los cursos (docenteUids) y las asignaciones por materia en una sola transacción. */
  async asignarDocenteACursos(datos: {
    uid: string;
    nombre: string;
    asignacionesNuevas: AsignacionDocente[];
    asignacionesAnteriores: AsignacionDocente[];
    cursos: Curso[];
  }): Promise<void> {
    const claveAsignacion = (item: AsignacionDocente) =>
      `${item.colegioId}/${item.cursoId}/${item.materiaId}`;
    const nuevas = new Set(datos.asignacionesNuevas.map(claveAsignacion));
    const docentesPorCurso = new Map<string, Set<string>>();
    for (const curso of datos.cursos) {
      const inicial = new Set(
        curso.docenteUids ?? (curso.maestroUid ? [curso.maestroUid] : []),
      );
      docentesPorCurso.set(`${curso.colegioId}/${curso.id}`, inicial);
    }
    const cursosAfectados = new Set<string>();
    for (const item of [...datos.asignacionesAnteriores, ...datos.asignacionesNuevas]) {
      cursosAfectados.add(`${item.colegioId}/${item.cursoId}`);
    }
    const lote = writeBatch(this.firebase.db);
    for (const item of datos.asignacionesNuevas) {
      const lista = docentesPorCurso.get(`${item.colegioId}/${item.cursoId}`) ?? new Set<string>();
      lista.add(datos.uid);
      docentesPorCurso.set(`${item.colegioId}/${item.cursoId}`, lista);
      lote.set(
        doc(
          this.firebase.db,
          'colegios',
          item.colegioId,
          'cursos',
          item.cursoId,
          'asignaciones',
          item.materiaId,
        ),
        {
          materiaId: item.materiaId,
          materiaNombre: item.materiaNombre,
          docenteUid: datos.uid,
          docenteNombre: datos.nombre,
        },
      );
    }
    for (const item of datos.asignacionesAnteriores) {
      if (nuevas.has(claveAsignacion(item))) continue;
      lote.delete(
        doc(
          this.firebase.db,
          'colegios',
          item.colegioId,
          'cursos',
          item.cursoId,
          'asignaciones',
          item.materiaId,
        ),
      );
    }
    for (const clave of cursosAfectados) {
      const lista = docentesPorCurso.get(clave) ?? new Set<string>();
      for (const item of datos.asignacionesAnteriores) {
        if (nuevas.has(claveAsignacion(item))) continue;
        if (`${item.colegioId}/${item.cursoId}` === clave) lista.delete(datos.uid);
      }
      const [colegioId, cursoId] = clave.split('/');
      lote.update(doc(this.firebase.db, 'colegios', colegioId, 'cursos', cursoId), {
        docenteUids: [...lista],
        maestroUid: [...lista][0] ?? '',
      });
    }
    await lote.commit();
  }

  observarMaterias(): Observable<Materia[]> {
    return new Observable((observer) => {
      const cancelar = onSnapshot(
        collection(this.firebase.db, 'materias'),
        (snapshot) =>
          observer.next(
            snapshot.docs.map(
              (registro) => ({ id: registro.id, ...registro.data() }) as Materia,
            ),
          ),
        (error) => observer.error(error),
      );
      return () => cancelar();
    });
  }

  async crearMateria(materia: Omit<Materia, 'id'>): Promise<string> {
    const referencia = await addDoc(collection(this.firebase.db, 'materias'), materia);
    return referencia.id;
  }

  async actualizarMateria(id: string, materia: Omit<Materia, 'id'>): Promise<void> {
    await setDoc(doc(this.firebase.db, 'materias', id), materia, { merge: true });
  }

  async eliminarMateria(id: string): Promise<void> {
    await deleteDoc(doc(this.firebase.db, 'materias', id));
  }

  observarActividades(colegioId: string, cursoId: string): Observable<Actividad[]> {
    return new Observable((observer) => {
      const cancelar = onSnapshot(
        collection(
          this.firebase.db,
          'colegios',
          colegioId,
          'cursos',
          cursoId,
          'actividades',
        ),
        (snapshot) =>
          observer.next(
            snapshot.docs.map(
              (registro) => ({ id: registro.id, ...registro.data() }) as Actividad,
            ),
          ),
        (error) => observer.error(error),
      );
      return () => cancelar();
    });
  }

  async crearActividad(
    colegioId: string,
    cursoId: string,
    actividad: Omit<Actividad, 'id' | 'colegioId' | 'cursoId' | 'creadoEn'>,
  ): Promise<void> {
    await addDoc(
      collection(this.firebase.db, 'colegios', colegioId, 'cursos', cursoId, 'actividades'),
      { ...actividad, creadoEn: serverTimestamp() },
    );
  }

  async eliminarActividad(colegioId: string, cursoId: string, actividadId: string): Promise<void> {
    await deleteDoc(
      doc(
        this.firebase.db,
        'colegios',
        colegioId,
        'cursos',
        cursoId,
        'actividades',
        actividadId,
      ),
    );
  }

  /** Registro pedagógico oficial, un documento por curso. */
  observarRegistroOficial(
    colegioId: string,
    cursoId: string,
  ): Observable<RegistroOficialDatos | null> {
    const referencia = doc(
      this.firebase.db,
      'colegios',
      colegioId,
      'cursos',
      cursoId,
      'registroOficial',
      'datos',
    );
    return new Observable((observer) => {
      const cancelar = onSnapshot(
        referencia,
        (snapshot) =>
          observer.next(snapshot.exists() ? (snapshot.data() as RegistroOficialDatos) : null),
        (error) => observer.error(error),
      );
      return () => cancelar();
    });
  }

  async guardarRegistroOficial(
    colegioId: string,
    cursoId: string,
    datos: RegistroOficialDatos,
  ): Promise<void> {
    await setDoc(
      doc(
        this.firebase.db,
        'colegios',
        colegioId,
        'cursos',
        cursoId,
        'registroOficial',
        'datos',
      ),
      { ...datos, actualizadoEn: serverTimestamp() },
    );
  }

  async eliminarDocente(uid: string): Promise<void> {
    const porDocentes = await getDocs(
      query(
        collectionGroup(this.firebase.db, 'cursos'),
        where('docenteUids', 'array-contains', uid),
      ),
    );
    const porMaestro = await getDocs(
      query(
        collectionGroup(this.firebase.db, 'cursos'),
        where('maestroUid', '==', uid),
        where('archivado', '==', false),
      ),
    );
    if (!porDocentes.empty || !porMaestro.empty) {
      throw new Error(
        'El docente tiene cursos activos asignados. Reasigna esos cursos antes de eliminarlo.',
      );
    }
    // El cliente no puede borrar cuentas de Authentication ajenas; borrar el perfil
    // revoca el acceso a los datos. La cuenta de Auth puede borrarse desde el sistema
    // con el script opcional scripts/eliminar-docente.mjs (no requiere Blaze).
    await deleteDoc(doc(this.firebase.db, 'usuarios', uid));
  }

  async guardarAsistencia(datos: {
    colegioId: string;
    cursoId: string;
    trimestre: string;
    mes: string;
    dias: string[];
    registros: Record<string, unknown>;
  }): Promise<void> {
    const id = `${datos.trimestre}_${datos.mes}`;
    await setDoc(
      doc(this.firebase.db, 'colegios', datos.colegioId, 'cursos', datos.cursoId, 'asistencia', id),
      {
        trimestre: datos.trimestre,
        mes: datos.mes,
        dias: datos.dias,
        registros: datos.registros,
        actualizadoEn: serverTimestamp(),
      },
    );
  }
  observarDocumento<T extends DocumentData>(path: string[]): Observable<T | null> {
    const referencia = doc(this.firebase.db, path.join('/'));
    return new Observable((observer) => {
      const cancelar = onSnapshot(
        referencia,
        (snapshot) => observer.next(snapshot.exists() ? (snapshot.data() as T) : null),
        (error) => observer.error(error),
      );
      return () => cancelar();
    });
  }

  async obtenerDocumento<T extends DocumentData>(path: string[]): Promise<T | null> {
    const snapshot = await getDoc(doc(this.firebase.db, path.join('/')));
    return snapshot.exists() ? (snapshot.data() as T) : null;
  }

  async eliminarEstudiante(colegioId: string, cursoId: string, estudianteId: string): Promise<void> {
    await deleteDoc(
      doc(
        this.firebase.db,
        'colegios',
        colegioId,
        'cursos',
        cursoId,
        'estudiantes',
        estudianteId,
      ),
    );
  }
}
