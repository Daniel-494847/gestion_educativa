import { initializeApp } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';
import { FieldValue, getFirestore, Transaction } from 'firebase-admin/firestore';
import { CallableRequest, HttpsError, onCall } from 'firebase-functions/v2/https';

initializeApp();
const db = getFirestore();

type Trimestre = 't1' | 't2' | 't3';
type Dimension = 'ser' | 'saber' | 'hacer' | 'auto';
type Rol = 'administrador' | 'maestro';

interface PuntajeDimension {
  max: number;
  criterios: number;
}

interface CursoConfig {
  dimensiones: Record<Dimension, PuntajeDimension>;
  areas: string[];
  meses: string[];
}

interface CursoData extends Record<string, unknown> {
  maestroUid: string;
  archivado: boolean;
  config: CursoConfig;
  trimestres: Record<Trimestre, { estado: 'abierto' | 'bloqueado'; cierre: string | null }>;
}

interface EvaluacionData {
  colegioId: string;
  cursoId: string;
  area: string;
  trimestre: Trimestre;
  criterios: Record<'ser' | 'saber' | 'hacer', { nombre: string }[]>;
  notas: Record<string, {
    ser: (number | null)[];
    saber: (number | null)[];
    hacer: (number | null)[];
    auto: number | null;
  }>;
}

interface AsistenciaData {
  colegioId: string;
  cursoId: string;
  mes: string;
  trimestre: Trimestre;
  dias: string[];
  registros: Record<string, Record<string, string>>;
}

function registro(valor: unknown): valor is Record<string, unknown> {
  return typeof valor === 'object' && valor !== null && !Array.isArray(valor);
}

function textoId(valor: unknown): valor is string {
  return typeof valor === 'string' && valor.length > 0 && !valor.includes('/');
}

function trimestreValido(valor: unknown): valor is Trimestre {
  return valor === 't1' || valor === 't2' || valor === 't3';
}

function dimensionValida(valor: unknown): valor is PuntajeDimension {
  return (
    registro(valor) &&
    Number.isInteger(valor['max']) &&
    Number(valor['max']) > 0 &&
    Number(valor['max']) <= 100 &&
    Number.isInteger(valor['criterios']) &&
    Number(valor['criterios']) > 0
  );
}

function configValida(valor: unknown): valor is CursoConfig {
  if (!registro(valor) || !registro(valor['dimensiones'])) return false;
  const dimensiones = valor['dimensiones'];
  return (
    dimensionValida(dimensiones['ser']) &&
    dimensionValida(dimensiones['saber']) &&
    dimensionValida(dimensiones['hacer']) &&
    dimensionValida(dimensiones['auto']) &&
    dimensiones['ser'].max +
      dimensiones['saber'].max +
      dimensiones['hacer'].max +
      dimensiones['auto'].max ===
      100 &&
    Array.isArray(valor['areas']) &&
    valor['areas'].every((area: unknown) => typeof area === 'string') &&
    Array.isArray(valor['meses']) &&
    valor['meses'].every((mes: unknown) => typeof mes === 'string')
  );
}

function esRol(valor: unknown): valor is Rol {
  return valor === 'administrador' || valor === 'maestro';
}

