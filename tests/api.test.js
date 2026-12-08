// Pruebas automáticas de la API de ReCo Sizoo (node:test, sin dependencias adicionales).
// Levantan el servidor real sobre una base SQLite temporal y verifican las reglas de negocio de la
// tesis. Cada prueba lleva en su nombre el requisito (RF/RNF) o caso de uso (CU) que respalda;
// la matriz completa está en docs/casos-de-prueba.md.
//
// Ejecutar con:  npm test
import { test, before, after } from 'node:test'
import assert from 'node:assert/strict'
import { spawn, spawnSync } from 'node:child_process'
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'
import { randomUUID } from 'node:crypto'

const RAIZ = join(dirname(fileURLToPath(import.meta.url)), '..')
const PUERTO = 3917
const BASE = `http://localhost:${PUERTO}/api`
// Base de pruebas separada de la de desarrollo: se resetea en cada corrida
const DATABASE_URL_TEST = process.env.DATABASE_URL_TEST || 'postgresql://reco_tesis:reco_tesis_dev@localhost:5432/reco_sizoo_tesis_test'

let servidor
let carpeta
const sesion = {} // usuario -> { token, usuario }
const ctx = {} // datos compartidos entre pruebas

// ---------- utilidades ----------

async function llamar(metodo, ruta, { token, cuerpo } = {}) {
  const headers = { 'Content-Type': 'application/json' }
  if (token) headers.Authorization = `Bearer ${token}`
  const res = await fetch(`${BASE}${ruta}`, { method: metodo, headers, body: cuerpo ? JSON.stringify(cuerpo) : undefined })
  const tipo = res.headers.get('content-type') ?? ''
  const datos = tipo.includes('json') ? await res.json() : Buffer.from(await res.arrayBuffer())
  return { status: res.status, datos, tipo }
}

