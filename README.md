# Registro Pedagógico Web

Aplicación para gestionar cursos, estudiantes, asistencia y evaluación con Angular, TypeScript, Bootstrap 5 y Firebase. La interfaz está en español y usa Bootstrap para todos los estilos visuales; el único CSS propio es el formato de impresión.

## Arquitectura

```text
src/app/
├── core/
│   ├── auth/                 # sesión Firebase y roles de custom claims
│   ├── guards/               # rutas autenticadas y de administrador
│   └── services/             # Firebase, Firestore, curso activo y cálculos puros
├── features/
│   ├── auth/                 # ingreso y recuperación de contraseña
│   ├── perfil/               # datos del docente y cursos asignados
│   ├── docentes/             # alta de cuentas docentes (solo administrador)
│   ├── dashboard/            # panel y estado de trimestres
│   ├── estudiantes/          # lista, alta, edición y retiro
│   ├── asistencia/           # marcas mensuales
│   ├── evaluacion/           # criterios y notas por área/trimestre
│   ├── informes/             # centralizador, resumen por estudiante y estadística
│   └── configuracion/        # colegios, cursos, dimensiones y bloqueos
├── layout/                   # navegación y selector de curso
└── models/                   # tipos de dominio

functions/src/                # validación de escritura y auditoría en servidor
firestore.rules               # autorización y bloqueos del lado servidor
```

Las rutas de cada módulo se cargan de forma diferida. `CalculosService` no accede a Firebase y concentra los promedios, estados, asistencia y ranking.

## Requisitos

- Node.js 22 o superior.
- Proyecto Firebase `gestioneducativa-9f77f`.
- Firebase CLI instalado y autenticado.
- Firebase Authentication con el proveedor correo/contraseña habilitado.
- Firestore creado en modo producción.
- Clave de sitio de reCAPTCHA v3 para App Check.

La configuración web de Firebase se encuentra en `src/environments/environment.ts`. Es una configuración pública del cliente; las reglas de Firestore, las custom claims y App Check son los controles de acceso.

`appCheckSiteKey` es opcional. Si configuras App Check (reCAPTCHA v3), el cliente lo inicializará automáticamente. La app funciona sin Blaze/Cloud Functions: evaluación y asistencia se guardan en Firestore y se validan con `firestore.rules`.

## Preparar usuarios y datos

1. Crea la primera cuenta de administrador en Firebase Authentication y asígnale la custom claim `rol: "administrador"` con Firebase Admin SDK. La contraseña nunca se guarda en Firestore.
2. Crea el perfil `usuarios/{uid}` del administrador con `nombre`, `correo`, `rol` y `colegios`. El `rol` de este documento es informativo; la autorización utiliza la custom claim.
3. Ingresa como administrador, crea los colegios indicando si son de nivel **Primaria** o **Secundaria**, y sus cursos.
4. Crea las cuentas de los docentes desde **Docentes**. La aplicación crea el usuario en Authentication, asigna la custom claim `rol: "maestro"` y guarda su perfil con los colegios permitidos.
5. En Configuración, al crear un curso, selecciona el colegio y el **docente asignado**. Un docente puede tener varios cursos o grados.
6. Agrega estudiantes. Los documentos RUDE y C.I. se guardan como texto.

El SDK del cliente de Firebase no permite crear usuarios Auth sin cerrar la sesión del administrador, por eso la creación de la cuenta se hace por script local o en Firebase Console. La app guarda el perfil y los colegios permitidos.

El docente verá sus datos y únicamente los cursos asignados en **Mi perfil**. La selección de curso del panel se alimenta de esa lista y Firestore valida la asignación (`maestroUid`) en cada lectura y escritura.

## Docentes

La ruta `/docentes` está protegida con `adminGuard` y solo aparece en la navegación del administrador. Sirve para **registrar el perfil** de un docente (UID de Authentication, nombre, correo y colegios permitidos) y para consultar sus cursos asignados.

### Opción A: script local (recomendada)

Con una clave de servicio de Firebase Admin SDK:

```bash
$env:GOOGLE_APPLICATION_CREDENTIALS="C:\ruta\service-account.json"
node scripts/crear-docente.mjs --nombre "Ana Pérez" --correo ana@colegio.edu.bo --clave "Secreta123" --colegios idColegio1,idColegio2
```

El script crea el usuario en Authentication, asigna `rol: "maestro"` y guarda el perfil en Firestore.

### Opción B: manual