function autorizar(
  solicitud: CallableRequest<unknown>,
  transaction: Transaction,
  colegioId: string,
  cursoId: string,
  trimestre: Trimestre,
): Promise<{ uid: string; rol: Rol; curso: CursoData }> {
  const auth = solicitud.auth;
  if (!auth) throw new HttpsError('unauthenticated', 'Se requiere una sesión activa.');
  const rol = auth.token['rol'];
  if (!esRol(rol)) throw new HttpsError('permission-denied', 'El usuario no tiene un rol habilitado.');

  const cursoRef = db.doc(`colegios/${colegioId}/cursos/${cursoId}`);
  const perfilRef = db.doc(`usuarios/${auth.uid}`);
  return Promise.all([transaction.get(cursoRef), transaction.get(perfilRef)]).then(
    ([cursoSnapshot, perfilSnapshot]) => {
      if (!cursoSnapshot.exists) throw new HttpsError('not-found', 'No se encontró el curso.');
      const curso = cursoSnapshot.data() as CursoData;
      if (!configValida(curso.config)) {
        throw new HttpsError('failed-precondition', 'La configuración del curso no es válida.');
      }
      if (rol === 'maestro') {
        const colegios = perfilSnapshot.data()?.['colegios'];
        if (
          curso.archivado ||
          curso.maestroUid !== auth.uid ||
          !Array.isArray(colegios) ||
          !colegios.includes(colegioId)
        ) {
          throw new HttpsError('permission-denied', 'El curso no está asignado a esta cuenta.');
        }
        if (curso.trimestres[trimestre]?.estado !== 'abierto') {
          throw new HttpsError('failed-precondition', 'El trimestre está bloqueado.');
        }
      }
      return { uid: auth.uid, rol, curso };
    },
  );
}

function validarCriterios(valor: unknown): EvaluacionData['criterios'] {
  if (!registro(valor)) throw new HttpsError('invalid-argument', 'Los criterios no son válidos.');
  const dimensiones = ['ser', 'saber', 'hacer'] as const;
  const criterios = {} as EvaluacionData['criterios'];
  for (const dimension of dimensiones) {
    const lista = valor[dimension];
    if (
      !Array.isArray(lista) ||
      !lista.every(
        (criterio: unknown) =>
          registro(criterio) &&
          typeof criterio['nombre'] === 'string' &&
          criterio['nombre'].trim().length > 0 &&
          criterio['nombre'].length <= 120,
      )
    ) {
      throw new HttpsError('invalid-argument', `Los criterios de ${dimension} no son válidos.`);
    }
    criterios[dimension] = lista.map((criterio: { nombre: string }) => ({
      nombre: criterio.nombre.trim(),
    }));
  }
  return criterios;
}

function validarNota(
  valor: unknown,
  maximo: number,
  nombre: string,
): number | null {
  if (valor === null) return null;
  if (!Number.isInteger(valor) || typeof valor !== 'number' || valor < 0 || valor > maximo) {
    throw new HttpsError('invalid-argument', `${nombre} debe ser un entero entre 0 y ${maximo}.`);
  }
  return valor;
}

function validarNotas(
  valor: unknown,
  criterios: EvaluacionData['criterios'],
  config: CursoConfig,
): EvaluacionData['notas'] {
  if (!registro(valor)) throw new HttpsError('invalid-argument', 'Las notas no tienen el formato esperado.');
  const notas: EvaluacionData['notas'] = {};
  for (const [estudianteId, estudianteNotas] of Object.entries(valor)) {
    if (!textoId(estudianteId) || !registro(estudianteNotas)) {
      throw new HttpsError('invalid-argument', 'Hay un identificador de estudiante no válido.');
    }
    const resultado = {} as EvaluacionData['notas'][string];
    for (const dimension of ['ser', 'saber', 'hacer'] as const) {
      const calificaciones = estudianteNotas[dimension];
      if (!Array.isArray(calificaciones) || calificaciones.length !== criterios[dimension].length) {
        throw new HttpsError('invalid-argument', `Las notas de ${dimension} no coinciden con sus criterios.`);
      }
      resultado[dimension] = calificaciones.map((nota: unknown, indice: number) =>
        validarNota(nota, config.dimensiones[dimension].max, `${dimension} ${indice + 1}`),
      );
    }
    resultado.auto = validarNota(
      estudianteNotas['auto'],
      config.dimensiones.auto.max,
      'Autoevaluación',
    );
    notas[estudianteId] = resultado;
  }
  return notas;
}

function mismoValor(a: unknown, b: unknown): boolean {
  return JSON.stringify(a) === JSON.stringify(b);
}

function notasEnBlanco(notas: EvaluacionData['notas'][string]): boolean {
  return (
    notas.ser.every((nota) => nota === null) &&
    notas.saber.every((nota) => nota === null) &&
    notas.hacer.every((nota) => nota === null) &&
    notas.auto === null
  );
}

