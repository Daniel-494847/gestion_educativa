import { Injectable } from '@angular/core';
import {
  addDoc,
  collection,
  collectionGroup,
  deleteDoc,
  doc,
  getDoc,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  DocumentData,
  writeBatch,
} from 'firebase/firestore';
import { httpsCallable } from 'firebase/functions';
import { Observable } from 'rxjs';
import {
  Colegio,
  Curso,
  Estudiante,
  LlamadaAtencion,
  RolUsuario,
  UsuarioDocente,
} from '../../models/academico.model';
import { FirebaseService } from './firebase.service';

@Injectable({ providedIn: 'root' })
export class DatosService {
  constructor(private readonly firebase: FirebaseService) {}

  observarCursos(uid: string, rol: RolUsuario): Observable<Curso[]> {
    const cursos = collectionGroup(this.firebase.db, 'cursos');
    const consulta =
      rol === 'administrador'
        ? query(cursos)
        : query(cursos, where('maestroUid', '==', uid), where('archivado', '==', false));
    return new Observable((observer) => {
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
    });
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
    const referencia = await addDoc(collection(this.firebase.db, 'colegios'), colegio);
    return referencia.id;
  }

  async crearCurso(
    colegioId: string,
    curso: Omit<Curso, 'id' | 'colegioId'>,
  ): Promise<string> {
    const cursos = collection(this.firebase.db, 'colegios', colegioId, 'cursos');
    const referencia = await addDoc(cursos, curso);
    return referencia.id;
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
    notas: Record<string, unknown>;
  }): Promise<void> {
    const id = `${this.slug(datos.area)}_${datos.trimestre}`;
    await setDoc(
      doc(this.firebase.db, 'colegios', datos.colegioId, 'cursos', datos.cursoId, 'evaluaciones', id),
      {
        area: datos.area,
        trimestre: datos.trimestre,
        notas: datos.notas,
        actualizadoEn: serverTimestamp(),
      },
      { merge: true },
    );
  }

  async crearDocente(datos: {
    nombre: string;
    correo: string;
    clave: string;
    colegios: string[];
  }): Promise<{ uid: string }> {
    const crear = httpsCallable<typeof datos, { uid: string }>(
      this.firebase.functions,
      'crearDocente',
    );
    const resultado = await crear(datos);
    return resultado.data;
  }

  async actualizarAccesoDocente(datos: {
    uid: string;
    correo?: string;
    clave?: string;
  }): Promise<void> {
    const actualizar = httpsCallable<typeof datos, { ok: boolean }>(
      this.firebase.functions,
      'actualizarAccesoDocente',
    );
    await actualizar(datos);
  }

  async guardarPerfilDocente(
    uid: string,
    perfil: { nombre: string; correo: string; rol: 'maestro'; colegios: string[] },
  ): Promise<void> {
    await setDoc(doc(this.firebase.db, 'usuarios', uid), perfil, { merge: true });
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
        dias: datos.dias,
        registros: datos.registros,
        actualizadoEn: serverTimestamp(),
      },
      { merge: true },
    );
  }

  private slug(valor: string): string {
    return valor
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .toLocaleLowerCase('es')
      .replace(/[^a-z0-9]+/g, '_')
      .replace(/^_|_$/g, '');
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
