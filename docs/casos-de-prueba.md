# ReCo Sizoo · Casos de prueba y trazabilidad

Documento de aseguramiento de calidad (QA) del prototipo. Relaciona cada requisito de la tesis
(RF = funcional, RNF = no funcional, CU = caso de uso) con las pruebas que lo verifican.

- **Pruebas automáticas** (`tests/api.test.js`): se ejecutan con `npm test`. Levantan el servidor real
  con una base SQLite temporal (no tocan los datos de ejemplo) y recorren la API.
- **Pruebas manuales**: las ejecuta una persona desde la interfaz; el estado indica cuáles ya se
  verificaron y cuáles quedan pendientes.

**Última ejecución automática:** 27 de 27 pruebas aprobadas (12/11/2026, Node 24, ~2 s).

## 1. Pruebas automáticas

| ID | Requisito | Caso de prueba | Resultado esperado | Estado |
| --- | --- | --- | --- | --- |
| CP-01 | CU06.1, RNF03 | Iniciar sesión con contraseña incorrecta | 401 con mensaje «Usuario o contraseña incorrectos» | Aprobada |
| CP-02 | RNF03 | Pedir un listado sin sesión | 401 | Aprobada |
| CP-03 | CU06.1, RF18 | Iniciar sesión con los 4 usuarios de prueba | Cada uno recibe su rol (Administrador, Administrativo, Veterinario, Inspector) | Aprobada |
| CP-04 | RF18 | Veterinario registra un ciudadano; Inspector asigna un turno | 403 en ambos casos | Aprobada |
| CP-05 | CU01.1, RF01 | Registrar un ciudadano con DNI repetido y con DNI de 3 dígitos | 409 (duplicado) y 400 (formato) | Aprobada |
| CP-06 | CU01.2, RF02 | Registrar mascota con peso de 500 kg, nacimiento futuro y nombre repetido del mismo tutor | 400, 400 y 409; el alta válida da 201 | Aprobada |
| CP-07 | CU01.2 | Microchip de 3 dígitos y microchip repetido | 400 y 409 | Aprobada |
| CP-08 | RF04 | Buscar mascotas por microchip y por DNI del tutor | Devuelve las mascotas que coinciden | Aprobada |
| CP-09 | CU02.1, RF05.3 | Turno para una mascota de 3 meses | 409 «edad mínima» | Aprobada |
| CP-10 | CU02.1 | Turno para una mascota ya castrada | 409 | Aprobada |
| CP-11 | CU02.1 | Turno un sábado, a las 15:00 y a las 08:10 | 400 en los tres casos (lunes a viernes, 07:00-13:00, cada 15 min) | Aprobada |
| CP-12 | CU02.1, RF05 | Asignar un turno válido | 201, estado «Programado», el cupo disponible baja en 1 | Aprobada |
| CP-13 | CU02.1, RF05.3 | Segundo turno para la misma mascota | 409 «ya tiene el turno» | Aprobada |
| CP-14 | CU02.1, RF05 | Pedir turno con el cupo diario de la sede agotado | 409 «cupos» | Aprobada |
| CP-15 | CU02.2, RF06 | Pasar un turno «Programado» directo a «Realizado» | 409 «Transición no permitida» | Aprobada |
| CP-16 | CU02.2 | Un Administrativo pasa un turno a «En Quirófano» | 403 | Aprobada |
| CP-17 | CU02.2 | Cancelar sin motivo y con motivo | 400 sin motivo; con motivo 200 y el cupo vuelve a quedar disponible | Aprobada |
| CP-18 | CU02.2, RF19 | Recorrer Programado → En Quirófano | El historial del turno muestra Solicitado, Programado y En Quirófano | Aprobada |
| CP-19 | CU02.3, RF07 | Cargar historia clínica con el turno sin estar «Realizado» | 409 | Aprobada |
| CP-20 | CU02.3 | Cargar historia con el turno «Realizado»: Administrador, Veterinario y repetición | 403 (no firma), 201 y 409 (única por turno) | Aprobada |
| CP-21 | CU02.3 | Horario de fin anterior al de inicio | 400 | Aprobada |
| CP-22 | CU03.2, CU03.3, RF10 | Enviar dos veces la misma dosis con el mismo `idLocal` | 201 y luego 200 con el mismo registro; una sola dosis guardada | Aprobada |
| CP-23 | CU03.2 | Registrar dosis en una campaña que no está «En curso» | 409 | Aprobada |
| CP-24 | RF11 | Emitir el carnet PDF como Administrativo, como Veterinario y con un id inexistente | PDF válido (`%PDF`), 403 y 404 | Aprobada |
| CP-25 | CU04.1 | Enviar un reclamo público con el campo trampa (honeypot) completo | 400 | Aprobada |
| CP-26 | CU05.2, RF17 | Exportar el reporte como Administrativo y como Administrador | 403; el Administrador recibe PDF y Excel válidos | Aprobada |
| CP-27 | RF19 | Consultar la auditoría | Registra altas y accesos fallidos con fecha, hora y usuario; solo el Administrador accede | Aprobada |

## 2. Pruebas manuales