function slug(area: string): string {
  return area
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_|_$/g, '');
}

export const guardarEvaluacion = onCall<EvaluacionData>(
  { enforceAppCheck: true },
  async (solicitud) => {
  const { colegioId, cursoId, area, trimestre } = solicitud.data;
  if (
    !textoId(colegioId) ||
    !textoId(cursoId) ||
    typeof area !== 'string' ||
    !trimestreValido(trimestre)
  ) {
    throw new HttpsError('invalid-argument', 'Faltan datos válidos para guardar la evaluación.');
  }
  const criterios = validarCriterios(solicitud.data.criterios);
  const cursoRef = db.doc(`colegios/${colegioId}/cursos/${cursoId}`);
  const evaluacionRef = cursoRef.collection('evaluaciones').doc(`${slug(area)}_${trimestre}`);
  const auditoriaRef = evaluacionRef.collection('auditoria').doc();
  const estudiantesRef = cursoRef.collection('estudiantes');

  await db.runTransaction(async (transaction) => {
    const permiso = await autorizar(solicitud, transaction, colegioId, cursoId, trimestre);
    if (!permiso.curso.config.areas.includes(area)) {
      throw new HttpsError('failed-precondition', 'El área ya no está habilitada en este curso.');
    }
    const [evaluacionAnterior, estudiantes] = await Promise.all([
      transaction.get(evaluacionRef),
      transaction.get(estudiantesRef),
    ]);
    const notasRecibidas = validarNotas(
      solicitud.data.notas,
      criterios,
      permiso.curso.config,
    );
    const notas: EvaluacionData['notas'] = {};
    const notasAnteriores = evaluacionAnterior.data()?.['notas'];
    for (const [estudianteId, estudianteNotas] of Object.entries(notasRecibidas)) {
      const estudiante = estudiantes.docs.find((documento) => documento.id === estudianteId);
      if (!estudiante) {
        throw new HttpsError('invalid-argument', 'La evaluación contiene un estudiante ajeno al curso.');
      }
      if (estudiante.data()['estado'] === 'EFECTIVO') {
        notas[estudianteId] = estudianteNotas;
      } else {
        const notaGuardada =
          registro(notasAnteriores) && registro(notasAnteriores[estudianteId])
            ? notasAnteriores[estudianteId]
            : null;
        if (notaGuardada && !mismoValor(estudianteNotas, notaGuardada)) {
          throw new HttpsError('failed-precondition', 'No se pueden cambiar notas de estudiantes retirados.');
        }
        if (notaGuardada) notas[estudianteId] = estudianteNotas;
        else if (!notasEnBlanco(estudianteNotas)) {
          throw new HttpsError('failed-precondition', 'No se pueden registrar notas de estudiantes retirados.');
        }
      }
    }
    for (const estudiante of estudiantes.docs) {
      if (
        estudiante.data()['estado'] === 'EFECTIVO' &&
        !Object.hasOwn(notasRecibidas, estudiante.id)
      ) {
        throw new HttpsError('failed-precondition', 'Faltan notas de estudiantes efectivos en el registro.');
      }
      const notaAnterior =
        registro(notasAnteriores) && registro(notasAnteriores[estudiante.id])
          ? notasAnteriores[estudiante.id]
          : null;
      if (estudiante.data()['estado'] !== 'EFECTIVO' && notaAnterior && !notas[estudiante.id]) {
        notas[estudiante.id] = notaAnterior as EvaluacionData['notas'][string];
      }
    }
    const documentoNuevo = {
      area,
      trimestre,
      criterios,
      notas,
      actualizadoPor: permiso.uid,
      actualizadoEn: FieldValue.serverTimestamp(),
    };
    transaction.set(evaluacionRef, documentoNuevo);
    transaction.set(auditoriaRef, {
      accion: 'evaluacion_actualizada',
      area,
      trimestre,
      usuarioUid: permiso.uid,
      fecha: FieldValue.serverTimestamp(),
      anterior: evaluacionAnterior.exists ? evaluacionAnterior.data() : null,
      nuevo: documentoNuevo,
      },
    );
  });
});

