/**
 * Crea un docente en Firebase Authentication, asigna claim rol=maestro
 * y guarda el perfil en Firestore.
 *
 * Uso:
 *   set GOOGLE_APPLICATION_CREDENTIALS=C:\ruta\service-account.json
 *   node scripts/crear-docente.mjs --nombre "Ana Perez" --correo ana@colegio.edu.bo --clave "Secreta123" --colegios id1,id2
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

const nombre = arg('nombre').trim();
const correo = arg('correo').trim().toLowerCase();
const clave = arg('clave');
const colegios = arg('colegios').split(',').map((v) => v.trim()).filter(Boolean);

if (!nombre || !correo || !clave || colegios.length === 0) {
  console.error('Faltan argumentos. Ejemplo:');
  console.error('  node scripts/crear-docente.mjs --nombre "Ana Perez" --correo ana@colegio.edu.bo --clave "Secreta123" --colegios id1,id2');
  process.exit(1);
}

initializeApp({ credential: applicationDefault() });
const auth = getAuth();
const db = getFirestore();

const usuario = await auth.createUser({ email: correo, password: clave, displayName: nombre });
await auth.setCustomUserClaims(usuario.uid, { rol: 'maestro' });
await db.doc(`usuarios/${usuario.uid}`).set({ nombre, correo, rol: 'maestro', colegios }, { merge: true });

console.log('Docente creado:');
console.log(`  UID: ${usuario.uid}`);
console.log(`  Correo: ${correo}`);
console.log('  Rol: maestro');
console.log(`  Colegios: ${colegios.join(', ')}`);
