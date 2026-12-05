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
  setDoc,
  updateDoc,
  where,
  DocumentData,
  writeBatch,
} from 'firebase/firestore';
import { httpsCallable } from 'firebase/functions';
import { Observable } from 'rxjs';
import { Colegio, Curso, Estudiante, RolUsuario } from '../../models/academico.model';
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
    return new Observable((observer) =>
      onSnapshot(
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
      ),
    );
  }

  observarColegios(): Observable<Colegio[]> {
    return new Observable((observer) =>
      onSnapshot(
        collection(this.firebase.db, 'colegios'),
        (snapshot) =>
          observer.next(
            snapshot.docs.map(
              (registro) => ({ id: registro.id, ...registro.data() }) as Colegio,
            ),
          ),
        (error) => observer.error(error),
      ),
    );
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
    return new Observable((observer) =>
      onSnapshot(
        estudiantes,
        (snapshot) =>
          observer.next(
            snapshot.docs
              .map((registro) => ({ id: registro.id, ...registro.data() }) as Estudiante)
              .sort((a, b) => a.nro - b.nro),
          ),
        (error) => observer.error(error),
      ),
    );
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

  async guardarEvaluacion(datos: Record<string, unknown>): Promise<void> {
    const guardar = httpsCallable<Record<string, unknown>, void>(
      this.firebase.functions,
      'guardarEvaluacion',
    );
    await guardar(datos);
  }

  async guardarAsistencia(datos: Record<string, unknown>): Promise<void> {
    const guardar = httpsCallable<Record<string, unknown>, void>(
      this.firebase.functions,
      'guardarAsistencia',
    );
    await guardar(datos);
  }

  observarDocumento<T extends DocumentData>(path: string[]): Observable<T | null> {
    const referencia = doc(this.firebase.db, path.join('/'));
    return new Observable((observer) =>
      onSnapshot(
        referencia,
        (snapshot) => observer.next(snapshot.exists() ? (snapshot.data() as T) : null),
        (error) => observer.error(error),
      ),
    );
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