function trimestreDelMes(mes: string, meses: string[]): Trimestre | null {
  const indice = meses.indexOf(mes);
  if (indice < 0 || meses.length === 0) return null;
  return `t${Math.min(3, Math.floor((indice * 3) / meses.length) + 1)}` as Trimestre;
}

function validarDias(valor: unknown): string[] {
  if (
    !Array.isArray(valor) ||
    !valor.every(
      (dia: unknown) => typeof dia === 'string' && /^[1-9]$|^[12][0-9]$|^3[01]$/.test(dia),
    ) ||
    new Set(valor).size !== valor.length
  ) {
    throw new HttpsError('invalid-argument', 'La lista de días no es válida.');
  }
  return valor;
}

function validarRegistros(
  valor: unknown,
  dias: string[],
): AsistenciaData['registros'] {
  if (!registro(valor)) throw new HttpsError('invalid-argument', 'Los registros de asistencia no son válidos.');
  const permitidos = new Set(['', 'p', 'A', 'L', 'F']);
  const registros: AsistenciaData['registros'] = {};
  for (const [estudianteId, marcas] of Object.entries(valor)) {
    if (!textoId(estudianteId) || !registro(marcas)) {
      throw new HttpsError('invalid-argument', 'Hay un registro de estudiante no válido.');
    }
    const marcasValidas: Record<string, string> = {};
    for (const [dia, codigo] of Object.entries(marcas)) {
      if (!dias.includes(dia) || typeof codigo !== 'string' || !permitidos.has(codigo)) {
        throw new HttpsError('invalid-argument', 'Hay un código de asistencia no válido.');
      }
      if (codigo) marcasValidas[dia] = codigo;
    }
    registros[estudianteId] = marcasValidas;
  }
  return registros;
}

function asistenciaEnBlanco(marcas: Record<string, string>): boolean {
  return Object.values(marcas).every((codigo) => codigo === '');
}

