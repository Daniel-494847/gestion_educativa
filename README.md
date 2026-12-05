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

Completa `appCheckSiteKey` en ese archivo con la clave de sitio de reCAPTCHA v3 registrada en Firebase App Check. Las callable functions rechazan solicitudes sin un token válido de App Check. Habilita también la aplicación web y aplica la obligatoriedad de App Check para Firestore y Cloud Functions en Firebase Console antes del despliegue.

## Preparar usuarios y datos

1. Crea la primera cuenta de administrador en Firebase Authentication y asígnale la custom claim `rol: "administrador"` con Firebase Admin SDK. La contraseña nunca se guarda en Firestore.
2. Crea el perfil `usuarios/{uid}` del administrador con `nombre`, `correo`, `rol` y `colegios`. El `rol` de este documento es informativo; la autorización utiliza la custom claim.
3. Ingresa como administrador, crea los colegios indicando si son de nivel **Primaria** o **Secundaria**, y sus cursos.
4. Crea las cuentas de los docentes desde **Docentes**. La aplicación crea el usuario en Authentication, asigna la custom claim `rol: "maestro"` y guarda su perfil con los colegios permitidos.
5. En Configuración, al crear un curso, selecciona el colegio y el **docente asignado**. Un docente puede tener varios cursos o grados.
6. Agrega estudiantes. Los documentos RUDE y C.I. se guardan como texto.

Las cuentas docentes se crean mediante la Cloud Function `crearDocente`; el SDK del cliente de Firebase no permite crear usuarios sin cerrar la sesión del administrador. Si falla la creación del perfil, la función elimina el usuario de Authentication para no dejar cuentas incompletas.

El docente verá sus datos y únicamente los cursos asignados en **Mi perfil**. La selección de curso del panel se alimenta de esa lista y Firestore valida la asignación (`maestroUid`) en cada lectura y escritura.

## Docentes

La ruta `/docentes` está protegida con `adminGuard` y solo aparece en la navegación del administrador. Desde allí se puede:

- Crear una cuenta con nombre, correo de acceso, contraseña y confirmación.
- Elegir uno o varios colegios permitidos para el docente.
- Consultar los docentes registrados, sus colegios y sus cursos asignados.
- Copiar el UID generado automáticamente por Firebase.

La contraseña se envía a la función y se usa únicamente al crear la cuenta en Firebase Authentication; no se almacena en Firestore. Compártela con el docente por un medio seguro.

Para asignar cursos, abre **Configuración → Crear curso**, elige el colegio y selecciona el docente en la lista. Solo aparecen los docentes que tienen acceso a ese colegio.

Ejemplo orientativo para un entorno que ya inicializó Firebase Admin SDK:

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
- `crearDocente` exige custom claim de administrador, valida los datos, verifica que los colegios existan y elimina el usuario de Authentication si falla la creación del perfil.
- Las callable functions validan todas las notas y marcas de asistencia, comprueban asignación y trimestre abierto, y guardan el valor anterior en una auditoría dentro de una transacción.
- La configuración, los roles y el estado de los trimestres se escriben solo por administradores.
- Las llamadas de atención solo son visibles para el administrador y el docente del curso; su creación se valida en `firestore.rules`.
- El escudo acepta PNG/JPG/WEBP, se reduce a 300 × 300 y no supera 150 KB.
- Las cabeceras de Hosting incluyen CSP, `X-Frame-Options` y `X-Content-Type-Options`.
- Antes de desplegar, revisa dependencias con `npm audit` y habilita App Check para las APIs correspondientes.

```bash
npm --prefix functions run build
firebase deploy --only firestore:rules,functions,hosting
```

Las Cloud Functions requieren el plan Blaze de Firebase. Firebase CLI necesita una cuenta con permisos sobre el proyecto. El archivo `.firebaserc` selecciona el proyecto, pero no contiene credenciales de despliegue.

Si modificas solo las reglas o la aplicación web, puedes desplegar únicamente esas partes:

```bash
firebase deploy --only firestore:rules,hosting
```
