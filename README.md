# Registro Pedagógico Web

Aplicación para gestionar colegios, cursos, materias, docentes, estudiantes, asistencia, evaluación y el **Registro pedagógico oficial** con Angular, TypeScript, Bootstrap 5 y Firebase (plan Spark, sin Cloud Functions). La interfaz está en español.

## Arquitectura

```text
src/app/
├── core/
│   ├── auth/                 # sesión Firebase y lectura del rol desde usuarios/{uid}
│   ├── guards/               # rutas autenticadas, por rol y por menú asignado
│   ├── services/             # Firebase, Firestore, colegio/curso/materia activos
│   └── utils/                # roles, rutas del menú, cursos y currículo por defecto
├── features/
│   ├── auth/                 # ingreso y recuperación de contraseña
│   ├── colegios/             # alta, selección y eliminación de unidades educativas
│   ├── seleccion-colegio/    # primera pantalla del director
│   ├── seleccion-curso/      # primera pantalla del docente (curso + materia)
│   ├── docentes/             # alta de usuarios, asignación de cursos/materias y rutas
│   ├── materias/             # alta y edición de materias (solo administrador)
│   ├── registro-oficial/     # registro pedagógico de 10 pestañas y cálculos
│   ├── actividades/          # publicación de enlaces y actividades por curso/materia
│   ├── perfil/               # datos del usuario y contextos activos
│   ├── dashboard/            # panel y estado de trimestres
│   ├── estudiantes/          # lista, alta, edición y retiro
│   ├── asistencia/           # marcas mensuales
│   ├── evaluacion/           # criterios y notas por área/trimestre
│   ├── informes/             # centralizador, resumen por estudiante y estadística
│   └── configuracion/        # cursos, dimensiones y bloqueos
├── layout/                   # navegación condicional según rol y selección
└── models/                   # tipos de dominio

firestore.rules               # autorización por rol, colegio, curso y asignación
scripts/                      # utilidades opcionales con Admin SDK
```

## Roles y acceso (sin Blaze)

Los roles viven en `usuarios/{uid}.rol` y se gestionan desde la propia aplicación:

- **administrador**: acceso total; primero elige el colegio y luego ve el menú completo.
- **director**: toda la información de su unidad educativa; primero elige su colegio.
- **docente**: solo los cursos y materias asignados; primero elige el curso y la materia, y luego ve `estudiantes`, `evaluacion`, `asistencia`, `informes`, `reportes`, `registro` y `actividades` (rutas editables al crear/editar al docente).

`AuthService.obtenerRol` prioriza el documento de perfil sobre una eventual custom claim (`rol`), y normaliza valores antiguos (`maestro` → `docente`, `Director` → `director`). No se requieren Cloud Functions ni custom claims para operar.

## Currículo por defecto al crear un colegio

Al crear una unidad educativa se guardan en Firestore los **4 campos curriculares** y las **áreas** del nivel elegido, y se crean (sin duplicados) las **materias oficiales** en la colección `materias`:

- **Primaria** (9 materias): Cosmos y Pensamiento → *Valores, Espiritualidades y Religiones*; Comunidad y Sociedad → *Comunicación y Lenguajes* (lectura, escritura y apoyos según grado/material), *Artes Plásticas y Visuales*, *Educación Musical*, *Educación Física y Deportes*, *Ciencias Sociales*; Vida, Tierra y Territorio → *Ciencias Naturales*; Ciencia, Tecnología y Producción → *Matemática*, *Técnica Tecnológica*.
- **Secundaria** (14 materias): *Cosmovisiones, Filosofía y Psicología*, *Valores, Espiritualidad y Religiones*, *Comunicación y Lenguajes: Lengua Castellana y Lengua Originaria*, *Lengua Extranjera (inglés)*, *Ciencias Sociales*, *Educación Física y Deportes*, *Educación Musical*, *Artes Plásticas y Visuales*, *Ciencias Naturales: Biología – Geografía*, *Ciencias Naturales: Física*, *Ciencias Naturales: Química*, *Matemática*, *Técnica Tecnológica General* y *Técnica Tecnológica*.

Esas áreas se aplican por defecto a los cursos creados para el colegio y aparecen en el formulario de materias y en la cabecera del registro oficial. Los cursos por defecto van de **1 A, 1 B hasta 6 A y 6 B**.

## Registro pedagógico oficial

La ruta `/registro-oficial` aparece en el menú recién después de seleccionar el curso. Respeta las 10 pestañas en orden (*Filiación, Asist. 1º T., Reg. 1º T., Asist. 2º T., Reg. 2º T., Asist. 3º T., Reg. 3º T., Cent. trim., Cent. anual, Estadísticas*), celdas combinadas y encabezados verticales/horizontales del formato de referencia (`formato/`, solo lectura). Calcula automáticamente asistencia (Ser), Saber, Hacer, Autoevaluación, promedio trimestral, situación (≥51 PROMOVIDO), promedio anual, observaciones, temas avanzados y estadísticas. Los datos se guardan en `colegios/{colegioId}/cursos/{cursoId}/registroOficial/datos` protegidos por `firestore.rules`.

## Desarrollo y despliegue

```bash
npm install
npm start
npm test -- --watch=false
npm run build
firebase deploy --only firestore:rules,hosting
```

La aplicación inicia en `http://localhost:4200`. No hay datos ni usuarios de demostración: el primer administrador se crea en Firebase Authentication y se le asigna `usuarios/{uid}` con `rol: 'administrador'` y `colegios: []`; desde la app se crean colegios, cursos, materias y demás usuarios.

La eliminación de docentes se hace desde `/docentes` (borra el perfil y revoca el acceso con `firestore.rules`). La cuenta de Authentication se elimina en Firebase Console o, opcionalmente, con `scripts/eliminar-docente.mjs` usando Admin SDK.