export const guardarAsistencia = onCall<AsistenciaData>(
  { enforceAppCheck: true },
  async (solicitud) => {
  const { colegioId, cursoId, mes, trimestre } = solicitud.data;
  if (
    !textoId(colegioId) ||
    !textoId(cursoId) ||
    typeof mes !== 'string' ||
    !trimestreValido(trimestre)
  ) {
    throw new HttpsError('invalid-argument', 'Faltan datos válidos para guardar la asistencia.');
  }
  const dias = validarDias(solicitud.data.dias);
  const registros = validarRegistros(solicitud.data.registros, dias);
  const cursoRef = db.doc(`colegios/${colegioId}/cursos/${cursoId}`);
  const asistenciaRef = cursoRef.collection('asistencia').doc(`${trimestre}_${mes}`);
  const auditoriaRef = asistenciaRef.collection('auditoria').doc();
  const estudiantesRef = cursoRef.collection('estudiantes');

  await db.runTransaction(async (transaction) => {
    const permiso = await autorizar(solicitud, transaction, colegioId, cursoId, trimestre);
    if (trimestreDelMes(mes, permiso.curso.config.meses) !== trimestre) {
      throw new HttpsError('failed-precondition', 'El mes no pertenece al trimestre seleccionado.');
    }
    const [asistenciaAnterior, estudiantes] = await Promise.all([
      transaction.get(asistenciaRef),
      transaction.get(estudiantesRef),
    ]);
    const anterior = asistenciaAnterior.data()?.['registros'];
    const nuevosRegistros: AsistenciaData['registros'] = {};
    for (const [estudianteId, marcas] of Object.entries(registros)) {
      const estudiante = estudiantes.docs.find((documento) => documento.id === estudianteId);
      if (!estudiante) {
        throw new HttpsError('invalid-argument', 'La asistencia contiene un estudiante ajeno al curso.');
      }
      if (estudiante.data()['estado'] === 'EFECTIVO') {
        nuevosRegistros[estudianteId] = marcas;
      } else {
        const marcasGuardadas =
          registro(anterior) && registro(anterior[estudianteId])
            ? anterior[estudianteId]
            : null;
        if (marcasGuardadas && !mismoValor(marcas, marcasGuardadas)) {
          throw new HttpsError('failed-precondition', 'No se puede cambiar asistencia de estudiantes retirados.');
        }
        if (marcasGuardadas) nuevosRegistros[estudianteId] = marcas;
        else if (!asistenciaEnBlanco(marcas)) {
          throw new HttpsError('failed-precondition', 'No se puede registrar asistencia de estudiantes retirados.');
        }
      }
    }
    for (const estudiante of estudiantes.docs) {
      if (
        estudiante.data()['estado'] === 'EFECTIVO' &&
        !Object.hasOwn(registros, estudiante.id)
      ) {
        throw new HttpsError('failed-precondition', 'Falta la asistencia de estudiantes efectivos.');
      }
      const marcasAnteriores =
        registro(anterior) && registro(anterior[estudiante.id])
          ? anterior[estudiante.id]
          : null;
      if (estudiante.data()['estado'] !== 'EFECTIVO' && marcasAnteriores && !nuevosRegistros[estudiante.id]) {
        nuevosRegistros[estudiante.id] = marcasAnteriores as Record<string, string>;
      }
    }
    const documentoNuevo = {
      trimestre,
      mes,
      dias,
      registros: nuevosRegistros,
      actualizadoPor: permiso.uid,
      actualizadoEn: FieldValue.serverTimestamp(),
    };
    transaction.set(asistenciaRef, documentoNuevo);
    transaction.set(auditoriaRef, {
      accion: 'asistencia_actualizada',
      trimestre,
      mes,
      usuarioUid: permiso.uid,
      fecha: FieldValue.serverTimestamp(),
      anterior: asistenciaAnterior.exists ? asistenciaAnterior.data() : null,
      nuevo: documentoNuevo,
      },
    );
  });
});

interface CrearDocenteData {
  nombre: string;
  correo: string;
  clave: string;
  colegios: string[];
}

function validarColegiosDocente(valor: unknown): string[] {
  if (!Array.isArray(valor) || valor.length === 0 || valor.length > 20) {
    throw new HttpsError('invalid-argument', 'Selecciona entre 1 y 20 colegios.');
  }
  const ids = valor.filter((id): id is string => typeof id === 'string' && textoId(id));
  if (ids.length !== valor.length) {
    throw new HttpsError('invalid-argument', 'La lista de colegios no es válida.');
  }
  return [...new Set(ids)];
}

