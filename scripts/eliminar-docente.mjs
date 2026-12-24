/**
 * Elimina por completo a un docente (Authentication + perfil en Firestore)
 * sin Cloud Functions ni plan Blaze.
 *
 * Uso:
 *   set GOOGLE_APPLICATION_CREDENTIALS=C:\ruta\service-account.json
 *   node scripts/eliminar-docente.mjs --uid <uid>
 *   node scripts/eliminar-docente.mjs --correo ana@colegio.edu.bo
 *
 * Requiere: npm i -D firebase-admin (o npx --package=firebase-admin node ...)
 */
import { initializeApp, applicationDefault } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';
import { getFirestore } from 'firebase-admin/firestore';

function arg(nombre) {
  const indice = process.argv.indexOf(`--${nombre}`);
  return indice >= 0 ? process.argv[indice + 1] : '';
}

const uidArg = arg('uid').trim();
const correo = arg('correo').trim().toLowerCase();

if (!uidArg && !correo) {
  console.error('Indica --uid o --correo. Ejemplo:');
  console.error('  node scripts/eliminar-docente.mjs --correo ana@colegio.edu.bo');
  process.exit(1);
}

initializeApp({ credential: applicationDefault() });
const auth = getAuth();
const db = getFirestore();

let uid = uidArg;
let correoDocente = correo;
if (!uid) {
  const usuario = await auth.getUserByEmail(correo);
  uid = usuario.uid;
  correoDocente = usuario.email ?? correo;
}

const perfilRef = db.doc(`usuarios/${uid}`);
const perfil = await perfilRef.get();
if (!perfil.exists || perfil.data()?.rol !== 'maestro') {
  console.error(`No se encontró un perfil de docente para el UID ${uid}.`);
  process.exit(1);
}

const cursos = await db.collectionGroup('cursos').where('maestroUid', '==', uid).get();
const activos = cursos.docs.filter((curso) => curso.data()['archivado'] !== true);
if (activos.length) {
  console.error(
    `El docente tiene ${activos.length} curso(s) activo(s). Reasígnalos antes de eliminarlo.`,
  );
  process.exit(1);
}

try {
  await auth.deleteUser(uid);
} catch (error) {
  if (error?.code !== 'auth/user-not-found') throw error;
}
await perfilRef.delete();

console.log('Docente eliminado:');
console.log(`  UID: ${uid}`);
console.log(`  Correo: ${correoDocente || perfil.data()?.correo || '(sin correo)'}`);