| ID | Requisito | Procedimiento | Resultado esperado | Estado |
| --- | --- | --- | --- | --- |
| CM-01 | RNF01 | Instalar/abrir la app con conexión, apagar el servidor y recargar | La app abre y la pantalla de vacunación muestra la campaña guardada | Verificado en navegador (10/11/2026). Pendiente: repetir en un celular Android real |
| CM-02 | RF09, RF10 | En el celular, cortar la señal, registrar 2 dosis y volver a conectar | Las dosis quedan «pendientes», y al recuperar la conexión se sincronizan solas sin duplicarse | Pendiente |
| CM-03 | RF11 | Pulsar «Carnet» en una dosis registrada | Se descarga el PDF con el logo negro, datos del animal y tutor, y las dosis | Verificado (10/11/2026) |
| CM-04 | CU05.2 | Descargar el reporte epidemiológico en PDF | Cabecera con el logo azul y los totales de dosis y denuncias | Verificado (10/11/2026) |
| CM-05 | Usabilidad | Cambiar la cantidad de filas por página y pasar a la primera y última página de una tabla | Los contadores «Mostrando X–Y de N» y «Página P de T» son correctos | Verificado en Auditoría (10/11/2026). Pendiente en el resto de las tablas |
| CM-06 | RF16, CU05.1 | Abrir el Mapa de Calor Territorial | Se ven las denuncias y campañas georreferenciadas | Pendiente |
| CM-07 | RF14, CU04.3 | Como Inspector, adjuntar una foto y un audio a una denuncia | La evidencia queda en el caso; se rechaza el audio de más de 8 MB | Pendiente |
| CM-08 | CU04.1 | Cargar un reclamo en `/reclamos` desde dentro y desde fuera del ejido | Dentro se registra; fuera se rechaza | Pendiente |
| CM-09 | RF03, CU01.3 | Registrar un PPP con 1 a 3 fotos y vacuna vigente | Se registra; con vacuna vencida o sin fotos se rechaza | Pendiente |
| CM-10 | RNF02 | Medir con Lighthouse la carga de la pantalla principal | Menos de 3 segundos y contraste mínimo 4,5:1 en el texto | Pendiente |
| CM-11 | Accesibilidad | Recorrer los formularios solo con el teclado | El foco es visible y se puede completar y enviar cada formulario | Pendiente |
| CM-12 | Diseño adaptable | Abrir cada pantalla en un celular de 375 px de ancho | Sin desplazamiento horizontal de la página; botones de al menos 48 px | Pendiente |

## 3. Matriz de trazabilidad (requisito → pruebas)

| Requisito | Descripción resumida | Pruebas |
| --- | --- | --- |
| RF01 | Registrar y actualizar ciudadanos por DNI | CP-05 |
| RF02 | Alta de mascota vinculada al tutor | CP-06, CP-07 |
| RF03 | Empadronar PPP | CM-09 |
| RF04 | Buscar historial por microchip, nombre o DNI | CP-08 |
| RF05 | Agendar turnos validando cupos | CP-09 a CP-14 |
| RF06 | Transición de estados del turno | CP-15, CP-16, CP-17, CP-18 |
| RF07 | Evolución posoperatoria en la historia clínica | CP-19, CP-20, CP-21 |
| RF08 | Configurar campañas | Sin prueba automática (cubierta por CP-22 y CP-23 de forma indirecta) |
| RF09 | Registro offline en el dispositivo | CM-01, CM-02 |
| RF10 | Sincronización automática e idempotente | CP-22, CM-02 |
| RF11 | Carnet de vacunación | CP-24, CM-03 |
| RF12 | Ticket único por reclamo | CM-08 (CP-25 cubre solo la protección contra bots del portal) |
| RF13 | Asignar inspector | Sin prueba (pendiente) |
| RF14 | Evidencia multimedia | CM-07 |
| RF15 | Acta de infracción y estados del reclamo | Sin prueba (pendiente) |
| RF16 | Mapa de calor | CM-06 |
| RF17 | Exportar reportes | CP-26, CM-04 |
| RF18 | Perfiles y permisos por rol | CP-03, CP-04 y los chequeos de rol de CP-16, CP-20, CP-24, CP-26 |
| RF19 | Auditoría de operaciones | CP-18, CP-27 |
| RNF01 | PWA y trabajo offline | CM-01, CM-02 |
| RNF02 | Carga menor a 3 s y alto contraste | CM-10, CM-11 |
| RNF03 | Autenticación y niveles de privilegio | CP-01, CP-02, CP-03, CP-04 |
| RNF04 | Multimedia en la nube | No implementado: las fotos y audios se guardan en disco local (simplificación del prototipo) |

## 4. Cómo ejecutar

```bash
npm test          # pruebas automáticas (CP-01 a CP-27)
npm run lint      # análisis estático del código
```

Las pruebas manuales se ejecutan con `npm run dev` (o con la versión desplegada) usando los
usuarios de prueba del README. Para volver a los datos de ejemplo: `npm run db:reset`.

## 5. Registro de defectos

Los defectos se registran como tarjeta de tipo *Error* en el tablero del proyecto con: pasos para
reproducirlo, resultado esperado y resultado obtenido. Hasta la fecha, las pruebas automáticas no
detectaron defectos en las reglas de negocio cubiertas.