export const crearDocente = onCall<CrearDocenteData>(
  { enforceAppCheck: false },
  async (solicitud) => {
    const auth = solicitud.auth;
    if (!auth || auth.token['rol'] !== 'administrador') {
      throw new HttpsError('permission-denied', 'Solo un administrador puede crear docentes.');
    }

    const datos = solicitud.data as Partial<CrearDocenteData> | null;
    const nombre = typeof datos?.nombre === 'string' ? datos.nombre.trim() : '';
    const correo = typeof datos?.correo === 'string' ? datos.correo.trim().toLowerCase() : '';
    const clave = typeof datos?.clave === 'string' ? datos.clave : '';

    if (!nombre || nombre.length > 120) {
      throw new HttpsError('invalid-argument', 'El nombre del docente no es válido.');
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(correo) || correo.length > 160) {
      throw new HttpsError('invalid-argument', 'El correo del docente no es válido.');
    }
    if (clave.length < 8 || clave.length > 128) {
      throw new HttpsError('invalid-argument', 'La contraseña debe tener entre 8 y 128 caracteres.');
    }

    const colegios = validarColegiosDocente(datos?.colegios);
    const colegiosSnapshots = await Promise.all(
      colegios.map((colegioId) => db.doc(`colegios/${colegioId}`).get()),
    );
    if (colegiosSnapshots.some((snapshot) => !snapshot.exists)) {
      throw new HttpsError('invalid-argument', 'Uno de los colegios seleccionados no existe.');
    }

    const authAdmin = getAuth();
    let uid: string | null = null;
    try {
      const usuario = await authAdmin.createUser({
        email: correo,
        password: clave,
        displayName: nombre,
        emailVerified: false,
      });
      uid = usuario.uid;
      await authAdmin.setCustomUserClaims(uid, { rol: 'maestro' });
      await db.doc(`usuarios/${uid}`).set({
        nombre,
        correo,
        rol: 'maestro',
        colegios,
      });
      return { uid };
    } catch (error) {
      if (uid) {
        try {
          await authAdmin.deleteUser(uid);
        } catch (limpieza) {
          console.error('No se pudo revertir el usuario creado', uid, limpieza);
        }
      }
      if (error instanceof HttpsError) throw error;
      const codigo = (error as { code?: string }).code ?? '';
      switch (codigo) {
        case 'auth/email-already-exists':
          throw new HttpsError('already-exists', 'Ya existe una cuenta con ese correo.');
        case 'auth/invalid-email':
          throw new HttpsError('invalid-argument', 'El correo del docente no es válido.');
        case 'auth/invalid-password':
        case 'auth/weak-password':
          throw new HttpsError('invalid-argument', 'La contraseña no cumple los requisitos.');
        default:
          console.error('Error al crear docente', error);
          throw new HttpsError('internal', 'No se pudo crear la cuenta del docente.');
      }
    }
  },
);

interface ActualizarAccesoDocenteData {
  uid: string;
  correo?: string;
  clave?: string;
}

export const actualizarAccesoDocente = onCall<ActualizarAccesoDocenteData>(
  { enforceAppCheck: false },
  async (solicitud) => {
    const auth = solicitud.auth;
    if (!auth || auth.token['rol'] !== 'administrador') {
      throw new HttpsError('permission-denied', 'Solo un administrador puede actualizar el acceso.');
    }

    const datos = solicitud.data as Partial<ActualizarAccesoDocenteData> | null;
    const uid = typeof datos?.uid === 'string' ? datos.uid.trim() : '';
    const correo = typeof datos?.correo === 'string' ? datos.correo.trim().toLowerCase() : '';
    const clave = typeof datos?.clave === 'string' ? datos.clave : '';

    if (!textoId(uid)) {
      throw new HttpsError('invalid-argument', 'El UID del docente no es válido.');
    }
    if (!correo && !clave) {
      throw new HttpsError('invalid-argument', 'Debes indicar un nuevo correo o una nueva contraseña.');
    }
    if (correo && (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(correo) || correo.length > 160)) {
      throw new HttpsError('invalid-argument', 'El correo no es válido.');
    }
    if (clave && (clave.length < 8 || clave.length > 128)) {
      throw new HttpsError('invalid-argument', 'La contraseña debe tener entre 8 y 128 caracteres.');
    }

    const perfilRef = db.doc(`usuarios/${uid}`);
    const perfilSnap = await perfilRef.get();
    if (!perfilSnap.exists || perfilSnap.data()?.['rol'] !== 'maestro') {
      throw new HttpsError('not-found', 'No se encontró un docente con ese UID.');
    }

    const authAdmin = getAuth();
    try {
      const cambios: { email?: string; password?: string } = {};
      if (correo) cambios.email = correo;
      if (clave) cambios.password = clave;
      await authAdmin.updateUser(uid, cambios);
      if (correo) {
        await perfilRef.set({ correo }, { merge: true });
      }
      return { ok: true };
    } catch (error) {
      if (error instanceof HttpsError) throw error;
      const codigo = (error as { code?: string }).code ?? '';
      switch (codigo) {
        case 'auth/email-already-exists':
          throw new HttpsError('already-exists', 'Ya existe una cuenta con ese correo.');
        case 'auth/invalid-email':
          throw new HttpsError('invalid-argument', 'El correo no es válido.');
        case 'auth/invalid-password':
        case 'auth/weak-password':
          throw new HttpsError('invalid-argument', 'La contraseña no cumple los requisitos.');
        case 'auth/user-not-found':
          throw new HttpsError('not-found', 'No se encontró la cuenta de autenticación del docente.');
        default:
          console.error('Error al actualizar acceso docente', error);
          throw new HttpsError('internal', 'No se pudo actualizar el acceso del docente.');
      }
    }
  },
);