const iso = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`

// Primer día hábil (lunes a viernes) a partir de hoy + `dias`
function diaHabil(dias) {
  const d = new Date()
  d.setDate(d.getDate() + dias)
  while (d.getDay() === 0 || d.getDay() === 6) d.setDate(d.getDate() + 1)
  return iso(d)
}

const haceMeses = (m) => {
  const d = new Date()
  d.setMonth(d.getMonth() - m)
  return iso(d)
}

async function login(usuario, password) {
  const r = await llamar('POST', '/login', { cuerpo: { usuario, password } })
  assert.equal(r.status, 200, `login de ${usuario}`)
  sesion[usuario] = { token: r.datos.token, usuario: r.datos.usuario }
}

const NOMBRES = ['Rocco', 'Luna', 'Mila', 'Bruno', 'Kira', 'Simba', 'Nina', 'Thor', 'Lola', 'Max', 'Coco', 'Bella', 'Toby', 'Maya', 'Duke', 'Olivia', 'Rex', 'Lucky', 'Frida', 'Nube', 'Pipa', 'Tango']
let contadorNombres = 0

async function crearMascota(extra = {}) {
  const r = await llamar('POST', '/mascotas', {
    token: sesion.admin.token,
    cuerpo: { dni: ctx.dni, nombre: NOMBRES[contadorNombres++], especie: 'Canino', sexo: 'M', fechaNacimiento: haceMeses(24), peso: 12, ...extra },
  })
  assert.equal(r.status, 201, `alta de mascota: ${JSON.stringify(r.datos)}`)
  return r.datos
}

async function asignarTurno(mascotaId, extra = {}) {
  return llamar('POST', '/turnos', {
    token: sesion.mesa.token,
    cuerpo: { mascotaId, sedeId: ctx.sede.id, fecha: ctx.fecha, hora: '08:00', ...extra },
  })
}

// ---------- ciclo de vida del servidor de prueba ----------

before(async () => {
  carpeta = mkdtempSync(join(tmpdir(), 'reco-sizoo-test-'))
  const envBase = { ...process.env, DATABASE_URL: DATABASE_URL_TEST, RECO_UPLOADS: join(carpeta, 'uploads') }
  // Deja la base de pruebas limpia antes de cada corrida (DROP + recreación del esquema y los datos
  // de ejemplo), para que los tests nunca dependan de lo que haya quedado de una corrida anterior
  const reinicio = spawnSync(process.execPath, ['--disable-warning=ExperimentalWarning', 'server/reset.js'], { cwd: RAIZ, env: envBase })
  assert.equal(reinicio.status, 0, `no se pudo reiniciar la base de pruebas: ${reinicio.stderr}`)
  servidor = spawn(process.execPath, ['--disable-warning=ExperimentalWarning', 'server/index.js'], {
    cwd: RAIZ,
    env: { ...envBase, PORT: String(PUERTO) },
    stdio: 'ignore',
  })
  let listo = false
  for (let i = 0; i < 60 && !listo; i++) {
    try {
      await fetch(`${BASE}/me`)
      listo = true
    } catch {
      await new Promise((r) => setTimeout(r, 250))
    }
  }
  assert.ok(listo, 'el servidor de prueba no arrancó')

  await login('admin', 'admin123')
  await login('mesa', 'mesa123')
  await login('lbustos', 'vet123')
  await login('mrodriguez', 'insp123')

  const cat = await llamar('GET', '/catalogos', { token: sesion.admin.token })
  // Sede con el cupo diario más chico: permite agotar el cupo con pocas mascotas
  ctx.sede = [...cat.datos.sedes].sort((a, b) => a.cupoDiario - b.cupoDiario)[0]
  ctx.fecha = diaHabil(7)
  ctx.dni = '30111222'

  const c = await llamar('POST', '/ciudadanos', {
    token: sesion.mesa.token,
    cuerpo: { dni: ctx.dni, nombre: 'Tutor de Prueba', telefono: '3525 123456', domicilio: 'Calle Falsa 123' },
  })
  assert.equal(c.status, 201)
})

after(async () => {
  if (servidor) {
    const salio = new Promise((resolver) => servidor.once('exit', resolver))
    servidor.kill()
    await salio
  }
  try {
    if (carpeta) rmSync(carpeta, { recursive: true, force: true, maxRetries: 5, retryDelay: 100 })
  } catch {
    // la carpeta temporal la limpia el sistema operativo
  }
})

// ---------- CU06.1 / RF18 / RNF03: seguridad ----------

test('CU06.1 / RNF03: rechaza credenciales incorrectas con 401', async () => {
  const r = await llamar('POST', '/login', { cuerpo: { usuario: 'admin', password: 'incorrecta' } })
  assert.equal(r.status, 401)
  assert.match(r.datos.error, /incorrectos/)
})

test('RNF03: las rutas protegidas exigen sesión (401 sin token)', async () => {
  const r = await llamar('GET', '/turnos')
  assert.equal(r.status, 401)
})

test('CU06.1 / RF18: cada usuario inicia sesión con su rol', () => {
  assert.equal(sesion.admin.usuario.rol, 'Administrador')
  assert.equal(sesion.mesa.usuario.rol, 'Administrativo')
  assert.equal(sesion.lbustos.usuario.rol, 'Veterinario')
  assert.equal(sesion.mrodriguez.usuario.rol, 'Inspector')
})

test('RF18: los permisos dependen del rol (veterinario no registra ciudadanos; inspector no asigna turnos)', async () => {
  const a = await llamar('POST', '/ciudadanos', {
    token: sesion.lbustos.token,
    cuerpo: { dni: '30999888', nombre: 'Otra Persona', telefono: '3525 999888', domicilio: 'Calle 1' },
  })
  assert.equal(a.status, 403)
  const b = await llamar('POST', '/turnos', { token: sesion.mrodriguez.token, cuerpo: {} })
  assert.equal(b.status, 403)
})

// ---------- CU01: padrón ----------

test('CU01.1 / RF01: el DNI es único y debe tener 7 u 8 dígitos', async () => {
  const dup = await llamar('POST', '/ciudadanos', {
    token: sesion.mesa.token,
    cuerpo: { dni: ctx.dni, nombre: 'Tutor Repetido', telefono: '3525 123456', domicilio: 'Calle Falsa 123' },
  })
  assert.equal(dup.status, 409)
  const corto = await llamar('POST', '/ciudadanos', {
    token: sesion.mesa.token,
    cuerpo: { dni: '123', nombre: 'Tutor Corto', telefono: '3525 123456', domicilio: 'Calle Falsa 123' },
  })
  assert.equal(corto.status, 400)
})

test('CU01.2 / RF02: valida peso, fecha de nacimiento y mascota repetida del mismo tutor', async () => {
  const base = { dni: ctx.dni, nombre: 'Validada', especie: 'Canino', sexo: 'H', fechaNacimiento: haceMeses(12), peso: 8 }
  const pesoMalo = await llamar('POST', '/mascotas', { token: sesion.mesa.token, cuerpo: { ...base, peso: 500 } })
  assert.equal(pesoMalo.status, 400)
  const futura = await llamar('POST', '/mascotas', { token: sesion.mesa.token, cuerpo: { ...base, fechaNacimiento: diaHabil(30) } })
  assert.equal(futura.status, 400)
  const ok = await llamar('POST', '/mascotas', { token: sesion.mesa.token, cuerpo: base })
  assert.equal(ok.status, 201)
  const repetida = await llamar('POST', '/mascotas', { token: sesion.mesa.token, cuerpo: base })
  assert.equal(repetida.status, 409)
})

test('CU01.2: el microchip debe tener 15 dígitos y ser único', async () => {
  const malo = await llamar('POST', '/mascotas', {
    token: sesion.mesa.token,
    cuerpo: { dni: ctx.dni, nombre: 'Chipeada', especie: 'Felino', sexo: 'H', fechaNacimiento: haceMeses(12), peso: 4, microchip: '123' },
  })
  assert.equal(malo.status, 400)
  const chip = '900000000000001'
  await crearMascota({ microchip: chip })
  const repetido = await llamar('POST', '/mascotas', {
    token: sesion.mesa.token,
    cuerpo: { dni: ctx.dni, nombre: 'Chipeada', especie: 'Felino', sexo: 'H', fechaNacimiento: haceMeses(12), peso: 4, microchip: chip },
  })
  assert.equal(repetido.status, 409)
})

test('RF04: se busca el historial por microchip, nombre o DNI del tutor', async () => {
  const porChip = await llamar('GET', '/mascotas?q=900000000000001', { token: sesion.mesa.token })
  assert.equal(porChip.datos.length, 1)
  const porDni = await llamar('GET', `/mascotas?q=${ctx.dni}`, { token: sesion.mesa.token })
  assert.ok(porDni.datos.length >= 2)
})

// ---------- CU02.1: asignar turno ----------

test('CU02.1 / RF05.3: no asigna turno a una mascota de 6 meses o menos', async () => {
  const cachorra = await crearMascota({ fechaNacimiento: haceMeses(3) })
  const r = await asignarTurno(cachorra.id)
  assert.equal(r.status, 409)
  assert.match(r.datos.error, /edad mínima/i)
})

test('CU02.1: no asigna turno a una mascota ya castrada', async () => {
  const castrada = await crearMascota({ castrado: true })
  const r = await asignarTurno(castrada.id)
  assert.equal(r.status, 409)
  assert.match(r.datos.error, /castrad/i)
})

test('CU02.1: valida día hábil y horario de quirófano (07:00 a 13:00, cada 15 min)', async () => {
  const m = await crearMascota()
  const sabado = new Date(`${ctx.fecha}T12:00:00`)
  while (sabado.getDay() !== 6) sabado.setDate(sabado.getDate() + 1)
  assert.equal((await asignarTurno(m.id, { fecha: iso(sabado) })).status, 400)
  assert.equal((await asignarTurno(m.id, { hora: '15:00' })).status, 400)
  assert.equal((await asignarTurno(m.id, { hora: '08:10' })).status, 400)
})

test('CU02.1 / RF05: asigna el turno en estado Programado y descuenta un cupo', async () => {
  const antes = await llamar('GET', `/agenda?sede=${ctx.sede.id}&fecha=${ctx.fecha}`, { token: sesion.mesa.token })
  ctx.mascotaFlujo = await crearMascota()
  const r = await asignarTurno(ctx.mascotaFlujo.id, { hora: '09:00' })
  assert.equal(r.status, 201, JSON.stringify(r.datos))
  assert.equal(r.datos.estado, 'Programado')
  ctx.turno = r.datos
  const despues = await llamar('GET', `/agenda?sede=${ctx.sede.id}&fecha=${ctx.fecha}`, { token: sesion.mesa.token })
  assert.equal(despues.datos.cuposDisponibles, antes.datos.cuposDisponibles - 1)
})

test('CU02.1 / RF05.3: no permite un segundo turno activo para la misma mascota', async () => {
  const r = await asignarTurno(ctx.mascotaFlujo.id, { hora: '09:15' })
  assert.equal(r.status, 409)
  assert.match(r.datos.error, /ya tiene el turno/)
})

test('CU02.1 / RF05: rechaza el turno cuando el cupo diario de la sede está agotado', async () => {
  const antes = await llamar('GET', `/agenda?sede=${ctx.sede.id}&fecha=${ctx.fecha}`, { token: sesion.mesa.token })
  let hora = 10 * 60
  // Llena los cupos que quedan
  for (let i = 0; i < antes.datos.cuposDisponibles; i++, hora += 15) {
    const m = await crearMascota()
    const hh = `${String(Math.floor(hora / 60)).padStart(2, '0')}:${String(hora % 60).padStart(2, '0')}`
    const ok = await asignarTurno(m.id, { hora: hh })
    assert.equal(ok.status, 201, JSON.stringify(ok.datos))
  }
  const extra = await crearMascota()
  const r = await asignarTurno(extra.id, { hora: '12:00' })
  assert.equal(r.status, 409)
  assert.match(r.datos.error, /cupos/i)
})

// ---------- CU02.2: modificar estado de cirugía ----------

test('CU02.2 / RF06: rechaza transiciones que no están en el diagrama de estados', async () => {
  const r = await llamar('PATCH', `/turnos/${ctx.turno.numero}/estado`, { token: sesion.admin.token, cuerpo: { estado: 'Realizado' } })
  assert.equal(r.status, 409)
  assert.match(r.datos.error, /Transición no permitida/)
})

test('CU02.2: solo el veterinario (o Jefatura) pasa un turno a En Quirófano', async () => {
  const r = await llamar('PATCH', `/turnos/${ctx.turno.numero}/estado`, { token: sesion.mesa.token, cuerpo: { estado: 'En Quirófano' } })
  assert.equal(r.status, 403)
})

test('CU02.2: cancelar exige motivo y libera el cupo', async () => {
  const m = await crearMascota()
  // Se libera un cupo cancelando un turno existente del flujo de cupos agotados
  const lista = await llamar('GET', `/turnos?fecha=${ctx.fecha}`, { token: sesion.admin.token })
  const candidato = lista.datos.find((t) => t.estado === 'Programado' && t.numero !== ctx.turno.numero)
  assert.ok(candidato, 'hay un turno Programado para cancelar')
  const sinMotivo = await llamar('PATCH', `/turnos/${candidato.numero}/estado`, { token: sesion.mesa.token, cuerpo: { estado: 'Cancelado' } })
  assert.equal(sinMotivo.status, 400)
  const antes = await llamar('GET', `/agenda?sede=${ctx.sede.id}&fecha=${ctx.fecha}`, { token: sesion.mesa.token })
  const ok = await llamar('PATCH', `/turnos/${candidato.numero}/estado`, {
    token: sesion.mesa.token,
    cuerpo: { estado: 'Cancelado', motivo: 'El tutor pidió cancelar' },
  })
  assert.equal(ok.status, 200)
  assert.equal(ok.datos.estado, 'Cancelado')
  const despues = await llamar('GET', `/agenda?sede=${ctx.sede.id}&fecha=${ctx.fecha}`, { token: sesion.mesa.token })
  assert.equal(despues.datos.cuposDisponibles, antes.datos.cuposDisponibles + 1)
  assert.ok(m.id)
})

test('CU02.2: cada cambio de estado queda en el historial del turno', async () => {
  const r = await llamar('PATCH', `/turnos/${ctx.turno.numero}/estado`, { token: sesion.lbustos.token, cuerpo: { estado: 'En Quirófano' } })
  assert.equal(r.status, 200)
  assert.equal(r.datos.estado, 'En Quirófano')
  const h = await llamar('GET', `/turnos/${ctx.turno.numero}/historial`, { token: sesion.lbustos.token })
  assert.deepEqual(
    h.datos.map((x) => x.estadoNuevo),
    ['Solicitado', 'Programado', 'En Quirófano'],
  )
})

// ---------- CU02.3: historia clínica ----------

const historia = { horaInicio: '09:00', horaFin: '09:40', tipoIntervencion: 'Orquiectomía', pesoActual: 12.5, insumos: [], observaciones: 'Sin novedades' }

test('CU02.3 / RF07: no se carga la historia si el turno no está Realizado', async () => {
  const r = await llamar('POST', `/turnos/${ctx.turno.numero}/historia`, { token: sesion.lbustos.token, cuerpo: historia })
  assert.equal(r.status, 409)
  assert.match(r.datos.error, /Realizado/)
})

test('CU02.3: con el turno Realizado el veterinario carga la historia una sola vez', async () => {
  const pasa = await llamar('PATCH', `/turnos/${ctx.turno.numero}/estado`, { token: sesion.lbustos.token, cuerpo: { estado: 'Realizado' } })
  assert.equal(pasa.status, 200)
  const admin = await llamar('POST', `/turnos/${ctx.turno.numero}/historia`, { token: sesion.admin.token, cuerpo: historia })
  assert.equal(admin.status, 403, 'Administrador y Administrativo no firman la historia')
  const ok = await llamar('POST', `/turnos/${ctx.turno.numero}/historia`, { token: sesion.lbustos.token, cuerpo: historia })
  assert.equal(ok.status, 201, JSON.stringify(ok.datos))
  const repetida = await llamar('POST', `/turnos/${ctx.turno.numero}/historia`, { token: sesion.lbustos.token, cuerpo: historia })
  assert.equal(repetida.status, 409)
})

test('CU02.3: valida que el horario de fin sea posterior al de inicio', async () => {
  const m = await crearMascota()
  const t = await asignarTurno(m.id, { fecha: diaHabil(9), hora: '08:00' })
  assert.equal(t.status, 201, JSON.stringify(t.datos))
  await llamar('PATCH', `/turnos/${t.datos.numero}/estado`, { token: sesion.lbustos.token, cuerpo: { estado: 'En Quirófano' } })
  await llamar('PATCH', `/turnos/${t.datos.numero}/estado`, { token: sesion.lbustos.token, cuerpo: { estado: 'Realizado' } })
  const r = await llamar('POST', `/turnos/${t.datos.numero}/historia`, {
    token: sesion.lbustos.token,
    cuerpo: { ...historia, horaInicio: '10:00', horaFin: '09:00' },
  })
  assert.equal(r.status, 400)
})

// ---------- CU03: campañas y vacunación ----------

test('CU03.2 / CU03.3 / RF10: la sincronización es idempotente (mismo idLocal no duplica la dosis)', async () => {
  const camps = await llamar('GET', '/campanias', { token: sesion.lbustos.token })
  const enCurso = camps.datos.find((c) => c.estado === 'En curso')
  assert.ok(enCurso, 'hay una campaña en curso')
  ctx.campania = enCurso
  const cuerpo = {
    idLocal: randomUUID(),
    animalNombre: 'Rocky',
    especie: 'Canino',
    vacuna: 'Antirrábica',
    lote: 'LOT-TEST1',
    idVeterinario: sesion.lbustos.usuario.idVeterinario,
  }
  const primera = await llamar('POST', `/campanias/${enCurso.id}/vacunaciones`, { token: sesion.lbustos.token, cuerpo })
  assert.equal(primera.status, 201, JSON.stringify(primera.datos))
  ctx.vacunacion = primera.datos
  const reintento = await llamar('POST', `/campanias/${enCurso.id}/vacunaciones`, { token: sesion.lbustos.token, cuerpo })
  assert.equal(reintento.status, 200)
  assert.equal(reintento.datos.id, primera.datos.id)
  const lista = await llamar('GET', `/campanias/${enCurso.id}/vacunaciones`, { token: sesion.lbustos.token })
  assert.equal(lista.datos.filter((v) => v.idLocal === cuerpo.idLocal).length, 1)
})

test('CU03.2: no se registran dosis en una campaña que no está en curso', async () => {
  const camps = await llamar('GET', '/campanias', { token: sesion.lbustos.token })
  const otra = camps.datos.find((c) => c.estado !== 'En curso')
  assert.ok(otra, 'hay una campaña que no está en curso')
  const r = await llamar('POST', `/campanias/${otra.id}/vacunaciones`, {
    token: sesion.lbustos.token,
    cuerpo: { idLocal: randomUUID(), animalNombre: 'Pelusa', especie: 'Felino', vacuna: 'Triple Felina', lote: 'LOT-TEST2', idVeterinario: sesion.lbustos.usuario.idVeterinario },
  })
  assert.equal(r.status, 409)
})

test('RF11: emite el carnet de vacunación en PDF (Administrativo) y lo niega a otros roles', async () => {
  const ok = await llamar('GET', `/vacunaciones/${ctx.vacunacion.id}/carnet.pdf`, { token: sesion.mesa.token })
  assert.equal(ok.status, 200)
  assert.match(ok.tipo, /application\/pdf/)
  assert.equal(ok.datos.subarray(0, 4).toString(), '%PDF')
  const vet = await llamar('GET', `/vacunaciones/${ctx.vacunacion.id}/carnet.pdf`, { token: sesion.lbustos.token })
  assert.equal(vet.status, 403)
  const inexistente = await llamar('GET', '/vacunaciones/999999/carnet.pdf', { token: sesion.mesa.token })
  assert.equal(inexistente.status, 404)
})

// ---------- CU04 / CU05 / RF19 ----------

test('CU04.1: el portal público descarta envíos de bots (honeypot)', async () => {
  const r = await llamar('POST', '/reclamos-publicos', { cuerpo: { sitioWeb: 'http://spam.example', motivo: 'Otro', descripcion: 'x' } })
  assert.equal(r.status, 400)
})

test('CU05.2 / RF17: la exportación del reporte es exclusiva de la Jefatura y sale en PDF y Excel', async () => {
  const mesa = await llamar('GET', '/reportes/exportar.pdf', { token: sesion.mesa.token })
  assert.equal(mesa.status, 403)
  const pdf = await llamar('GET', '/reportes/exportar.pdf', { token: sesion.admin.token })
  assert.equal(pdf.status, 200)
  assert.equal(pdf.datos.subarray(0, 4).toString(), '%PDF')
  const xlsx = await llamar('GET', '/reportes/exportar.xlsx', { token: sesion.admin.token })
  assert.equal(xlsx.status, 200)
  assert.equal(xlsx.datos.subarray(0, 2).toString(), 'PK')
})

test('RF19: la auditoría registra fecha, usuario y acción de las operaciones', async () => {
  const r = await llamar('GET', '/auditoria', { token: sesion.admin.token })
  assert.equal(r.status, 200)
  const alta = r.datos.find((f) => f.accion === 'ALTA' && f.entidad === 'turno_cirugia' && f.usuario === 'mesa')
  assert.ok(alta, 'el alta del turno quedó auditada')
  assert.match(alta.fechaHora, /^\d{4}-\d{2}-\d{2} \d{2}:\d{2}/)
  assert.ok(r.datos.some((f) => f.accion === 'LOGIN FALLIDO'), 'los accesos fallidos también quedan registrados')
  const vet = await llamar('GET', '/auditoria', { token: sesion.lbustos.token })
  assert.equal(vet.status, 403)
})
