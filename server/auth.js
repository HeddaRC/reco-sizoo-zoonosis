// CU06.1 Iniciar Sesión: contraseñas con hash scrypt + salt y sesiones por token
import { randomBytes, scryptSync, timingSafeEqual } from 'node:crypto'

export function hashPassword(password, salt = randomBytes(16).toString('hex')) {
  const hash = scryptSync(password, salt, 64).toString('hex')
  return { hash, salt }
}

export function verificarPassword(password, hash, salt) {
  const calculado = scryptSync(password, salt, 64)
  return timingSafeEqual(calculado, Buffer.from(hash, 'hex'))
}

// Sesiones en memoria: token -> datos del usuario (se pierden al reiniciar el servidor)
const sesiones = new Map()

export function crearSesion(usuario) {
  const token = randomBytes(32).toString('hex')
  sesiones.set(token, usuario)
  return token
}

export function cerrarSesion(token) {
  sesiones.delete(token)
}

const tokenDe = (req) => req.get('Authorization')?.replace(/^Bearer /, '')

export function requiereSesion(req, res, next) {
  const token = tokenDe(req)
  const usuario = token && sesiones.get(token)
  if (!usuario) return res.status(401).json({ error: 'Sesión vencida. Vuelva a iniciar sesión.' })
  req.usuario = usuario
  req.token = token
  next()
}

// RF18 / RNF03: permisos diferenciados por rol
export const requiereRol =
  (...roles) =>
  (req, res, next) => {
    if (!roles.includes(req.usuario.rol))
      return res.status(403).json({ error: `Su rol (${req.usuario.rol}) no tiene permiso para esta operación.` })
    next()
  }