interface EliminarDocenteData {
  uid: string;
}

// Alternativa opcional para borrar también la cuenta de Authentication desde la app;
// requiere plan Blaze. Sin Cloud Functions, la app borra el perfil en Firestore y la
// cuenta de acceso se elimina con scripts/eliminar-docente.mjs o Firebase Console.
export const eliminarDocente = onCall<EliminarDocenteData>(
  { enforceAppCheck: false },
  async (solicitud) => {
    const auth = solicitud.auth;
    if (!auth) {
      throw new HttpsError('permission-denied', 'Solo un administrador puede eliminar docentes.');
    }

    const datos = solicitud.data as Partial<EliminarDocenteData> | null;
    const uid = typeof datos?.uid === 'string' ? datos.uid.trim() : '';
    if (!textoId(uid)) {
      throw new HttpsError('invalid-argument', 'El UID del docente no es válido.');
    }

    const rolClaim = auth.token['rol'];
    let rolUsuario =
      rolClaim === 'administrador' || rolClaim === 'maestro' ? rolClaim : null;
    if (!rolUsuario) {
      try {
        const perfilAdmin = await db.doc(`usuarios/${auth.uid}`).get();
        const rolPerfil = perfilAdmin.data()?.['rol'];
        rolUsuario =
          rolPerfil === 'administrador' || rolPerfil === 'maestro' ? rolPerfil : null;
      } catch (error) {
        console.error('Error al verificar el perfil del administrador', error);
        throw new HttpsError('internal', 'No se pudo verificar el permiso de administrador.');
      }
    }
    if (rolUsuario !== 'administrador') {
      throw new HttpsError('permission-denied', 'Solo un administrador puede eliminar docentes.');
    }

    const perfilRef = db.doc(`usuarios/${uid}`);
    let perfilSnap;
    try {
      perfilSnap = await perfilRef.get();
    } catch (error) {
      console.error('Error al consultar el perfil del docente', error);
      throw new HttpsError('internal', 'No se pudo consultar el perfil del docente.');
    }
    if (!perfilSnap.exists || perfilSnap.data()?.['rol'] !== 'maestro') {
      throw new HttpsError('not-found', 'No se encontró un docente con ese UID.');
    }

    let tieneCursosActivos: boolean;
    try {
      const cursosAsignados = await db
        .collectionGroup('cursos')
        .where('maestroUid', '==', uid)
        .get();
      tieneCursosActivos = cursosAsignados.docs.some(
        (curso) => curso.data()['archivado'] !== true,
      );
    } catch (error) {
      console.error('Error al comprobar los cursos del docente', error);
      throw new HttpsError('internal', 'No se pudieron comprobar los cursos asignados.');
    }
    if (tieneCursosActivos) {
      throw new HttpsError(
        'failed-precondition',
        'El docente tiene cursos activos asignados. Reasigna esos cursos antes de eliminarlo.',
      );
    }

    const authAdmin = getAuth();
    try {
      await authAdmin.deleteUser(uid);
    } catch (error) {
      const codigo = (error as { code?: string }).code ?? '';
      if (codigo !== 'auth/user-not-found') {
        console.error('Error al eliminar la cuenta del docente', error);
        throw new HttpsError('internal', 'No se pudo eliminar la cuenta del docente.');
      }
    }

    try {
      await perfilRef.delete();
    } catch (error) {
      console.error('Error al eliminar el perfil del docente en Firestore', error);
      throw new HttpsError('internal', 'No se pudo eliminar el perfil del docente.');
    }
    return { ok: true };
  },
);