1. Crea el usuario en Firebase Console > Authentication.
2. Asigna la custom claim `rol: "maestro"` con Admin SDK.
3. En `/docentes`, pega el UID, completa los datos y guarda el perfil.

Para asignar cursos, abre **Configuración → Crear curso**, elige el colegio y selecciona el docente.

Ejemplo orientativo para asignar claims con Admin SDK:

```ts
await getAuth().setCustomUserClaims(uid, { rol: 'administrador' });
await getFirestore().doc(`usuarios/${uid}`).set({
  nombre: 'Administrador',
  correo,
  rol: 'administrador',
  colegios: [],
});
```

Después de cambiar custom claims, el usuario debe volver a iniciar sesión para renovar su token.

## Informes

La ruta `/informes` reúne los resultados del curso activo en tres vistas:

- **Centralizador:** notas por área y trimestre, promedio anual y ranking.
- **Resumen por estudiante:** promedio general, áreas aprobadas, porcentaje de asistencia, faltas, atrasos, licencias y llamadas de atención de cada estudiante.
- **Estadística:** distribución de estudiantes por estado y género.

El resumen por estudiante incluye una ficha individual con la tabla de notas, el consolidado de asistencia de todos los meses registrados y el historial de llamadas de atención. Desde la misma ficha, el administrador o el docente del curso puede registrar una llamada indicando fecha, motivo, gravedad y detalle.

Todos los informes disponen de **Vista previa**, **Descargar** (archivo HTML autocontenido listo para abrir o imprimir) e **Imprimir / Guardar PDF**. La vista previa permite cambiar la orientación de la hoja entre vertical y horizontal.

Las llamadas de atención se guardan en la subcolección `colegios/{colegioId}/cursos/{cursoId}/llamadasAtencion` y solo pueden leerlas o registrarlas el administrador y el docente asignado al curso. No se guardan datos disciplinarios fuera de esa subcolección.

## Recuperación de contraseña

El acceso permite enviar un enlace de restablecimiento desde `Recuperar contraseña`. Firebase Authentication muestra el código en el enlace y la aplicación pide la nueva contraseña en la ruta `/restablecer`.

Para que el enlace regrese a la aplicación, el dominio desde donde se publica (por ejemplo, `gestioneducativa-9f77f.web.app`) debe estar en **Firebase Console → Authentication → Settings → Authorized domains**. En desarrollo también debe estar autorizado `localhost`. Las plantillas de correo se personalizan en la misma sección de Authentication.

## Desarrollo y pruebas

```bash
npm install
npm start
npm test -- --watch=false
npm run build

npm --prefix functions install
npm --prefix functions run build
```

La aplicación inicia en `http://localhost:4200`. Sin sesión autenticada no se muestran datos. Las credenciales y los perfiles se administran en Firebase; no hay un usuario de demostración ni datos de menores de prueba.

## Seguridad y despliegue

- `authGuard` valida sesión y custom claim; `adminGuard` protege Configuración y Docentes.
- `firestore.rules` deniega por defecto, limita colegios/cursos por rol y evita que maestros escriban directamente evaluaciones.
- La creación de cuentas docentes puede hacerse con el script local `scripts/crear-docente.mjs` (Firebase Admin SDK) o manualmente en Firebase Console + registro de perfil en `/docentes`.
- La evaluación y asistencia se guardan en Firestore y son validadas por `firestore.rules` (asignación del docente, trimestre abierto y estructura esperada).
- La configuración, los roles y el estado de los trimestres se escriben solo por administradores.
- Las llamadas de atención solo son visibles para el administrador y el docente del curso; su creación se valida en `firestore.rules`.
- El escudo acepta PNG/JPG/WEBP, se reduce a 300 × 300 y no supera 150 KB.
- Las cabeceras de Hosting incluyen CSP, `X-Frame-Options` y `X-Content-Type-Options`.
- Antes de desplegar, revisa dependencias con `npm audit` y habilita App Check para las APIs correspondientes.

```bash
npm run build
firebase deploy --only firestore:rules,hosting
```

Firebase CLI necesita una cuenta con permisos sobre el proyecto. El archivo `.firebaserc` selecciona el proyecto, pero no contiene credenciales de despliegue. (Si en el futuro usas Cloud Functions, requieren plan Blaze).

Si modificas solo las reglas o la aplicación web, puedes desplegar únicamente esas partes:

```bash
firebase deploy --only firestore:rules,hosting
```
