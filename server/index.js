// API REST del sistema ReCo Sizoo — Paquete CU02: Gestión Clínica
import express from 'express'
import ExcelJS from 'exceljs'
import { randomUUID } from 'node:crypto'
import { existsSync, mkdirSync, rmSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import PDFDocument from 'pdfkit'
import { cerrarSesion, crearSesion, hashPassword, requiereRol, requiereSesion, verificarPassword } from './auth.js'
import { ESTADOS, ESTADOS_ACTIVOS, ESTADOS_CON_CUPO, UPLOADS_PATH, abrirBase, ahora, fechaISO, transaccion } from './db.js'

const db = await abrirBase()
const app = express()
app.use(express.json({ limit: '10mb' })) // admite hasta 3 fotos de 2 MB en base64

const PUERTO = process.env.PORT || 3001
const ADMIN = 'Administrador'
const ADMINISTRATIVO = 'Administrativo'
const VETERINARIO = 'Veterinario'
const INSPECTOR = 'Inspector'
const ROLES_VALIDOS = [ADMIN, ADMINISTRATIVO, VETERINARIO, INSPECTOR]

const TIPOS_INTERVENCION = ['Ovariohisterectomía (OVH)', 'Orquiectomía', 'Otra']
const VACUNAS_DISPONIBLES = ['Antirrábica', 'Quíntuple', 'Triple Felina']
const ESTADOS_CAMPANIA = ['Planificada', 'En curso', 'Finalizada', 'Cancelada']
const TRANSICIONES_CAMPANIA = { Planificada: ['En curso', 'Cancelada'], 'En curso': ['Finalizada', 'Cancelada'], Finalizada: [], Cancelada: [] }

const CANALES_DENUNCIA = ['Bot WhatsApp', 'Mesa de Entradas', 'Portal Web']
const MOTIVOS_DENUNCIA = ['Maltrato animal', 'Perros sueltos en la vía pública', 'Otro']
const ESTADOS_DENUNCIA = ['Pendiente', 'Notificado', 'Cerrado']
const TRANSICIONES_DENUNCIA = { Pendiente: ['Notificado', 'Cerrado'], Notificado: ['Cerrado'], Cerrado: [] }

// Ejido de Colonia Caroya (bounding box real, tomado de OpenStreetMap/Nominatim, con un margen de
// ~2 km para tolerar la precisión del GPS del celular cerca del límite administrativo)
const EJIDO_COLONIA_CAROYA = { sur: -31.14, norte: -30.96, oeste: -64.18, este: -63.95 }
const dentroDeColoniaCaroya = (lat, lng) => lat >= EJIDO_COLONIA_CAROYA.sur && lat <= EJIDO_COLONIA_CAROYA.norte && lng >= EJIDO_COLONIA_CAROYA.oeste && lng <= EJIDO_COLONIA_CAROYA.este

// RF12 (Portal Web): límite simple de envíos por IP para el formulario público, sin autenticación
const enviosPublicosPorIp = new Map()
function limitePublicoExcedido(ip) {
  const ahoraMs = Date.now()
  const ventana = 10 * 60 * 1000
  const previos = (enviosPublicosPorIp.get(ip) ?? []).filter((t) => ahoraMs - t < ventana)
  previos.push(ahoraMs)
  enviosPublicosPorIp.set(ip, previos)
  return previos.length > 3
}

// Errores de validación de negocio: se informan al usuario con el mensaje tal cual
class ErrorNegocio extends Error {
  constructor(mensaje, status = 400) {
    super(mensaje)
    this.status = status
  }
}
const fallar = (mensaje, status) => {
  throw new ErrorNegocio(mensaje, status)
}

const enLista = (lista) => lista.map(() => '?').join(', ')

async function auditar(usuario, accion, entidad, idEntidad, detalle) {
  await db.prepare('INSERT INTO auditoria (fecha_hora, usuario, accion, entidad, id_entidad, detalle) VALUES (?, ?, ?, ?, ?, ?)').run(
    ahora(),
    usuario,
    accion,
    entidad,
    idEntidad,
    detalle,
  )
}

async function registrarCambioEstado(idTurno, anterior, nuevo, usuario, motivo = null) {
  await db.prepare(
    'INSERT INTO historial_estado (id_turno, estado_anterior, estado_nuevo, fecha_hora_cambio, usuario, motivo) VALUES (?, ?, ?, ?, ?, ?)',
  ).run(idTurno, anterior, nuevo, ahora(), usuario, motivo)
}

// Edad en meses cumplidos a una fecha dada
function edadEnMeses(nacimiento, fecha) {
  const [an, mn, dn] = nacimiento.split('-').map(Number)
  const [af, mf, df] = fecha.split('-').map(Number)
  return (af - an) * 12 + (mf - mn) - (df < dn ? 1 : 0)
}

const SEXOS = { M: 'Macho', H: 'Hembra' }

function mascotaDTO(m, fechaReferencia = fechaISO()) {
  return {
    id: m.id_mascota,
    nombre: m.nombre,
    especie: m.especie,
    sexo: SEXOS[m.sexo],
    peso: m.peso,
    microchip: m.microchip,
    fechaNacimiento: m.fecha_nacimiento,
    edadMeses: edadEnMeses(m.fecha_nacimiento, fechaReferencia),
    castrado: Boolean(m.castrado),
  }
}

const SELECT_TURNO = `
  SELECT t.*, m.*, c.dni, c.nombre AS tutor_nombre, c.telefono, s.id_sede, s.nombre AS sede,
         m.nombre AS nombre, ev.id_evolucion
  FROM turno_cirugia t
  JOIN mascota m          ON m.id_mascota = t.id_mascota
  JOIN ciudadano c        ON c.id_ciudadano = m.id_ciudadano
  JOIN agenda_cupos a     ON a.id_agenda = t.id_agenda
  JOIN sede_quirofano s   ON s.id_sede = a.id_sede
  LEFT JOIN evolucion_posoperatoria ev ON ev.id_turno = t.id_turno`

function turnoDTO(r) {
  const [fecha, hora] = r.fecha_hora.split(' ')
  return {
    numero: r.id_turno,
    fecha,
    hora,
    estado: r.estado,
    sede: r.sede,
    observaciones: r.observaciones_pre ?? '',
    motivoCancelacion: r.motivo_cancelacion,
    tieneHistoria: Boolean(r.id_evolucion),
    tutor: { dni: r.dni, nombre: r.tutor_nombre, telefono: r.telefono },
    mascota: mascotaDTO(r),
  }
}

async function buscarTurno(id) {
  const fila = await db.prepare(`${SELECT_TURNO} WHERE t.id_turno = ?`).get(Number(id))
  if (!fila) fallar('El turno solicitado no existe.', 404)
  return fila
}

const api = express.Router()

// ---------- CU06.1 Iniciar sesión ----------
api.post('/login', async (req, res) => {
  const { usuario, password } = req.body ?? {}
  if (!usuario?.trim() || !password) fallar('Ingrese usuario y contraseña.')
  const u = await db.prepare('SELECT * FROM usuario WHERE usuario = ? AND activo = 1').get(usuario.trim().toLowerCase())
  if (!u || !verificarPassword(password, u.password_hash, u.password_salt)) {
    await auditar(usuario.trim(), 'LOGIN FALLIDO', 'usuario', null, 'Usuario o contraseña incorrectos')
    fallar('Usuario o contraseña incorrectos.', 401)
  }
  const vet = u.id_veterinario && (await db.prepare('SELECT * FROM veterinario WHERE id_veterinario = ?').get(u.id_veterinario))
  const datos = {
    id: u.id_usuario,
    usuario: u.usuario,
    nombre: u.nombre,
    rol: u.rol,
    idVeterinario: u.id_veterinario,
    matricula: vet?.matricula ?? null,
  }
  await auditar(u.usuario, 'LOGIN', 'usuario', u.id_usuario, `Inicio de sesión (${u.rol})`)
  res.json({ token: crearSesion(datos), usuario: datos })
})

// CU04.1 (Portal Web): formulario público para que el vecino cargue el reclamo sin iniciar sesión.
// Exige la geolocalización del dispositivo y valida que caiga dentro del ejido de Colonia Caroya;
// incluye un honeypot y un límite de envíos por IP como protección básica contra spam.
api.post('/reclamos-publicos', async (req, res) => {
  if (String(req.body?.sitioWeb ?? '').trim()) fallar('No se pudo procesar la solicitud.')
  if (limitePublicoExcedido(req.ip)) fallar('Se alcanzó el límite de reclamos permitidos desde esta conexión. Intente nuevamente en unos minutos.', 429)

  const datos = validarDenuncia({ ...req.body, canal: 'Portal Web' })
  const lat = Number(req.body?.latitud)
  const lng = Number(req.body?.longitud)
  if (!Number.isFinite(lat) || !Number.isFinite(lng)) fallar('Debe compartir su ubicación para registrar el reclamo.')
  if (!dentroDeColoniaCaroya(lat, lng)) fallar('La ubicación indicada no está dentro del ejido de Colonia Caroya.')

  const id = await registrarDenuncia(datos, { latitud: lat, longitud: lng, usuarioAlta: 'Portal Web (ciudadano)' })
  res.status(201).json({ id })
})

api.use(requiereSesion)

api.post('/logout', async (req, res) => {
  cerrarSesion(req.token)
  await auditar(req.usuario.usuario, 'LOGOUT', 'usuario', req.usuario.id, 'Cierre de sesión')
  res.json({ ok: true })
})

api.get('/me', (req, res) => res.json(req.usuario))

api.get('/catalogos', async (req, res) => {
  res.json({
    sedes: await db.prepare('SELECT id_sede AS id, nombre, tipo, cupo_diario AS "cupoDiario" FROM sede_quirofano ORDER BY id_sede').all(),
    insumos: await db.prepare('SELECT id_insumo AS id, nombre, tipo FROM insumo ORDER BY id_insumo').all(),
    tiposIntervencion: TIPOS_INTERVENCION,
    veterinarios: await db.prepare('SELECT id_veterinario AS id, nombre, matricula FROM veterinario ORDER BY nombre').all(),
    vacunas: VACUNAS_DISPONIBLES,
    inspectores: await db.prepare("SELECT id_usuario AS id, nombre FROM usuario WHERE rol = 'Inspector' AND activo = 1 ORDER BY nombre").all(),
    canalesDenuncia: CANALES_DENUNCIA,
    motivosDenuncia: MOTIVOS_DENUNCIA,
    personalCampania: await db.prepare("SELECT id_usuario AS id, nombre, rol FROM usuario WHERE rol IN ('Veterinario', 'Administrativo') AND activo = 1 ORDER BY nombre").all(),
  })
})

// ---------- CU01 Gestión de Padrón ----------

const RE_NOMBRE = /^[A-Za-zÁÉÍÓÚÜÑáéíóúüñ' .-]+$/

function validarCiudadano({ nombre, telefono, domicilio }) {
  const n = String(nombre ?? '').trim()
  if (n.length < 3 || n.length > 80 || !RE_NOMBRE.test(n)) fallar('Ingrese el nombre y apellido (solo letras, entre 3 y 80 caracteres).')
  const t = String(telefono ?? '').trim()
  if (!/^[\d\s()+-]{6,20}$/.test(t) || (t.match(/\d/g) ?? []).length < 6) fallar('Ingrese un teléfono válido (al menos 6 dígitos).')
  const d = String(domicilio ?? '').trim()
  if (d.length < 3 || d.length > 100) fallar('Ingrese el domicilio (entre 3 y 100 caracteres).')
  return { nombre: n, telefono: t, domicilio: d }
}

// Padrón de ciudadanos con búsqueda por DNI o nombre
api.get('/ciudadanos', async (req, res) => {
  const texto = `%${String(req.query.q ?? '').trim()}%`
  res.json(
    await db
      .prepare(
        `SELECT c.dni, c.nombre, c.telefono, c.domicilio, COUNT(m.id_mascota) AS "cantidadMascotas"
         FROM ciudadano c LEFT JOIN mascota m ON m.id_ciudadano = c.id_ciudadano
         WHERE c.dni ILIKE ? OR c.nombre ILIKE ? GROUP BY c.id_ciudadano ORDER BY c.nombre LIMIT 100`,
      )
      .all(texto, texto),
  )
})

// CU01.1 Registrar Ciudadano (RF01: el DNI es el identificador único)
api.post('/ciudadanos', requiereRol(ADMIN, ADMINISTRATIVO), async (req, res) => {
  const dni = String(req.body?.dni ?? '').replace(/\D/g, '')
  if (!/^\d{7,8}$/.test(dni)) fallar('El DNI debe tener 7 u 8 dígitos.')
  const datos = validarCiudadano(req.body ?? {})
  const existente = await db.prepare('SELECT nombre FROM ciudadano WHERE dni = ?').get(dni)
  if (existente) fallar(`El DNI ${dni} ya está registrado a nombre de ${existente.nombre}.`, 409)
  await transaccion(async () => {
    const r = await db
      .prepare('INSERT INTO ciudadano (dni, nombre, telefono, domicilio) VALUES (?, ?, ?, ?) RETURNING id_ciudadano AS id')
      .run(dni, datos.nombre, datos.telefono, datos.domicilio)
    await auditar(req.usuario.usuario, 'ALTA', 'ciudadano', r.lastInsertRowid, `${datos.nombre} (DNI ${dni})`)
  })
  res.status(201).json({ dni, ...datos })
})

// RF01: actualización de datos del ciudadano (el DNI no se modifica)
api.put('/ciudadanos/:dni', requiereRol(ADMIN, ADMINISTRATIVO), async (req, res) => {
  const c = await db.prepare('SELECT * FROM ciudadano WHERE dni = ?').get(req.params.dni)
  if (!c) fallar('El ciudadano no existe.', 404)
  const datos = validarCiudadano(req.body ?? {})
  await transaccion(async () => {
    await db.prepare('UPDATE ciudadano SET nombre = ?, telefono = ?, domicilio = ? WHERE id_ciudadano = ?').run(
      datos.nombre,
      datos.telefono,
      datos.domicilio,
      c.id_ciudadano,
    )
    const cambios = ['nombre', 'telefono', 'domicilio'].filter((k) => c[k] !== datos[k])
    await auditar(req.usuario.usuario, 'MODIFICACIÓN', 'ciudadano', c.id_ciudadano, `DNI ${c.dni}: ${cambios.join(', ') || 'sin cambios'}`)
  })
  res.json({ dni: c.dni, ...datos })
})

async function validarMicrochip(microchip, idMascotaPropia = null) {
  if (!/^\d{15}$/.test(microchip)) fallar('El microchip debe tener exactamente 15 dígitos (norma ISO 11784).')
  const otro = await db.prepare('SELECT nombre FROM mascota WHERE microchip = ? AND id_mascota IS DISTINCT FROM ?').get(microchip, idMascotaPropia)
  if (otro) fallar(`El microchip ${microchip} ya está asignado a otra mascota (${otro.nombre}).`, 409)
}

// Listado general de mascotas (todas, buscables por mascota, microchip o tutor) — apoya CU01.2 y RF04
api.get('/mascotas', async (req, res) => {
  const texto = `%${String(req.query.q ?? '').trim()}%`
  const filas = await db
    .prepare(
      `SELECT m.*, c.dni, c.nombre AS tutor_nombre
       FROM mascota m JOIN ciudadano c ON c.id_ciudadano = m.id_ciudadano
       WHERE m.nombre ILIKE ? OR m.microchip ILIKE ? OR c.nombre ILIKE ? OR c.dni ILIKE ?
       ORDER BY c.nombre, m.nombre LIMIT 100`,
    )
    .all(texto, texto, texto, texto)
  const activo = db.prepare(`SELECT id_turno, estado FROM turno_cirugia WHERE id_mascota = ? AND estado IN (${enLista(ESTADOS_ACTIVOS)})`)
  const esPPP = db.prepare('SELECT 1 FROM ppp WHERE id_mascota = ?')
  res.json(
    await Promise.all(
      filas.map(async (m) => {
        const turno = await activo.get(m.id_mascota, ...ESTADOS_ACTIVOS)
        return {
          ...mascotaDTO(m),
          tutor: { dni: m.dni, nombre: m.tutor_nombre },
          turnoActivo: turno ? { numero: turno.id_turno, estado: turno.estado } : null,
          esPPP: Boolean(await esPPP.get(m.id_mascota)),
        }
      }),
    ),
  )
})

// CU01.2 Registrar Mascota (RF02: vinculada al registro de su tutor)
api.post('/mascotas', requiereRol(ADMIN, ADMINISTRATIVO), async (req, res) => {
  const { dni, nombre, especie, sexo, fechaNacimiento, peso, microchip = '', castrado = false } = req.body ?? {}
  const c = await db.prepare('SELECT * FROM ciudadano WHERE dni = ?').get(String(dni ?? ''))
  if (!c) fallar('Primero busque un tutor registrado en el padrón.', 404)
  const n = String(nombre ?? '').trim()
  if (n.length < 2 || n.length > 40 || !RE_NOMBRE.test(n)) fallar('Ingrese el nombre de la mascota (solo letras, entre 2 y 40 caracteres).')
  if (!['Canino', 'Felino'].includes(especie)) fallar('Seleccione la especie.')
  if (!['M', 'H'].includes(sexo)) fallar('Seleccione el sexo.')
  if (!/^\d{4}-\d{2}-\d{2}$/.test(fechaNacimiento ?? '')) fallar('Ingrese la fecha de nacimiento.')
  if (fechaNacimiento > fechaISO()) fallar('La fecha de nacimiento no puede ser futura.')
  if (edadEnMeses(fechaNacimiento, fechaISO()) > 30 * 12) fallar('La fecha de nacimiento no es válida (más de 30 años).')
  const kg = Number(peso)
  if (!Number.isFinite(kg) || kg <= 0 || kg > 100) fallar('Ingrese un peso válido (entre 0,1 y 100 kg).')
  const chip = String(microchip).replace(/\s/g, '')
  if (chip) await validarMicrochip(chip)
  const repetida = await db
    .prepare('SELECT 1 FROM mascota WHERE id_ciudadano = ? AND lower(nombre) = lower(?) AND especie = ?')
    .get(c.id_ciudadano, n, especie)
  if (repetida) fallar(`${c.nombre} ya tiene registrada una mascota ${especie.toLowerCase()} llamada ${n}.`, 409)

  const id = await transaccion(async () => {
    const r = await db
      .prepare(
        `INSERT INTO mascota (id_ciudadano, nombre, especie, sexo, fecha_nacimiento, peso, microchip, castrado)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?) RETURNING id_mascota AS id`,
      )
      .run(c.id_ciudadano, n, especie, sexo, fechaNacimiento, kg, chip || null, castrado ? 1 : 0)
    await auditar(req.usuario.usuario, 'ALTA', 'mascota', r.lastInsertRowid, `${n} (${especie}) de ${c.nombre}`)
    return r.lastInsertRowid
  })
  res.status(201).json(mascotaDTO(await db.prepare('SELECT * FROM mascota WHERE id_mascota = ?').get(id)))
})

// RF02: actualización de datos de la mascota (ej. agregar el microchip luego del alta inicial)
api.put('/mascotas/:id', requiereRol(ADMIN, ADMINISTRATIVO), async (req, res) => {
  const m = await db.prepare('SELECT * FROM mascota WHERE id_mascota = ?').get(Number(req.params.id))
  if (!m) fallar('La mascota no existe.', 404)
  const { nombre, especie, sexo, fechaNacimiento, peso, microchip = '', castrado = false } = req.body ?? {}
  const n = String(nombre ?? '').trim()
  if (n.length < 2 || n.length > 40 || !RE_NOMBRE.test(n)) fallar('Ingrese el nombre de la mascota (solo letras, entre 2 y 40 caracteres).')
  if (!['Canino', 'Felino'].includes(especie)) fallar('Seleccione la especie.')
  if (!['M', 'H'].includes(sexo)) fallar('Seleccione el sexo.')
  if (!/^\d{4}-\d{2}-\d{2}$/.test(fechaNacimiento ?? '')) fallar('Ingrese la fecha de nacimiento.')
  if (fechaNacimiento > fechaISO()) fallar('La fecha de nacimiento no puede ser futura.')
  if (edadEnMeses(fechaNacimiento, fechaISO()) > 30 * 12) fallar('La fecha de nacimiento no es válida (más de 30 años).')
  const kg = Number(peso)
  if (!Number.isFinite(kg) || kg <= 0 || kg > 100) fallar('Ingrese un peso válido (entre 0,1 y 100 kg).')
  const chip = String(microchip).replace(/\s/g, '')
  if (chip) await validarMicrochip(chip, m.id_mascota)
  const repetida = await db
    .prepare('SELECT 1 FROM mascota WHERE id_ciudadano = ? AND lower(nombre) = lower(?) AND especie = ? AND id_mascota IS DISTINCT FROM ?')
    .get(m.id_ciudadano, n, especie, m.id_mascota)
  if (repetida) fallar(`Ya existe otra mascota ${especie.toLowerCase()} llamada ${n} con el mismo tutor.`, 409)

  await transaccion(async () => {
    await db
      .prepare(
        `UPDATE mascota SET nombre = ?, especie = ?, sexo = ?, fecha_nacimiento = ?, peso = ?, microchip = ?, castrado = ? WHERE id_mascota = ?`,
      )
      .run(n, especie, sexo, fechaNacimiento, kg, chip || null, castrado ? 1 : 0, m.id_mascota)
    const cambios = []
    if (m.microchip !== (chip || null)) cambios.push('microchip')
    if (m.nombre !== n) cambios.push('nombre')
    if (Boolean(m.castrado) !== Boolean(castrado)) cambios.push('castrado')
    await auditar(req.usuario.usuario, 'MODIFICACIÓN', 'mascota', m.id_mascota, `${n}: ${cambios.join(', ') || 'datos actualizados'}`)
  })
  res.json(mascotaDTO(await db.prepare('SELECT * FROM mascota WHERE id_mascota = ?').get(m.id_mascota)))
})

// RF04: historial clínico completo del animal (todas las evoluciones posoperatorias registradas)
api.get('/mascotas/:id/historial', async (req, res) => {
  const m = await db.prepare('SELECT * FROM mascota WHERE id_mascota = ?').get(Number(req.params.id))
  if (!m) fallar('La mascota no existe.', 404)
  const hc = await db.prepare('SELECT * FROM historia_clinica WHERE id_mascota = ?').get(m.id_mascota)
  const evoluciones = hc
    ? await db
        .prepare(
          `SELECT ev.*, t.fecha_hora, t.tipo_intervencion, t.diagnostico, t.complicaciones, s.nombre AS sede, v.nombre AS vet_nombre, v.matricula
           FROM evolucion_posoperatoria ev
           JOIN turno_cirugia t ON t.id_turno = ev.id_turno
           JOIN agenda_cupos a ON a.id_agenda = t.id_agenda
           JOIN sede_quirofano s ON s.id_sede = a.id_sede
           JOIN veterinario v ON v.id_veterinario = ev.id_veterinario
           WHERE ev.id_historia_clinica = ?
           ORDER BY ev.fecha_intervencion DESC`,
        )
        .all(hc.id_historia_clinica)
    : []
  const insumosDe = db.prepare('SELECT i.nombre FROM evolucion_insumo ei JOIN insumo i USING (id_insumo) WHERE ei.id_evolucion = ?')
  res.json({
    mascota: mascotaDTO(m),
    fechaCreacionHistoria: hc?.fecha_creacion ?? null,
    evoluciones: await Promise.all(
      evoluciones.map(async (e) => ({
        numeroTurno: e.id_turno,
        fecha: e.fecha_hora.slice(0, 10),
        sede: e.sede,
        tipoIntervencion: e.tipo_intervencion,
        diagnostico: e.diagnostico,
        huboComplicaciones: Boolean(e.complicaciones),
        pesoActual: e.peso_actual,
        observaciones: e.observaciones,
        veterinario: `${e.vet_nombre} — ${e.matricula}`,
        insumos: (await insumosDe.all(e.id_evolucion)).map((i) => i.nombre),
      })),
    ),
  })
})

// CU01.3 Registrar PPP (RF03: fotos, vacunación al día y microchip unívoco)
const MIME_FOTOS = { 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp' }
const MAX_FOTO_BYTES = 2 * 1024 * 1024

api.get('/ppp', async (req, res) => {
  const filas = await db
    .prepare(
      `SELECT p.*, m.nombre, m.sexo, m.fecha_nacimiento, m.microchip, c.dni, c.nombre AS tutor_nombre, c.domicilio
       FROM ppp p JOIN mascota m USING (id_mascota) JOIN ciudadano c ON c.id_ciudadano = m.id_ciudadano
       ORDER BY p.fecha_alta DESC`,
    )
    .all()
  const fotos = db.prepare('SELECT archivo FROM ppp_foto WHERE id_ppp = ? ORDER BY id_foto')
  const hoy = fechaISO()
  res.json(
    await Promise.all(
      filas.map(async (p) => ({
        id: p.id_ppp,
        mascota: p.nombre,
        sexo: SEXOS[p.sexo],
        raza: p.raza,
        microchip: p.microchip,
        tutor: { dni: p.dni, nombre: p.tutor_nombre, domicilio: p.domicilio },
        fechaVacuna: p.fecha_vacuna_antirrabica,
        vacunaVigente: edadEnMeses(p.fecha_vacuna_antirrabica, hoy) < 12,
        fechaAlta: p.fecha_alta,
        usuario: p.usuario,
        observaciones: p.observaciones,
        fotos: (await fotos.all(p.id_ppp)).map((f) => `/uploads/${f.archivo}`),
      })),
    ),
  )
})

api.post('/ppp', requiereRol(ADMIN), async (req, res) => {
  const { mascotaId, microchip, raza, fechaVacuna, observaciones = '', fotos = [] } = req.body ?? {}
  const m = await db.prepare('SELECT * FROM mascota WHERE id_mascota = ?').get(Number(mascotaId))
  if (!m) fallar('Seleccione la mascota a empadronar.', 404)
  if (m.especie !== 'Canino') fallar('El registro de PPP corresponde solo a caninos.', 409)
  if (await db.prepare('SELECT 1 FROM ppp WHERE id_mascota = ?').get(m.id_mascota)) fallar(`${m.nombre} ya está empadronado como PPP.`, 409)
  const chip = String(microchip ?? '').replace(/\s/g, '')
  await validarMicrochip(chip, m.id_mascota)
  const r = String(raza ?? '').trim()
  if (r.length < 3 || r.length > 50) fallar('Ingrese la raza del animal.')
  if (!/^\d{4}-\d{2}-\d{2}$/.test(fechaVacuna ?? '')) fallar('Ingrese la fecha de la última vacuna antirrábica.')
  if (fechaVacuna > fechaISO()) fallar('La fecha de vacunación no puede ser futura.')
  if (edadEnMeses(fechaVacuna, fechaISO()) >= 12) fallar('El certificado de vacunación antirrábica está vencido (más de 12 meses). Debe revacunarse antes del registro.')
  if (String(observaciones).length > 300) fallar('Las observaciones no pueden superar los 300 caracteres.')
  if (!Array.isArray(fotos) || fotos.length < 1) fallar('Adjunte al menos una fotografía identificatoria del animal.')
  if (fotos.length > 3) fallar('Puede adjuntar hasta 3 fotografías.')
  const archivos = fotos.map((f) => {
    const [, mime, base64] = String(f?.dataUrl ?? '').match(/^data:([\w/+-]+);base64,(.+)$/) ?? []
    if (!MIME_FOTOS[mime]) fallar('Las fotografías deben ser imágenes JPG, PNG o WEBP.')
    const datos = Buffer.from(base64, 'base64')
    if (datos.length > MAX_FOTO_BYTES) fallar('Cada fotografía puede pesar como máximo 2 MB.')
    return { mime, datos, archivo: `ppp-${randomUUID()}.${MIME_FOTOS[mime]}` }
  })

  mkdirSync(UPLOADS_PATH, { recursive: true })
  for (const a of archivos) writeFileSync(join(UPLOADS_PATH, a.archivo), a.datos)
  try {
    await transaccion(async () => {
      const p = await db
        .prepare('INSERT INTO ppp (id_mascota, raza, fecha_vacuna_antirrabica, fecha_alta, usuario, observaciones) VALUES (?, ?, ?, ?, ?, ?) RETURNING id_ppp AS id')
        .run(m.id_mascota, r, fechaVacuna, ahora(), req.usuario.usuario, String(observaciones).trim())
      await db.prepare('UPDATE mascota SET microchip = ? WHERE id_mascota = ?').run(chip, m.id_mascota)
      const foto = db.prepare('INSERT INTO ppp_foto (id_ppp, archivo, tipo_mime) VALUES (?, ?, ?)')
      for (const a of archivos) await foto.run(p.lastInsertRowid, a.archivo, a.mime)
      await auditar(req.usuario.usuario, 'ALTA', 'ppp', p.lastInsertRowid, `${m.nombre} · microchip ${chip}`)
    })
  } catch (err) {
    // Si la base no registró el alta, no deben quedar fotos huérfanas
    for (const a of archivos) rmSync(join(UPLOADS_PATH, a.archivo), { force: true })
    throw err
  }
  res.status(201).json({ ok: true })
})

// ---------- CU02.1 Asignar Turno de Castración ----------

// RF05.2: búsqueda del tutor por DNI con sus mascotas
api.get('/ciudadanos/:dni', async (req, res) => {
  const dni = req.params.dni.replace(/\D/g, '')
  if (!/^\d{7,8}$/.test(dni)) fallar('El DNI debe tener 7 u 8 dígitos.')
  const c = await db.prepare('SELECT * FROM ciudadano WHERE dni = ?').get(dni)
  if (!c) fallar('No se encontró un tutor con ese DNI. Debe registrarlo primero en el Padrón de ciudadanos.', 404)
  const activo = db.prepare(
    `SELECT id_turno, estado FROM turno_cirugia WHERE id_mascota = ? AND estado IN (${enLista(ESTADOS_ACTIVOS)})`,
  )
  const esPPP = db.prepare('SELECT 1 FROM ppp WHERE id_mascota = ?')
  const mascotas = await Promise.all(
    (await db.prepare('SELECT * FROM mascota WHERE id_ciudadano = ? ORDER BY nombre').all(c.id_ciudadano)).map(async (m) => {
      const turno = await activo.get(m.id_mascota, ...ESTADOS_ACTIVOS)
      return {
        ...mascotaDTO(m),
        turnoActivo: turno ? { numero: turno.id_turno, estado: turno.estado } : null,
        esPPP: Boolean(await esPPP.get(m.id_mascota)),
      }
    }),
  )
  res.json({ dni: c.dni, nombre: c.nombre, telefono: c.telefono, domicilio: c.domicilio, mascotas })
})

// RF05.1: cupos disponibles por sede y fecha
api.get('/agenda', async (req, res) => {
  const { sede, fecha } = req.query
  const a = await db.prepare('SELECT * FROM agenda_cupos WHERE id_sede = ? AND fecha = ?').get(Number(sede), String(fecha))
  if (!a) return res.json({ configurada: false, cupoTotal: 0, cuposDisponibles: 0, horariosOcupados: [] })
  const horarios = (
    await db
      .prepare(`SELECT substr(fecha_hora, 12, 5) AS hora FROM turno_cirugia WHERE id_agenda = ? AND estado IN (${enLista(ESTADOS_ACTIVOS)})`)
      .all(a.id_agenda, ...ESTADOS_ACTIVOS)
  ).map((h) => h.hora)
  res.json({ configurada: true, cupoTotal: a.cupo_total, cuposDisponibles: a.cupos_disponibles, horariosOcupados: horarios })
})

api.post('/turnos', requiereRol(ADMIN, ADMINISTRATIVO), async (req, res) => {
  const { mascotaId, sedeId, fecha, hora, observaciones = '' } = req.body ?? {}

  if (!mascotaId) fallar('Seleccione la mascota.')
  if (!sedeId) fallar('Seleccione la sede quirúrgica.')
  if (!/^\d{4}-\d{2}-\d{2}$/.test(fecha ?? '')) fallar('Ingrese una fecha válida.')
  if (!/^\d{2}:\d{2}$/.test(hora ?? '')) fallar('Ingrese un horario válido.')
  if (fecha < fechaISO()) fallar('La fecha del turno no puede ser anterior a hoy.')
  const dia = new Date(`${fecha}T12:00:00`).getDay()
  if (dia === 0 || dia === 6) fallar('Los operativos de castración se realizan de lunes a viernes.')
  if (hora < '07:00' || hora > '13:00') fallar('El horario de quirófano es de 07:00 a 13:00 hs.')
  if (Number(hora.slice(3)) % 15 !== 0) fallar('Los turnos se asignan cada 15 minutos (ej. 09:00, 09:15, 09:30).')
  if (String(observaciones).length > 300) fallar('Las observaciones no pueden superar los 300 caracteres.')

  const m = await db.prepare('SELECT * FROM mascota WHERE id_mascota = ?').get(Number(mascotaId))
  if (!m) fallar('La mascota seleccionada no existe.', 404) // A2
  if (m.castrado) fallar(`${m.nombre} ya se encuentra castrado/a. No corresponde asignar turno.`, 409) // A2
  const meses = edadEnMeses(m.fecha_nacimiento, fecha)
  if (meses < 6) fallar(`${m.nombre} tiene ${meses} meses. La edad mínima para castración es mayor a 6 meses.`, 409) // A3
  const activo = await db
    .prepare(`SELECT id_turno, estado FROM turno_cirugia WHERE id_mascota = ? AND estado IN (${enLista(ESTADOS_ACTIVOS)})`)
    .get(m.id_mascota, ...ESTADOS_ACTIVOS)
  if (activo) fallar(`${m.nombre} ya tiene el turno N° ${activo.id_turno} en estado "${activo.estado}".`, 409) // A4

  const numero = await transaccion(async () => {
    // <<include>> verificación de disponibilidad de cupo
    const agenda = await db.prepare('SELECT * FROM agenda_cupos WHERE id_sede = ? AND fecha = ?').get(Number(sedeId), fecha)
    if (!agenda) fallar('No hay agenda configurada para esa sede en la fecha elegida.', 409)
    if (agenda.cupos_disponibles <= 0) fallar('No quedan cupos disponibles en esa sede para la fecha elegida. Elija otra fecha o sede.', 409) // A5
    const ocupado = await db
      .prepare(`SELECT id_turno FROM turno_cirugia WHERE id_agenda = ? AND fecha_hora = ? AND estado IN (${enLista(ESTADOS_ACTIVOS)})`)
      .get(agenda.id_agenda, `${fecha} ${hora}`, ...ESTADOS_ACTIVOS)
    if (ocupado) fallar(`El horario ${hora} ya está asignado al turno N° ${ocupado.id_turno} en esa sede.`, 409)

    const { lastInsertRowid } = await db
      .prepare(
        'INSERT INTO turno_cirugia (id_mascota, id_agenda, fecha_hora, estado, observaciones_pre) VALUES (?, ?, ?, ?, ?) RETURNING id_turno AS id',
      )
      .run(m.id_mascota, agenda.id_agenda, `${fecha} ${hora}`, ESTADOS.PROGRAMADO, String(observaciones).trim())
    // reservarCupo()
    await db.prepare('UPDATE agenda_cupos SET cupos_disponibles = cupos_disponibles - 1 WHERE id_agenda = ?').run(agenda.id_agenda)
    await registrarCambioEstado(lastInsertRowid, null, ESTADOS.SOLICITADO, req.usuario.usuario, 'Solicitud de turno')
    await registrarCambioEstado(lastInsertRowid, ESTADOS.SOLICITADO, ESTADOS.PROGRAMADO, req.usuario.usuario, 'Cupo confirmado')
    await auditar(req.usuario.usuario, 'ALTA', 'turno_cirugia', lastInsertRowid, `Turno para ${m.nombre} el ${fecha} ${hora}`)
    return Number(lastInsertRowid)
  })

  res.status(201).json(turnoDTO(await buscarTurno(numero)))
})

// ---------- Listado de turnos (pantalla principal del paquete) ----------
api.get('/turnos', async (req, res) => {
  const { fecha, q } = req.query
  let filas
  if (q !== undefined) {
    const texto = `%${String(q).trim()}%`
    filas = await db
      .prepare(`${SELECT_TURNO} WHERE m.microchip ILIKE ? OR m.nombre ILIKE ? OR c.dni ILIKE ? ORDER BY t.fecha_hora DESC`)
      .all(texto, texto, texto)
  } else {
    filas = await db.prepare(`${SELECT_TURNO} WHERE substr(t.fecha_hora, 1, 10) = ? ORDER BY t.fecha_hora`).all(String(fecha || fechaISO()))
  }
  res.json(filas.map(turnoDTO))
})

// ---------- CU02.2 Modificar Estado de Cirugía ----------

// Transiciones permitidas según el Diagrama de Estados de TurnoCirugia
const TRANSICIONES = {
  [ESTADOS.SOLICITADO]: [ESTADOS.PROGRAMADO, ESTADOS.CANCELADO],
  [ESTADOS.PROGRAMADO]: [ESTADOS.EN_QUIROFANO, ESTADOS.AUSENTE, ESTADOS.CANCELADO],
  [ESTADOS.EN_QUIROFANO]: [ESTADOS.REALIZADO, ESTADOS.CANCELADO],
}

// Quién puede llevar un turno a cada estado
const ROLES_POR_ESTADO = {
  [ESTADOS.PROGRAMADO]: [ADMIN, ADMINISTRATIVO],
  [ESTADOS.EN_QUIROFANO]: [ADMIN, VETERINARIO],
  [ESTADOS.REALIZADO]: [ADMIN, VETERINARIO],
  [ESTADOS.AUSENTE]: [ADMIN, ADMINISTRATIVO, VETERINARIO],
  [ESTADOS.CANCELADO]: [ADMIN, ADMINISTRATIVO, VETERINARIO],
}

api.get('/turnos/:id/historial', async (req, res) => {
  await buscarTurno(req.params.id)
  res.json(
    await db
      .prepare(
        `SELECT estado_anterior AS "estadoAnterior", estado_nuevo AS "estadoNuevo", fecha_hora_cambio AS "fechaHora", usuario, motivo
         FROM historial_estado WHERE id_turno = ? ORDER BY id_historial_estado`,
      )
      .all(Number(req.params.id)),
  )
})

api.patch('/turnos/:id/estado', requiereRol(ADMIN, ADMINISTRATIVO, VETERINARIO), async (req, res) => {
  const { estado, motivo = '' } = req.body ?? {}
  const t = await buscarTurno(req.params.id)

  if (!Object.values(ESTADOS).includes(estado)) fallar('Estado desconocido.')
  if (!(TRANSICIONES[t.estado] ?? []).includes(estado))
    fallar(`Transición no permitida: un turno "${t.estado}" no puede pasar a "${estado}".`, 409) // A1
  if (!ROLES_POR_ESTADO[estado].includes(req.usuario.rol))
    fallar(`Su rol (${req.usuario.rol}) no puede pasar un turno a "${estado}".`, 403)
  if (estado === ESTADOS.CANCELADO && !String(motivo).trim()) fallar('Indique el motivo de la cancelación.') // A3

  await transaccion(async () => {
    await db.prepare('UPDATE turno_cirugia SET estado = ?, motivo_cancelacion = ? WHERE id_turno = ?').run(
      estado,
      estado === ESTADOS.CANCELADO ? String(motivo).trim() : t.motivo_cancelacion,
      t.id_turno,
    )
    // A2: ausencia o cancelación liberan el cupo para reprogramación
    if (!ESTADOS_CON_CUPO.includes(estado) && ESTADOS_CON_CUPO.includes(t.estado))
      await db.prepare('UPDATE agenda_cupos SET cupos_disponibles = cupos_disponibles + 1 WHERE id_agenda = ?').run(t.id_agenda)
    if (estado === ESTADOS.EN_QUIROFANO && req.usuario.idVeterinario)
      await db.prepare('UPDATE turno_cirugia SET id_veterinario = ? WHERE id_turno = ?').run(req.usuario.idVeterinario, t.id_turno)
    if (estado === ESTADOS.REALIZADO) {
      await db.prepare('UPDATE mascota SET castrado = 1 WHERE id_mascota = ?').run(t.id_mascota)
      if (req.usuario.idVeterinario)
        await db.prepare('UPDATE turno_cirugia SET id_veterinario = ? WHERE id_turno = ?').run(req.usuario.idVeterinario, t.id_turno)
    }
    await registrarCambioEstado(t.id_turno, t.estado, estado, req.usuario.usuario, String(motivo).trim() || null)
    await auditar(req.usuario.usuario, 'MODIFICACIÓN', 'turno_cirugia', t.id_turno, `Estado: ${t.estado} → ${estado}`)
  })

  res.json(turnoDTO(await buscarTurno(t.id_turno)))
})

// ---------- CU02.3 Cargar Historia Clínica ----------
api.get('/turnos/:id/historia', async (req, res) => {
  const t = await buscarTurno(req.params.id)
  const ev = await db
    .prepare(
      `SELECT ev.*, v.nombre AS vet_nombre, v.matricula FROM evolucion_posoperatoria ev
       JOIN veterinario v ON v.id_veterinario = ev.id_veterinario WHERE ev.id_turno = ?`,
    )
    .get(t.id_turno)
  if (!ev) fallar('El turno todavía no tiene historia clínica cargada.', 404)
  const insumos = await db
    .prepare('SELECT i.id_insumo AS id, i.nombre FROM evolucion_insumo ei JOIN insumo i USING (id_insumo) WHERE ei.id_evolucion = ?')
    .all(ev.id_evolucion)
  res.json({
    horaInicio: t.horario_inicio,
    horaFin: t.horario_fin,
    diagnostico: t.diagnostico,
    tipoIntervencion: t.tipo_intervencion,
    huboComplicaciones: Boolean(t.complicaciones),
    pesoActual: ev.peso_actual,
    insumos,
    observaciones: ev.observaciones,
    veterinario: `${ev.vet_nombre} — ${ev.matricula}`,
    fechaCarga: ev.fecha_intervencion,
  })
})

api.post('/turnos/:id/historia', requiereRol(VETERINARIO), async (req, res) => {
  const t = await buscarTurno(req.params.id)
  const { horaInicio, horaFin, diagnostico = '', tipoIntervencion, huboComplicaciones = false, pesoActual, insumos = [], observaciones = '' } =
    req.body ?? {}

  if (t.estado !== ESTADOS.REALIZADO)
    fallar(`Solo se puede cargar la historia de cirugías "Realizado". El turno está "${t.estado}".`, 409) // A2
  if (t.id_evolucion) fallar('Este turno ya tiene la historia clínica cargada.', 409)
  // A3: datos obligatorios
  if (!/^\d{2}:\d{2}$/.test(horaInicio ?? '') || !/^\d{2}:\d{2}$/.test(horaFin ?? ''))
    fallar('Complete el horario de inicio y de fin.')
  if (horaFin <= horaInicio) fallar('El horario de fin debe ser posterior al de inicio.')
  if (!TIPOS_INTERVENCION.includes(tipoIntervencion)) fallar('Seleccione el tipo de intervención.')
  const peso = Number(pesoActual)
  if (!Number.isFinite(peso) || peso <= 0 || peso > 100) fallar('Ingrese un peso actual válido (entre 0,1 y 100 kg).')
  if (!Array.isArray(insumos)) fallar('Insumos inválidos.')
  if (String(diagnostico).length > 80) fallar('El diagnóstico no puede superar los 80 caracteres.')
  const idsInsumos = [...new Set(insumos.map(Number))]
  const validos = await db.prepare(`SELECT COUNT(*) AS n FROM insumo WHERE id_insumo IN (${enLista(idsInsumos) || 'NULL'})`).get(...idsInsumos)
  if (validos.n !== idsInsumos.length) fallar('Alguno de los insumos seleccionados no existe.')

  await transaccion(async () => {
    await db
      .prepare(
        `UPDATE turno_cirugia SET horario_inicio = ?, horario_fin = ?, diagnostico = ?, tipo_intervencion = ?,
       complicaciones = ?, id_veterinario = ? WHERE id_turno = ?`,
      )
      .run(horaInicio, horaFin, String(diagnostico).trim(), tipoIntervencion, huboComplicaciones ? 1 : 0, req.usuario.idVeterinario, t.id_turno)

    // La carpeta clínica es única por mascota: se crea la primera vez
    let hc = await db.prepare('SELECT id_historia_clinica FROM historia_clinica WHERE id_mascota = ?').get(t.id_mascota)
    if (!hc) {
      const r = await db.prepare('INSERT INTO historia_clinica (id_mascota, fecha_creacion) VALUES (?, ?) RETURNING id_historia_clinica AS id').run(t.id_mascota, ahora())
      hc = { id_historia_clinica: r.lastInsertRowid }
      await auditar(req.usuario.usuario, 'ALTA', 'historia_clinica', r.lastInsertRowid, `Apertura de historia clínica de ${t.nombre}`)
    }
    const ev = await db
      .prepare(
        `INSERT INTO evolucion_posoperatoria (id_historia_clinica, id_turno, id_veterinario, fecha_intervencion, peso_actual, observaciones)
         VALUES (?, ?, ?, ?, ?, ?) RETURNING id_evolucion AS id`,
      )
      .run(hc.id_historia_clinica, t.id_turno, req.usuario.idVeterinario, `${t.fecha_hora.slice(0, 10)} ${horaInicio}:00`, peso, String(observaciones).trim())
    const insumo = db.prepare('INSERT INTO evolucion_insumo (id_evolucion, id_insumo) VALUES (?, ?)')
    for (const id of idsInsumos) await insumo.run(ev.lastInsertRowid, id)
    await db.prepare('UPDATE mascota SET peso = ? WHERE id_mascota = ?').run(peso, t.id_mascota)
    await auditar(req.usuario.usuario, 'ALTA', 'evolucion_posoperatoria', ev.lastInsertRowid, `Evolución del turno N° ${t.id_turno} (${t.nombre})`)
  })

  res.status(201).json(turnoDTO(await buscarTurno(t.id_turno)))
})

// ---------- CU03 Gestión de Campañas ----------

const SELECT_PERSONAL_CAMPANIA = db.prepare(
  `SELECT u.id_usuario AS id, u.nombre, u.rol
   FROM campania_personal cp JOIN usuario u ON u.id_usuario = cp.id_usuario
   WHERE cp.id_campania = ? ORDER BY u.nombre`,
)

async function campaniaDTO(c) {
  return {
    id: c.id_campania,
    nombre: c.nombre,
    especie: c.especie,
    lugar: c.lugar,
    fechaInicio: c.fecha_inicio,
    fechaFin: c.fecha_fin,
    metaDosis: c.meta_dosis,
    loteDosis: c.lote_dosis,
    estado: c.estado,
    observaciones: c.observaciones ?? '',
    dosisAplicadas: c.dosis_aplicadas ?? 0,
    personal: await SELECT_PERSONAL_CAMPANIA.all(c.id_campania),
    ubicacion: c.latitud != null ? { lat: c.latitud, lng: c.longitud } : null,
  }
}

async function buscarCampania(id) {
  const c = await db.prepare('SELECT * FROM campania WHERE id_campania = ?').get(Number(id))
  if (!c) fallar('La campaña no existe.', 404)
  return c
}

async function validarCampania({ nombre, especie, lugar, fechaInicio, fechaFin, metaDosis, loteDosis, personal, ubicacion }) {
  const n = String(nombre ?? '').trim()
  if (n.length < 3 || n.length > 100) fallar('Ingrese un nombre para la campaña (entre 3 y 100 caracteres).')
  if (!['Canino', 'Felino', 'Ambas'].includes(especie)) fallar('Seleccione la especie objetivo.')
  const l = String(lugar ?? '').trim()
  if (l.length < 3 || l.length > 100) fallar('Ingrese el lugar de la campaña.')
  if (!fechaInicio || !fechaFin || fechaFin < fechaInicio) fallar('La fecha de fin no puede ser anterior a la de inicio.')
  const meta = Number(metaDosis)
  if (!Number.isInteger(meta) || meta <= 0) fallar('Ingrese una meta de dosis válida (entero mayor a 0).')
  const lote = String(loteDosis ?? '').trim()
  if (lote.length < 2 || lote.length > 40) fallar('Ingrese el lote de dosis asignado a la campaña.')
  const idsPersonal = [...new Set((Array.isArray(personal) ? personal : []).map(Number))]
  if (idsPersonal.length === 0) fallar('Asigne al menos un integrante del personal a cargo.')
  const validos = await db
    .prepare(`SELECT id_usuario FROM usuario WHERE activo = 1 AND rol IN ('Veterinario', 'Administrativo') AND id_usuario IN (${idsPersonal.map(() => '?').join(',')})`)
    .all(...idsPersonal)
  if (validos.length !== idsPersonal.length) fallar('Seleccione personal válido y activo.')
  let lat = null
  let lng = null
  if (ubicacion != null) {
    lat = Number(ubicacion.lat)
    lng = Number(ubicacion.lng)
    if (!Number.isFinite(lat) || !Number.isFinite(lng)) fallar('Ubicación de la campaña inválida.')
    if (!dentroDeColoniaCaroya(lat, lng)) fallar('La ubicación marcada para la campaña no está dentro del ejido de Colonia Caroya.')
  }
  return { nombre: n, especie, lugar: l, fechaInicio, fechaFin, metaDosis: meta, loteDosis: lote, personal: idsPersonal, latitud: lat, longitud: lng }
}

async function reemplazarPersonalCampania(idCampania, idsPersonal) {
  await db.prepare('DELETE FROM campania_personal WHERE id_campania = ?').run(idCampania)
  const ins = db.prepare('INSERT INTO campania_personal (id_campania, id_usuario) VALUES (?, ?)')
  for (const idUsuario of idsPersonal) await ins.run(idCampania, idUsuario)
}

// CU03.1: alta y edición (datos y cambio de estado) de campañas de vacunación en terreno
api.get('/campanias', async (req, res) => {
  const filas = await db
    .prepare(
      `SELECT c.*, (SELECT COUNT(*) FROM vacunacion v WHERE v.id_campania = c.id_campania) AS dosis_aplicadas
       FROM campania c ORDER BY c.fecha_inicio DESC`,
    )
    .all()
  res.json(await Promise.all(filas.map(campaniaDTO)))
})

api.post('/campanias', requiereRol(ADMIN), async (req, res) => {
  const datos = await validarCampania(req.body ?? {})
  const obs = String(req.body?.observaciones ?? '').trim() || null
  const id = await transaccion(async () => {
    const r = await db
      .prepare(
        'INSERT INTO campania (nombre, especie, lugar, fecha_inicio, fecha_fin, meta_dosis, lote_dosis, observaciones, latitud, longitud) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?) RETURNING id_campania AS id',
      )
      .run(datos.nombre, datos.especie, datos.lugar, datos.fechaInicio, datos.fechaFin, datos.metaDosis, datos.loteDosis, obs, datos.latitud, datos.longitud)
    await reemplazarPersonalCampania(r.lastInsertRowid, datos.personal)
    await auditar(req.usuario.usuario, 'ALTA', 'campania', r.lastInsertRowid, `${datos.nombre} (${datos.lugar})`)
    return r.lastInsertRowid
  })
  res.status(201).json(await campaniaDTO({ ...(await buscarCampania(id)), dosis_aplicadas: 0 }))
})

api.put('/campanias/:id', requiereRol(ADMIN), async (req, res) => {
  const c = await buscarCampania(req.params.id)
  const datos = await validarCampania(req.body ?? {})
  const obs = String(req.body?.observaciones ?? '').trim() || null
  const estado = req.body?.estado ?? c.estado
  if (!ESTADOS_CAMPANIA.includes(estado)) fallar('Seleccione un estado válido.')
  if (estado !== c.estado && !(TRANSICIONES_CAMPANIA[c.estado] ?? []).includes(estado)) fallar(`No se puede pasar de "${c.estado}" a "${estado}".`)

  await transaccion(async () => {
    await db
      .prepare(
        'UPDATE campania SET nombre = ?, especie = ?, lugar = ?, fecha_inicio = ?, fecha_fin = ?, meta_dosis = ?, lote_dosis = ?, estado = ?, observaciones = ?, latitud = ?, longitud = ? WHERE id_campania = ?',
      )
      .run(datos.nombre, datos.especie, datos.lugar, datos.fechaInicio, datos.fechaFin, datos.metaDosis, datos.loteDosis, estado, obs, datos.latitud, datos.longitud, c.id_campania)
    await reemplazarPersonalCampania(c.id_campania, datos.personal)
    const cambios = []
    if (c.estado !== estado) cambios.push(`estado: ${c.estado} → ${estado}`)
    if (c.nombre !== datos.nombre || c.lugar !== datos.lugar) cambios.push('datos actualizados')
    await auditar(req.usuario.usuario, 'MODIFICACIÓN', 'campania', c.id_campania, cambios.join(', ') || 'sin cambios')
  })
  const dosis = (await db.prepare('SELECT COUNT(*) AS n FROM vacunacion WHERE id_campania = ?').get(c.id_campania)).n
  res.json(await campaniaDTO({ ...(await buscarCampania(c.id_campania)), dosis_aplicadas: dosis }))
})

function vacunacionDTO(v) {
  return {
    id: v.id_vacunacion,
    idCampania: v.id_campania,
    idMascota: v.id_mascota,
    animalNombre: v.animal_nombre,
    especie: v.especie,
    tutorNombre: v.tutor_nombre,
    tutorTelefono: v.tutor_telefono,
    vacuna: v.vacuna,
    lote: v.lote,
    fechaHora: v.fecha_hora,
    veterinario: v.vet_nombre,
    observaciones: v.observaciones,
    idLocal: v.id_local,
  }
}

const SELECT_VACUNACION = `
  SELECT v.*, vet.nombre AS vet_nombre
  FROM vacunacion v JOIN veterinario vet ON vet.id_veterinario = v.id_veterinario`

async function validarVacunacion({ animalNombre, especie, tutorNombre, tutorTelefono, vacuna, lote, idVeterinario, observaciones }) {
  const an = String(animalNombre ?? '').trim()
  if (an.length < 1 || an.length > 60) fallar('Ingrese el nombre o una referencia del animal.')
  if (!['Canino', 'Felino'].includes(especie)) fallar('Seleccione la especie.')
  if (!VACUNAS_DISPONIBLES.includes(vacuna)) fallar('Seleccione una vacuna válida.')
  const lt = String(lote ?? '').trim()
  if (lt.length < 2 || lt.length > 20) fallar('Ingrese el lote de la vacuna.')
  if (!idVeterinario || !(await db.prepare('SELECT 1 FROM veterinario WHERE id_veterinario = ?').get(Number(idVeterinario)))) fallar('Seleccione el veterinario que aplicó la dosis.')
  return {
    animalNombre: an,
    especie,
    tutorNombre: String(tutorNombre ?? '').trim() || null,
    tutorTelefono: String(tutorTelefono ?? '').trim() || null,
    vacuna,
    lote: lt,
    idVeterinario: Number(idVeterinario),
    observaciones: String(observaciones ?? '').trim() || null,
  }
}

// CU03.2: alta de una dosis aplicada en terreno. CU03.3: al sincronizar, el cliente reenvía cada
// registro guardado localmente mientras estuvo sin conexión; `idLocal` (generado en el dispositivo)
// vuelve la operación idempotente, así un reintento tras un corte de red nunca duplica el registro.
api.get('/campanias/:id/vacunaciones', async (req, res) => {
  const c = await buscarCampania(req.params.id)
  res.json((await db.prepare(`${SELECT_VACUNACION} WHERE v.id_campania = ? ORDER BY v.fecha_hora DESC`).all(c.id_campania)).map(vacunacionDTO))
})

api.post('/campanias/:id/vacunaciones', requiereRol(ADMIN, ADMINISTRATIVO, VETERINARIO), async (req, res) => {
  const c = await buscarCampania(req.params.id)
  const { idLocal, idMascota, fechaHora } = req.body ?? {}
  if (!idLocal) fallar('Falta el identificador local del registro.')

  const existente = await db.prepare(`${SELECT_VACUNACION} WHERE v.id_local = ?`).get(idLocal)
  if (existente) return res.status(200).json(vacunacionDTO(existente))

  if (c.estado !== 'En curso') fallar(`La campaña "${c.nombre}" no está en curso (estado actual: ${c.estado}).`, 409)
  const datos = await validarVacunacion(req.body ?? {})
  let idMascotaValida = null
  if (idMascota) {
    const m = await db.prepare('SELECT id_mascota FROM mascota WHERE id_mascota = ?').get(Number(idMascota))
    if (!m) fallar('La mascota seleccionada no existe.', 404)
    idMascotaValida = m.id_mascota
  }

  const id = await transaccion(async () => {
    const r = await db
      .prepare(
        `INSERT INTO vacunacion (id_campania, id_mascota, animal_nombre, especie, tutor_nombre, tutor_telefono, vacuna, lote, fecha_hora, id_veterinario, observaciones, usuario, id_local)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?) RETURNING id_vacunacion AS id`,
      )
      .run(
        c.id_campania,
        idMascotaValida,
        datos.animalNombre,
        datos.especie,
        datos.tutorNombre,
        datos.tutorTelefono,
        datos.vacuna,
        datos.lote,
        fechaHora || ahora(),
        datos.idVeterinario,
        datos.observaciones,
        req.usuario.usuario,
        idLocal,
      )
    await auditar(req.usuario.usuario, 'ALTA', 'vacunacion', r.lastInsertRowid, `${datos.animalNombre} (${datos.vacuna}) · ${c.nombre}`)
    return r.lastInsertRowid
  })
  res.status(201).json(vacunacionDTO(await db.prepare(`${SELECT_VACUNACION} WHERE v.id_vacunacion = ?`).get(id)))
})

// RF11: carnet oficial de vacunación en PDF. Se emite a partir de una dosis registrada: si el animal
// está empadronado (id_mascota) el carnet incluye todas sus dosis; si no, solo la dosis indicada.
const fechaAR = (iso) => (iso ? `${iso.slice(8, 10)}/${iso.slice(5, 7)}/${iso.slice(0, 4)}` : '—')

api.get('/vacunaciones/:id/carnet.pdf', requiereRol(ADMIN, ADMINISTRATIVO), async (req, res) => {
  const v = await db.prepare(`${SELECT_VACUNACION} WHERE v.id_vacunacion = ?`).get(Number(req.params.id))
  if (!v) fallar('El registro de vacunación no existe.', 404)

  const mascota = v.id_mascota
    ? await db
        .prepare(
          `SELECT m.*, c.dni, c.nombre AS tutor, c.telefono, c.domicilio
           FROM mascota m JOIN ciudadano c ON c.id_ciudadano = m.id_ciudadano WHERE m.id_mascota = ?`,
        )
        .get(v.id_mascota)
    : null

  const dosis = await db
    .prepare(
      `SELECT v.vacuna, v.lote, v.fecha_hora, vet.nombre AS vet_nombre, c.nombre AS campania
       FROM vacunacion v
       JOIN veterinario vet ON vet.id_veterinario = v.id_veterinario
       JOIN campania c ON c.id_campania = v.id_campania
       WHERE ${mascota ? 'v.id_mascota = ?' : 'v.id_vacunacion = ?'}
       ORDER BY v.fecha_hora ASC`,
    )
    .all(mascota ? mascota.id_mascota : v.id_vacunacion)

  const nombreArchivo = `carnet-${String(v.animal_nombre).normalize('NFD').replace(/[^a-zA-Z0-9]+/g, '-').replace(/^-|-$/g, '').toLowerCase() || 'animal'}-${v.id_vacunacion}.pdf`
  res.setHeader('Content-Type', 'application/pdf')
  res.setHeader('Content-Disposition', `attachment; filename="${nombreArchivo}"`)

  const doc = new PDFDocument({ size: 'A4', margin: 40, info: { Title: 'Carnet de Vacunación', Author: 'ReCo Sizoo' } })
  doc.pipe(res)
  const ANCHO = doc.page.width - 80
  const AZUL = '#1859A8'

  // Cabecera institucional (monocromática: el carnet se imprime en blanco y negro)
  const LOGO_NEGRO = join(dirname(fileURLToPath(import.meta.url)), '..', 'public', 'logo-muni-negro.png')
  if (existsSync(LOGO_NEGRO)) {
    doc.image(LOGO_NEGRO, 40, 34, { width: 128 })
    doc.font('Helvetica-Bold').fontSize(11).fillColor('#000000').text('Área de Zoonosis', 184, 52)
  } else {
    doc.font('Helvetica-Bold').fontSize(11).fillColor('#000000').text('MUNICIPALIDAD DE COLONIA CAROYA', 40, 40)
    doc.font('Helvetica').fontSize(10).text('Área de Zoonosis')
  }
  doc.font('Helvetica-Bold').fontSize(18).fillColor(AZUL).text('CARNET DE VACUNACIÓN', 40, 40, { width: ANCHO, align: 'right' })
  doc.font('Helvetica').fontSize(10).fillColor('#000000').text(`N° CV-${String(v.id_vacunacion).padStart(6, '0')}`, 40, 64, { width: ANCHO, align: 'right' })
  doc.moveTo(40, 88).lineTo(40 + ANCHO, 88).lineWidth(1.5).strokeColor(AZUL).stroke()

  // Datos del animal y del tutor
  const campo = (etiqueta, valor, x, y, ancho) => {
    doc.font('Helvetica').fontSize(8).fillColor('#595959').text(etiqueta.toUpperCase(), x, y, { width: ancho })
    doc.font('Helvetica-Bold').fontSize(11).fillColor('#000000').text(String(valor || '—'), x, y + 11, { width: ancho })
  }
  const mitad = ANCHO / 2 - 10
  doc.font('Helvetica-Bold').fontSize(12).fillColor(AZUL).text('Datos del animal', 40, 104)
  campo('Nombre', v.animal_nombre, 40, 124, mitad)
  campo('Especie', v.especie, 40 + mitad + 20, 124, mitad)
  campo('Sexo', mascota ? (mascota.sexo === 'M' ? 'Macho' : 'Hembra') : null, 40, 158, mitad)
  campo('Fecha de nacimiento', mascota ? fechaAR(mascota.fecha_nacimiento) : null, 40 + mitad + 20, 158, mitad)
  campo('Microchip', mascota?.microchip, 40, 192, mitad)

  doc.font('Helvetica-Bold').fontSize(12).fillColor(AZUL).text('Datos del tutor', 40, 236)
  campo('Nombre', mascota ? mascota.tutor : v.tutor_nombre, 40, 256, mitad)
  campo('DNI', mascota?.dni, 40 + mitad + 20, 256, mitad)
  campo('Teléfono', mascota ? mascota.telefono : v.tutor_telefono, 40, 290, mitad)
  campo('Domicilio', mascota?.domicilio, 40 + mitad + 20, 290, mitad)

  // Tabla de dosis
  doc.font('Helvetica-Bold').fontSize(12).fillColor(AZUL).text('Dosis aplicadas', 40, 336)
  const columnas = [
    { titulo: 'Fecha', x: 40, ancho: 70 },
    { titulo: 'Vacuna', x: 115, ancho: 100 },
    { titulo: 'Lote', x: 220, ancho: 80 },
    { titulo: 'Campaña', x: 305, ancho: 130 },
    { titulo: 'Veterinario/a', x: 440, ancho: 115 },
  ]
  const encabezado = (y) => {
    doc.rect(40, y, ANCHO, 20).fill('#EEF3F9')
    doc.font('Helvetica-Bold').fontSize(9).fillColor('#000000')
    for (const c of columnas) doc.text(c.titulo, c.x + 4, y + 6, { width: c.ancho - 6 })
    return y + 20
  }
  let y = encabezado(358)
  doc.font('Helvetica').fontSize(9)
  for (const d of dosis) {
    if (y > doc.page.height - 150) {
      doc.addPage()
      y = encabezado(40)
      doc.font('Helvetica').fontSize(9)
    }
    const valores = [fechaAR(d.fecha_hora), d.vacuna, d.lote, d.campania, d.vet_nombre]
    columnas.forEach((c, i) => doc.fillColor('#000000').text(valores[i], c.x + 4, y + 7, { width: c.ancho - 6, height: 12, ellipsis: true }))
    y += 24
    doc.moveTo(40, y).lineTo(40 + ANCHO, y).lineWidth(0.5).strokeColor('#CBD5E1').stroke()
  }

  // Pie: firma y datos de emisión
  const base = Math.max(y + 50, doc.page.height - 130)
  const pie = Math.min(base, doc.page.height - 110)
  doc.moveTo(330, pie).lineTo(40 + ANCHO, pie).lineWidth(0.8).strokeColor('#000000').stroke()
  doc.font('Helvetica').fontSize(9).fillColor('#000000').text('Firma y sello · Jefatura de Zoonosis', 330, pie + 4, { width: 40 + ANCHO - 330, align: 'center' })
  doc.fontSize(8).fillColor('#595959').text(`Emitido el ${ahora()} por ${req.usuario.usuario} · Documento generado por ReCo Sizoo`, 40, doc.page.height - 60, { width: ANCHO })
  doc.end()

  await auditar(req.usuario.usuario, 'EXPORTACIÓN', 'vacunacion', v.id_vacunacion, `Carnet de vacunación de ${v.animal_nombre}`)
})

// ---------- CU04 Gestión de Denuncias ----------

const MIME_EVIDENCIA = {
  'image/jpeg': { tipo: 'Foto', ext: 'jpg' },
  'image/png': { tipo: 'Foto', ext: 'png' },
  'image/webp': { tipo: 'Foto', ext: 'webp' },
  'audio/mpeg': { tipo: 'Audio', ext: 'mp3' },
  'audio/mp4': { tipo: 'Audio', ext: 'm4a' },
  'audio/wav': { tipo: 'Audio', ext: 'wav' },
  'audio/webm': { tipo: 'Audio', ext: 'webm' },
  'audio/ogg': { tipo: 'Audio', ext: 'ogg' },
}
const MAX_EVIDENCIA_BYTES = { Foto: 2 * 1024 * 1024, Audio: 8 * 1024 * 1024 }

function denunciaDTO(d) {
  return {
    id: d.id_denuncia,
    canal: d.canal,
    motivo: d.motivo,
    descripcion: d.descripcion,
    direccion: d.direccion,
    ubicacion: d.latitud != null ? { lat: d.latitud, lng: d.longitud } : null,
    denunciante: d.denunciante_dni || d.denunciante_nombre ? { dni: d.denunciante_dni, nombre: d.denunciante_nombre, telefono: d.denunciante_telefono } : null,
    animalDescripcion: d.animal_descripcion,
    fechaHora: d.fecha_hora,
    estado: d.estado,
    inspector: d.id_inspector ? { id: d.id_inspector, nombre: d.inspector_nombre } : null,
    actaInfraccion: d.acta_infraccion,
    cantidadEvidencias: d.cantidad_evidencias ?? 0,
  }
}

const SELECT_DENUNCIA = `
  SELECT d.*, u.nombre AS inspector_nombre, (SELECT COUNT(*) FROM denuncia_evidencia e WHERE e.id_denuncia = d.id_denuncia) AS cantidad_evidencias
  FROM denuncia d LEFT JOIN usuario u ON u.id_usuario = d.id_inspector`

async function buscarDenuncia(id) {
  const d = await db.prepare(`${SELECT_DENUNCIA} WHERE d.id_denuncia = ?`).get(Number(id))
  if (!d) fallar('La denuncia no existe.', 404)
  return d
}

// RF18: el Inspector solo accede a los casos que tiene asignados
function requiereAccesoDenuncia(req, d) {
  if (req.usuario.rol === INSPECTOR && d.id_inspector !== req.usuario.id) fallar('No tiene asignado este caso.', 403)
}

function validarDenuncia({ canal, motivo, descripcion, direccion, denunciante, animalDescripcion }) {
  if (!CANALES_DENUNCIA.includes(canal)) fallar('Seleccione el canal de ingreso del reclamo.')
  if (!MOTIVOS_DENUNCIA.includes(motivo)) fallar('Seleccione el motivo del reclamo.')
  const desc = String(descripcion ?? '').trim()
  if (desc.length < 10 || desc.length > 500) fallar('Describa el reclamo (entre 10 y 500 caracteres).')
  const dir = String(direccion ?? '').trim()
  if (dir.length < 3 || dir.length > 150) fallar('Ingrese la dirección o referencia del lugar del hecho.')
  const dni = String(denunciante?.dni ?? '').replace(/\D/g, '')
  if (dni && !/^\d{7,8}$/.test(dni)) fallar('El DNI del denunciante debe tener 7 u 8 dígitos.')
  const animal = String(animalDescripcion ?? '').trim()
  if (animal.length > 300) fallar('La descripción del animal no puede superar los 300 caracteres.')
  return {
    canal,
    motivo,
    descripcion: desc,
    direccion: dir,
    denuncianteDni: dni || null,
    denuncianteNombre: String(denunciante?.nombre ?? '').trim() || null,
    denuncianteTelefono: String(denunciante?.telefono ?? '').trim() || null,
    animalDescripcion: animal || null,
  }
}

// CU04.1: alta de un ticket (reclamo ingresado por el Bot de WhatsApp, Mesa de Entradas o portal)
api.get('/denuncias', requiereRol(ADMIN, ADMINISTRATIVO, INSPECTOR), async (req, res) => {
  const { estado, q } = req.query
  const condiciones = []
  const params = []
  if (req.usuario.rol === INSPECTOR) {
    condiciones.push('d.id_inspector = ?')
    params.push(req.usuario.id)
  }
  if (estado) {
    condiciones.push('d.estado = ?')
    params.push(estado)
  }
  if (q) {
    condiciones.push('(d.descripcion ILIKE ? OR d.direccion ILIKE ? OR d.denunciante_nombre ILIKE ?)')
    const texto = `%${q}%`
    params.push(texto, texto, texto)
  }
  const where = condiciones.length ? `WHERE ${condiciones.join(' AND ')}` : ''
  res.json((await db.prepare(`${SELECT_DENUNCIA} ${where} ORDER BY d.fecha_hora DESC`).all(...params)).map(denunciaDTO))
})

api.get('/denuncias/:id', requiereRol(ADMIN, ADMINISTRATIVO, INSPECTOR), async (req, res) => {
  const d = await buscarDenuncia(req.params.id)
  requiereAccesoDenuncia(req, d)
  const evidencias = await db
    .prepare('SELECT id_evidencia AS id, tipo, archivo, tipo_mime AS "tipoMime", fecha_hora AS "fechaHora", usuario FROM denuncia_evidencia WHERE id_denuncia = ? ORDER BY id_evidencia')
    .all(d.id_denuncia)
  const historial = await db
    .prepare('SELECT estado_anterior AS "estadoAnterior", estado_nuevo AS "estadoNuevo", fecha_hora AS "fechaHora", usuario, detalle FROM denuncia_historial WHERE id_denuncia = ? ORDER BY id_historial')
    .all(d.id_denuncia)
  res.json({ ...denunciaDTO(d), evidencias: evidencias.map((e) => ({ ...e, url: `/uploads/${e.archivo}` })), historial })
})

// Alta compartida por el formulario interno (staff) y el Portal Web público (sin sesión)
async function registrarDenuncia(datos, { latitud = null, longitud = null, usuarioAlta }) {
  return transaccion(async () => {
    const r = await db
      .prepare(
        `INSERT INTO denuncia (canal, motivo, descripcion, direccion, latitud, longitud, denunciante_dni, denunciante_nombre, denunciante_telefono, animal_descripcion, fecha_hora, estado, usuario_alta)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'Pendiente', ?) RETURNING id_denuncia AS id`,
      )
      .run(
        datos.canal,
        datos.motivo,
        datos.descripcion,
        datos.direccion,
        latitud,
        longitud,
        datos.denuncianteDni,
        datos.denuncianteNombre,
        datos.denuncianteTelefono,
        datos.animalDescripcion,
        ahora(),
        usuarioAlta,
      )
    await db.prepare('INSERT INTO denuncia_historial (id_denuncia, estado_anterior, estado_nuevo, fecha_hora, usuario, detalle) VALUES (?, NULL, ?, ?, ?, ?)').run(
      r.lastInsertRowid,
      'Pendiente',
      ahora(),
      usuarioAlta,
      `Ticket generado (${datos.canal})`,
    )
    await auditar(usuarioAlta, 'ALTA', 'denuncia', r.lastInsertRowid, `${datos.motivo} · ${datos.direccion}`)
    return r.lastInsertRowid
  })
}

api.post('/denuncias', requiereRol(ADMIN, ADMINISTRATIVO), async (req, res) => {
  const datos = validarDenuncia(req.body ?? {})
  const id = await registrarDenuncia(datos, { usuarioAlta: req.usuario.usuario })
  res.status(201).json(denunciaDTO(await buscarDenuncia(id)))
})

// CU04.2: derivar el caso a un inspector
api.patch('/denuncias/:id/inspector', requiereRol(ADMIN, ADMINISTRATIVO), async (req, res) => {
  const d = await buscarDenuncia(req.params.id)
  const insp = await db.prepare("SELECT * FROM usuario WHERE id_usuario = ? AND rol = 'Inspector' AND activo = 1").get(Number(req.body?.idInspector))
  if (!insp) fallar('Seleccione un inspector activo.')
  await transaccion(async () => {
    await db.prepare('UPDATE denuncia SET id_inspector = ? WHERE id_denuncia = ?').run(insp.id_usuario, d.id_denuncia)
    await auditar(req.usuario.usuario, 'MODIFICACIÓN', 'denuncia', d.id_denuncia, `Asignado a ${insp.nombre}`)
  })
  res.json(denunciaDTO(await buscarDenuncia(d.id_denuncia)))
})

// CU04.3: evidencia multimedia (fotos y notas de voz) cargada desde el lugar del hecho
api.post('/denuncias/:id/evidencia', requiereRol(ADMIN, ADMINISTRATIVO, INSPECTOR), async (req, res) => {
  const d = await buscarDenuncia(req.params.id)
  requiereAccesoDenuncia(req, d)
  if (d.estado === 'Cerrado') fallar('El caso ya está cerrado; no se puede agregar evidencia.', 409)
  const archivos = req.body?.archivos
  if (!Array.isArray(archivos) || archivos.length < 1) fallar('Adjunte al menos una foto o nota de voz.')
  if (archivos.length > 5) fallar('Puede adjuntar hasta 5 archivos por vez.')
  const procesados = archivos.map((f) => {
    const [, mime, base64] = String(f?.dataUrl ?? '').match(/^data:([\w/+-]+);base64,(.+)$/) ?? []
    const info = MIME_EVIDENCIA[mime]
    if (!info) fallar('Solo se admiten fotos (JPG/PNG/WEBP) o audios (MP3/M4A/WAV/WEBM/OGG).')
    const datos = Buffer.from(base64, 'base64')
    if (datos.length > MAX_EVIDENCIA_BYTES[info.tipo]) fallar(`Cada ${info.tipo.toLowerCase()} puede pesar como máximo ${MAX_EVIDENCIA_BYTES[info.tipo] / (1024 * 1024)} MB.`)
    return { mime, tipo: info.tipo, datos, archivo: `den-${randomUUID()}.${info.ext}` }
  })

  mkdirSync(UPLOADS_PATH, { recursive: true })
  for (const a of procesados) writeFileSync(join(UPLOADS_PATH, a.archivo), a.datos)
  try {
    await transaccion(async () => {
      const ins = db.prepare('INSERT INTO denuncia_evidencia (id_denuncia, tipo, archivo, tipo_mime, fecha_hora, usuario) VALUES (?, ?, ?, ?, ?, ?)')
      for (const a of procesados) await ins.run(d.id_denuncia, a.tipo, a.archivo, a.mime, ahora(), req.usuario.usuario)
      await auditar(req.usuario.usuario, 'ALTA', 'denuncia_evidencia', d.id_denuncia, `${procesados.length} archivo(s) adjuntado(s)`)
    })
  } catch (err) {
    // Si la base no registró el alta, no deben quedar archivos huérfanos
    for (const a of procesados) rmSync(join(UPLOADS_PATH, a.archivo), { force: true })
    throw err
  }
  res.status(201).json(denunciaDTO(await buscarDenuncia(d.id_denuncia)))
})

// CU04.4: actualización del estado del reclamo (RF15: labrado de acta al notificar)
api.patch('/denuncias/:id/estado', requiereRol(ADMIN, ADMINISTRATIVO, INSPECTOR), async (req, res) => {
  const d = await buscarDenuncia(req.params.id)
  requiereAccesoDenuncia(req, d)
  const { estado, actaInfraccion = '', detalle = '' } = req.body ?? {}
  if (!ESTADOS_DENUNCIA.includes(estado)) fallar('Estado desconocido.')
  if (!(TRANSICIONES_DENUNCIA[d.estado] ?? []).includes(estado)) fallar(`Transición no permitida: un caso "${d.estado}" no puede pasar a "${estado}".`, 409)
  if (estado === 'Notificado' && !String(actaInfraccion).trim()) fallar('Indique el acta de infracción (Ordenanza 2124/17) al notificar al propietario.')

  await transaccion(async () => {
    await db.prepare('UPDATE denuncia SET estado = ?, acta_infraccion = COALESCE(?, acta_infraccion) WHERE id_denuncia = ?').run(
      estado,
      String(actaInfraccion).trim() || null,
      d.id_denuncia,
    )
    await db.prepare('INSERT INTO denuncia_historial (id_denuncia, estado_anterior, estado_nuevo, fecha_hora, usuario, detalle) VALUES (?, ?, ?, ?, ?, ?)').run(
      d.id_denuncia,
      d.estado,
      estado,
      ahora(),
      req.usuario.usuario,
      String(detalle).trim() || null,
    )
    await auditar(req.usuario.usuario, 'MODIFICACIÓN', 'denuncia', d.id_denuncia, `Estado: ${d.estado} → ${estado}`)
  })
  res.json(denunciaDTO(await buscarDenuncia(d.id_denuncia)))
})

// ---------- CU05.1 Generar Mapa de Calor Territorial ----------
// RF16: densidad de denuncias georreferenciadas (solo las cargadas desde el Portal Web, CU04.1,
// tienen coordenadas; las de Bot WhatsApp/Mesa de Entradas solo tienen la dirección en texto) más
// las zonas de campañas de vacunación que cargaron ubicación (CU03.1, también opcional).
api.get('/reportes/mapa-calor', requiereRol(ADMIN), async (req, res) => {
  const denuncias = await db
    .prepare(
      `SELECT latitud AS lat, longitud AS lng, motivo, estado, fecha_hora AS "fechaHora"
       FROM denuncia WHERE latitud IS NOT NULL AND longitud IS NOT NULL ORDER BY fecha_hora DESC`,
    )
    .all()
  const campanias = await db
    .prepare(
      `SELECT c.id_campania AS id, c.nombre, c.especie, c.estado, c.meta_dosis AS "metaDosis", c.latitud AS lat, c.longitud AS lng,
              (SELECT COUNT(*) FROM vacunacion v WHERE v.id_campania = c.id_campania) AS "dosisAplicadas"
       FROM campania c WHERE c.latitud IS NOT NULL AND c.longitud IS NOT NULL ORDER BY c.fecha_inicio DESC`,
    )
    .all()
  res.json({ denuncias, campanias })
})

// ---------- CU05.2 Exportar Reporte Epidemiológico ----------
// RF17: reporte estadístico consolidado (campañas de vacunación + denuncias) para elevar a
// Epidemiología provincial, en PDF o Excel.
async function construirReporteConsolidado() {
  const campanias = (
    await db
      .prepare(
        `SELECT c.*, (SELECT COUNT(*) FROM vacunacion v WHERE v.id_campania = c.id_campania) AS dosis_aplicadas
       FROM campania c ORDER BY c.fecha_inicio DESC`,
      )
      .all()
  ).map((c) => ({
    nombre: c.nombre,
    especie: c.especie,
    lugar: c.lugar,
    estado: c.estado,
    fechaInicio: c.fecha_inicio,
    fechaFin: c.fecha_fin,
    metaDosis: c.meta_dosis,
    dosisAplicadas: c.dosis_aplicadas,
  }))

  const dosisPorVacuna = await db.prepare('SELECT vacuna, COUNT(*) AS cantidad FROM vacunacion GROUP BY vacuna ORDER BY cantidad DESC').all()
  const denunciasPorEstado = await db.prepare('SELECT estado, COUNT(*) AS cantidad FROM denuncia GROUP BY estado ORDER BY cantidad DESC').all()
  const denunciasPorMotivo = await db.prepare('SELECT motivo, COUNT(*) AS cantidad FROM denuncia GROUP BY motivo ORDER BY cantidad DESC').all()
  const denunciasPorCanal = await db.prepare('SELECT canal, COUNT(*) AS cantidad FROM denuncia GROUP BY canal ORDER BY cantidad DESC').all()

  return {
    generadoEl: ahora(),
    campanias,
    dosisPorVacuna,
    totalDosis: dosisPorVacuna.reduce((acc, d) => acc + d.cantidad, 0),
    denunciasPorEstado,
    denunciasPorMotivo,
    denunciasPorCanal,
    totalDenuncias: denunciasPorEstado.reduce((acc, d) => acc + d.cantidad, 0),
  }
}

api.get('/reportes/consolidado', requiereRol(ADMIN), async (req, res) => {
  res.json(await construirReporteConsolidado())
})

api.get('/reportes/exportar.xlsx', requiereRol(ADMIN), async (req, res) => {
  const r = await construirReporteConsolidado()
  const libro = new ExcelJS.Workbook()
  libro.creator = 'ReCo Sizoo'
  libro.created = new Date()

  const resumen = libro.addWorksheet('Resumen')
  resumen.columns = [
    { header: 'Indicador', key: 'k', width: 42 },
    { header: 'Valor', key: 'v', width: 24 },
  ]
  resumen.getRow(1).font = { bold: true }
  resumen.addRows([
    { k: 'Reporte epidemiológico consolidado — ReCo Sizoo', v: '' },
    { k: 'Generado el', v: r.generadoEl },
    { k: 'Total de dosis aplicadas (todas las campañas)', v: r.totalDosis },
    { k: 'Total de reclamos recibidos', v: r.totalDenuncias },
  ])

  const hojaCampanias = libro.addWorksheet('Campañas de Vacunación')
  hojaCampanias.columns = [
    { header: 'Campaña', key: 'nombre', width: 28 },
    { header: 'Especie', key: 'especie', width: 12 },
    { header: 'Lugar', key: 'lugar', width: 24 },
    { header: 'Estado', key: 'estado', width: 14 },
    { header: 'Inicio', key: 'fechaInicio', width: 14 },
    { header: 'Fin', key: 'fechaFin', width: 14 },
    { header: 'Meta de dosis', key: 'metaDosis', width: 14 },
    { header: 'Dosis aplicadas', key: 'dosisAplicadas', width: 16 },
    { header: '% cumplimiento', key: 'cumplimiento', width: 16 },
  ]
  hojaCampanias.getRow(1).font = { bold: true }
  for (const c of r.campanias) {
    hojaCampanias.addRow({ ...c, cumplimiento: c.metaDosis ? `${Math.round((c.dosisAplicadas / c.metaDosis) * 100)}%` : '—' })
  }

  const hojaVacunas = libro.addWorksheet('Dosis por Vacuna')
  hojaVacunas.columns = [
    { header: 'Vacuna', key: 'vacuna', width: 24 },
    { header: 'Dosis aplicadas', key: 'cantidad', width: 18 },
  ]
  hojaVacunas.getRow(1).font = { bold: true }
  hojaVacunas.addRows(r.dosisPorVacuna)

  const hojaDenuncias = libro.addWorksheet('Denuncias')
  hojaDenuncias.columns = [
    { header: 'Categoría', key: 'cat', width: 22 },
    { header: 'Valor', key: 'val', width: 34 },
    { header: 'Cantidad', key: 'cantidad', width: 14 },
  ]
  hojaDenuncias.getRow(1).font = { bold: true }
  for (const d of r.denunciasPorEstado) hojaDenuncias.addRow({ cat: 'Por estado', val: d.estado, cantidad: d.cantidad })
  for (const d of r.denunciasPorMotivo) hojaDenuncias.addRow({ cat: 'Por motivo', val: d.motivo, cantidad: d.cantidad })
  for (const d of r.denunciasPorCanal) hojaDenuncias.addRow({ cat: 'Por canal de ingreso', val: d.canal, cantidad: d.cantidad })

  res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet')
  res.setHeader('Content-Disposition', `attachment; filename="reco-sizoo-reporte-${fechaISO()}.xlsx"`)
  await libro.xlsx.write(res)
  await auditar(req.usuario.usuario, 'EXPORTACIÓN', 'reporte', null, 'Reporte epidemiológico consolidado (Excel)')
  res.end()
})

api.get('/reportes/exportar.pdf', requiereRol(ADMIN), async (req, res) => {
  const r = await construirReporteConsolidado()
  res.setHeader('Content-Type', 'application/pdf')
  res.setHeader('Content-Disposition', `attachment; filename="reco-sizoo-reporte-${fechaISO()}.pdf"`)

  const doc = new PDFDocument({ margin: 50 })
  doc.pipe(res)

  // Logo municipal monocromático azul para cabeceras de reportes (manual de marca)
  const LOGO_AZUL = join(dirname(fileURLToPath(import.meta.url)), '..', 'public', 'logo-muni-azul.png')
  if (existsSync(LOGO_AZUL)) {
    doc.image(LOGO_AZUL, (doc.page.width - 150) / 2, 40, { width: 150 })
    doc.y = 106
  }
  doc.fontSize(16).font('Helvetica-Bold').text('Reporte Epidemiológico Consolidado', { align: 'center' })
  doc.fontSize(10).font('Helvetica').fillColor('#595959').text('Municipalidad de Colonia Caroya · ReCo Sizoo', { align: 'center' })
  doc.text(`Generado el ${r.generadoEl}`, { align: 'center' })
  doc.moveDown(1.5)

  const tabla = (titulo, filas, encabezados) => {
    doc.fillColor('#1859A8').fontSize(13).font('Helvetica-Bold').text(titulo)
    doc.moveDown(0.3)
    doc.fillColor('#000000').fontSize(10).font('Helvetica-Bold')
    doc.text(encabezados.map((h) => h.label).join('    '))
    doc.font('Helvetica')
    if (filas.length === 0) {
      doc.fillColor('#595959').text('Sin datos registrados.')
    } else {
      for (const fila of filas) {
        doc.fillColor('#000000').text(encabezados.map((h) => String(fila[h.key] ?? '—')).join('    '))
      }
    }
    doc.moveDown(1)
  }

  tabla('Resumen general', [
    { k: 'Total de dosis aplicadas', v: r.totalDosis },
    { k: 'Total de reclamos recibidos', v: r.totalDenuncias },
    { k: 'Campañas registradas', v: r.campanias.length },
  ], [{ label: 'Indicador', key: 'k' }, { label: 'Valor', key: 'v' }])

  tabla(
    'Campañas de vacunación',
    r.campanias.map((c) => ({
      ...c,
      cumplimiento: c.metaDosis ? `${Math.round((c.dosisAplicadas / c.metaDosis) * 100)}%` : '—',
    })),
    [
      { label: 'Campaña', key: 'nombre' },
      { label: 'Especie', key: 'especie' },
      { label: 'Estado', key: 'estado' },
      { label: 'Meta', key: 'metaDosis' },
      { label: 'Aplicadas', key: 'dosisAplicadas' },
      { label: '% Cumpl.', key: 'cumplimiento' },
    ],
  )

  tabla('Dosis aplicadas por vacuna', r.dosisPorVacuna, [
    { label: 'Vacuna', key: 'vacuna' },
    { label: 'Cantidad', key: 'cantidad' },
  ])

  tabla('Reclamos por estado', r.denunciasPorEstado, [
    { label: 'Estado', key: 'estado' },
    { label: 'Cantidad', key: 'cantidad' },
  ])
  tabla('Reclamos por motivo', r.denunciasPorMotivo, [
    { label: 'Motivo', key: 'motivo' },
    { label: 'Cantidad', key: 'cantidad' },
  ])
  tabla('Reclamos por canal de ingreso', r.denunciasPorCanal, [
    { label: 'Canal', key: 'canal' },
    { label: 'Cantidad', key: 'cantidad' },
  ])

  await auditar(req.usuario.usuario, 'EXPORTACIÓN', 'reporte', null, 'Reporte epidemiológico consolidado (PDF)')
  doc.end()
})

// ---------- RF19 Auditoría ----------
api.get('/auditoria', requiereRol(ADMIN), async (req, res) => {
  res.json(
    await db
      .prepare(
        `SELECT id_auditoria AS id, fecha_hora AS "fechaHora", usuario, accion, entidad, id_entidad AS "idEntidad", detalle
         FROM auditoria ORDER BY id_auditoria DESC LIMIT 200`,
      )
      .all(),
  )
})

// ---------- CU06.2 Gestión de Usuarios y Roles ----------

const RE_USUARIO = /^[a-z0-9.]{3,20}$/

function usuarioDTO(u) {
  return {
    id: u.id_usuario,
    usuario: u.usuario,
    nombre: u.nombre,
    rol: u.rol,
    activo: Boolean(u.activo),
    matricula: u.matricula ?? null,
  }
}

const SELECT_USUARIO = `
  SELECT u.*, v.matricula
  FROM usuario u
  LEFT JOIN veterinario v ON v.id_veterinario = u.id_veterinario`

async function buscarUsuario(id) {
  const u = await db.prepare(`${SELECT_USUARIO} WHERE u.id_usuario = ?`).get(Number(id))
  if (!u) fallar('El usuario no existe.', 404)
  return u
}

// Valida los campos comunes a alta y edición; la matrícula solo se exige para el rol Veterinario
function validarUsuario({ usuario, nombre, rol, matricula }, esNuevo) {
  const u = String(usuario ?? '').trim().toLowerCase()
  if (esNuevo && !RE_USUARIO.test(u)) fallar('El usuario de acceso debe tener entre 3 y 20 caracteres (minúsculas, números o puntos).')
  const n = String(nombre ?? '').trim()
  if (n.length < 3 || n.length > 80 || !RE_NOMBRE.test(n)) fallar('Ingrese el nombre y apellido (solo letras, entre 3 y 80 caracteres).')
  if (!ROLES_VALIDOS.includes(rol)) fallar('Seleccione un rol válido.')
  let mat = null
  if (rol === VETERINARIO) {
    mat = String(matricula ?? '').trim()
    if (mat.length < 3 || mat.length > 20) fallar('Ingrese la matrícula profesional del veterinario.')
  }
  return { usuario: u, nombre: n, rol, matricula: mat }
}

api.get('/usuarios', requiereRol(ADMIN), async (req, res) => {
  res.json((await db.prepare(`${SELECT_USUARIO} ORDER BY u.activo DESC, u.nombre`).all()).map(usuarioDTO))
})

// RF18: alta de usuarios del sistema con su rol
api.post('/usuarios', requiereRol(ADMIN), async (req, res) => {
  const { password } = req.body ?? {}
  const datos = validarUsuario(req.body ?? {}, true)
  if (!password || password.length < 6) fallar('La contraseña debe tener al menos 6 caracteres.')
  if (await db.prepare('SELECT 1 FROM usuario WHERE usuario = ?').get(datos.usuario)) fallar('Ya existe un usuario con ese nombre de acceso.', 409)
  if (datos.matricula && (await db.prepare('SELECT 1 FROM veterinario WHERE matricula = ?').get(datos.matricula)))
    fallar(`Ya existe un veterinario registrado con la matrícula ${datos.matricula}.`, 409)

  const id = await transaccion(async () => {
    const idVeterinario = datos.matricula
      ? (await db.prepare('INSERT INTO veterinario (matricula, nombre) VALUES (?, ?) RETURNING id_veterinario AS id').run(datos.matricula, datos.nombre)).lastInsertRowid
      : null
    const { hash, salt } = hashPassword(password)
    const nuevo = (
      await db
        .prepare('INSERT INTO usuario (usuario, nombre, rol, password_hash, password_salt, id_veterinario) VALUES (?, ?, ?, ?, ?, ?) RETURNING id_usuario AS id')
        .run(datos.usuario, datos.nombre, datos.rol, hash, salt, idVeterinario)
    ).lastInsertRowid
    await auditar(req.usuario.usuario, 'ALTA', 'usuario', nuevo, `${datos.nombre} (${datos.rol})`)
    return nuevo
  })
  res.status(201).json(usuarioDTO(await buscarUsuario(id)))
})

// RF18: edición de datos, rol, matrícula, estado activo/inactivo y restablecimiento de contraseña
api.put('/usuarios/:id', requiereRol(ADMIN), async (req, res) => {
  const u = await buscarUsuario(req.params.id)
  const { activo = Boolean(u.activo), password } = req.body ?? {}
  const datos = validarUsuario({ usuario: u.usuario, ...req.body }, false)

  if (u.id_usuario === req.usuario.id && !activo) fallar('No puede desactivar su propia cuenta.')
  if (u.rol === ADMIN && (datos.rol !== ADMIN || !activo)) {
    const otrosAdmins = (
      await db.prepare('SELECT COUNT(*) AS n FROM usuario WHERE rol = ? AND activo = 1 AND id_usuario != ?').get(ADMIN, u.id_usuario)
    ).n
    if (otrosAdmins === 0) fallar('Debe existir al menos un Administrador activo.')
  }
  if (password && password.length < 6) fallar('La contraseña debe tener al menos 6 caracteres.')
  if (datos.matricula && !u.id_veterinario) {
    const otro = await db.prepare('SELECT 1 FROM veterinario WHERE matricula = ?').get(datos.matricula)
    if (otro) fallar(`Ya existe un veterinario registrado con la matrícula ${datos.matricula}.`, 409)
  }

  await transaccion(async () => {
    let idVeterinario = u.id_veterinario
    if (datos.matricula) {
      if (idVeterinario) await db.prepare('UPDATE veterinario SET matricula = ?, nombre = ? WHERE id_veterinario = ?').run(datos.matricula, datos.nombre, idVeterinario)
      else idVeterinario = (await db.prepare('INSERT INTO veterinario (matricula, nombre) VALUES (?, ?) RETURNING id_veterinario AS id').run(datos.matricula, datos.nombre)).lastInsertRowid
    } else {
      idVeterinario = null
    }
    await db.prepare('UPDATE usuario SET nombre = ?, rol = ?, activo = ?, id_veterinario = ? WHERE id_usuario = ?').run(
      datos.nombre,
      datos.rol,
      activo ? 1 : 0,
      idVeterinario,
      u.id_usuario,
    )
    if (password) {
      const { hash, salt } = hashPassword(password)
      await db.prepare('UPDATE usuario SET password_hash = ?, password_salt = ? WHERE id_usuario = ?').run(hash, salt, u.id_usuario)
    }
    const cambios = []
    if (u.nombre !== datos.nombre) cambios.push(`nombre: ${datos.nombre}`)
    if (u.rol !== datos.rol) cambios.push(`rol: ${u.rol} → ${datos.rol}`)
    if (Boolean(u.activo) !== activo) cambios.push(activo ? 'reactivado' : 'desactivado')
    if (password) cambios.push('contraseña restablecida')
    await auditar(req.usuario.usuario, 'MODIFICACIÓN', 'usuario', u.id_usuario, cambios.join(', ') || 'sin cambios')
  })
  res.json(usuarioDTO(await buscarUsuario(u.id_usuario)))
})

app.use('/uploads', express.static(UPLOADS_PATH))
app.use('/api', api)
app.use('/api', (req, res) => res.status(404).json({ error: 'Ruta inexistente.' }))

// En producción el mismo servidor entrega el frontend compilado (npm run build)
const DIST = join(dirname(fileURLToPath(import.meta.url)), '..', 'dist')
if (existsSync(DIST)) {
  app.use(
    express.static(DIST, {
      // El service worker nunca debe quedar cacheado, para que las actualizaciones lleguen
      setHeaders: (res, ruta) => {
        if (ruta.endsWith('sw.js')) res.setHeader('Cache-Control', 'no-cache')
      },
    }),
  )
  app.get('/{*ruta}', (req, res) => res.sendFile(join(DIST, 'index.html')))
}

// eslint-disable-next-line no-unused-vars
app.use((err, req, res, next) => {
  if (err instanceof ErrorNegocio) return res.status(err.status).json({ error: err.message })
  console.error(err)
  res.status(500).json({ error: 'Error interno del servidor. La operación no se realizó.' })
})

app.listen(PUERTO, () => console.log(`API ReCo Sizoo escuchando en http://localhost:${PUERTO}`))
