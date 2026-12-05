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
│   ├── auth/                 # ingreso
│   ├── dashboard/            # panel y estado de trimestres
│   ├── estudiantes/          # lista, alta, edición y retiro
│   ├── asistencia/           # marcas mensuales
│   ├── evaluacion/           # criterios y notas por área/trimestre
│   ├── informes/             # centralizador, ranking y estadística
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

1. Crea las cuentas en Firebase Authentication. La contraseña nunca se guarda en Firestore.
2. Desde un entorno administrativo confiable, asigna custom claims `rol: "administrador"` o `rol: "maestro"` con Firebase Admin SDK. No asignes roles desde el cliente.
3. Crea el perfil `usuarios/{uid}` con `nombre`, `correo`, `rol` y los IDs de colegios permitidos. El `rol` de este documento es informativo; la autorización utiliza la custom claim.
4. Ingresa como administrador, crea colegios y cursos, y asigna el UID Firebase del maestro.
5. Agrega estudiantes. Los documentos RUDE y C.I. se guardan como texto.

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

- `authGuard` valida sesión y custom claim; `adminGuard` protege Configuración.
- `firestore.rules` deniega por defecto, limita colegios/cursos por rol y evita que maestros escriban directamente evaluaciones.
- Las callable functions validan todas las notas y marcas de asistencia, comprueban asignación y trimestre abierto, y guardan el valor anterior en una auditoría dentro de una transacción.
- La configuración, los roles y el estado de los trimestres se escriben solo por administradores.
- El escudo acepta PNG/JPG/WEBP, se reduce a 300 × 300 y no supera 150 KB.
- Las cabeceras de Hosting incluyen CSP, `X-Frame-Options` y `X-Content-Type-Options`.
- Antes de desplegar, revisa dependencias con `npm audit` y habilita App Check para las APIs correspondientes.

```bash
firebase deploy --only firestore:rules,functions,hosting
```

Firebase CLI necesita una cuenta con permisos sobre el proyecto. El archivo `.firebaserc` selecciona el proyecto, pero no contiene credenciales de despliegue.
