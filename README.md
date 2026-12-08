# ReCo Sizoo · Sistema de Gestión de Zoonosis

Aplicación web para el **Área de Zoonosis de la Municipalidad de Colonia Caroya (Córdoba, Argentina)**. Está pensada para reemplazar planillas y papeles con un sistema único que gestione ciudadanos y mascotas, turnos de castración, historias clínicas, campañas de vacunación y denuncias vecinales.

Proyecto de tesis de la carrera de Analista de Sistemas de Computación (IES Siglo 21). Desarrollado de punta a punta: análisis y documentación, base de datos, API, interfaz y pruebas.

**Demo online:** https://reco-sizoo-prototipo-clinica.onrender.com (usuarios de prueba más abajo; la primera carga puede tardar un poco).

![Agenda de turnos](docs/capturas/04-agenda-turnos.jpg)

## Qué resuelve

| Área | Qué puede hacer el sistema |
| --- | --- |
| **Padrón** | Registrar ciudadanos, mascotas y perros potencialmente peligrosos (PPP) con fotos, con validaciones de DNI, microchip y vacunación vigente. |
| **Gestión clínica** | Asignar turnos de castración con cupos por día, seguir el estado de la cirugía y cargar la historia clínica firmada por el veterinario. |
| **Campañas** | Configurar campañas de vacunación y registrar dosis en terreno **sin conexión**, con sincronización automática al volver el internet. |
| **Denuncias** | Portal público (sin login) para que los vecinos carguen reclamos con geolocalización; asignación de inspectores, evidencia en fotos y audio, y acta de infracción. |
| **Reportes** | Mapa de calor territorial de denuncias y campañas, reporte epidemiológico exportable a **Excel y PDF**, y carnet de vacunación en PDF. |
| **Seguridad** | Inicio de sesión con roles y permisos, y registro de auditoría de todas las operaciones de escritura. |

## Destacados técnicos

- **Roles y permisos por rol** (Administrador, Administrativo, Veterinario, Inspector). Cada inspector solo ve los casos que tiene asignados.
- **Contraseñas con hash `scrypt` y salt**, nunca en texto plano.
- **Modo offline** (PWA + cola en `localStorage`): la sincronización es **idempotente**, un registro nunca se duplica aunque se reenvíe.
- **Validaciones repetidas en el servidor**, no solo en la interfaz.
- **Transacciones** en todas las operaciones de escritura (`BEGIN … COMMIT/ROLLBACK`).
- **Portal público protegido** contra abuso: honeypot anti-bots y límite de envíos por IP.
- **27 pruebas automáticas** de la API sobre una base de datos aparte, con matriz de trazabilidad en [`docs/casos-de-prueba.md`](docs/casos-de-prueba.md).

## Tecnologías

| Capa | Tecnología |
| --- | --- |
| Frontend | React 19, Vite, Tailwind CSS, Leaflet (mapas) |
| Backend | Node.js, Express 5 (API REST) |
| Base de datos | PostgreSQL (driver `pg`) |
| Reportes | ExcelJS, PDFKit |
| Calidad | ESLint, test runner nativo de Node |

## Capturas

| | |
| --- | --- |
| ![Inicio](docs/capturas/02-inicio.jpg) | ![Cupos de turnos](docs/capturas/03-nuevo-turno-cupos.jpg) |
| ![Historia clínica](docs/capturas/08-historia-clinica.jpg) | ![Vacunación sin conexión](docs/capturas/10-vacunacion-sin-conexion.jpg) |
| ![Portal público de reclamos](docs/capturas/12-reclamo-portal-publico.jpg) | ![Seguimiento de denuncia](docs/capturas/16-denuncia-seguimiento.jpg) |

## Documentación de diseño

Casos de uso, modelo de datos y arquitectura en [`docs/diagramas/`](docs/diagramas/).

## Cómo ejecutarlo

Requiere **Node.js 24+** y **PostgreSQL**.

1. Crear el usuario y las bases (una sola vez):

   ```bash
   psql -U postgres -c "CREATE ROLE reco_tesis WITH LOGIN PASSWORD 'reco_tesis_dev';"
   psql -U postgres -c "CREATE DATABASE reco_sizoo_tesis OWNER reco_tesis;"
   psql -U postgres -c "CREATE DATABASE reco_sizoo_tesis_test OWNER reco_tesis;"
   ```

2. Instalar y levantar:

   ```bash
   npm install
   npm run dev
   ```

3. Abrir http://localhost:5173. Si la base está vacía, se cargan datos de ejemplo al arrancar.

Otros comandos: `npm test` (pruebas), `npm run db:reset` (volver a los datos de ejemplo), `npm run build && npm start` (producción en un solo puerto). Las variables de entorno opcionales están en [`.env.example`](.env.example).

## Usuarios de demostración

Datos de ejemplo para probar el sistema, no son credenciales reales.

| Usuario | Contraseña | Rol |
| --- | --- | --- |
| `admin` | `admin123` | Administrador |
| `mesa` | `mesa123` | Administrativo |
| `lbustos` | `vet123` | Veterinario |
| `mrodriguez` | `insp123` | Inspector |

El portal público de reclamos no necesita login: http://localhost:5173/reclamos

## Estado y próximos pasos

Prototipo funcional, con la migración a PostgreSQL ya hecha. Pendientes: sesión persistente con vencimiento, almacenamiento de evidencia en la nube, y un bot de WhatsApp y lectores RFID.

## Autores

- **Hedda Regina Conci** - [github.com/HeddaRC](https://github.com/HeddaRC)
- **Martino Recio** - participó en el proyecto
