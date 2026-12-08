import {
  FileBarChart,
  Megaphone,
  ShieldCheck,
  Stethoscope,
  Syringe,
  Users,
} from 'lucide-react'

export const ESTADOS = {
  SOLICITADO: 'Solicitado',
  PROGRAMADO: 'Programado',
  EN_QUIROFANO: 'En Quirófano',
  REALIZADO: 'Realizado',
  AUSENTE: 'Ausente',
  CANCELADO: 'Cancelado',
}

export const ROLES = {
  ADMIN: 'Administrador',
  ADMINISTRATIVO: 'Administrativo',
  VETERINARIO: 'Veterinario',
  INSPECTOR: 'Inspector',
}

export const ESTADOS_CAMPANIA = {
  PLANIFICADA: 'Planificada',
  EN_CURSO: 'En curso',
  FINALIZADA: 'Finalizada',
  CANCELADA: 'Cancelada',
}

// Transiciones de estado válidas para una campaña (CU03.1), espejo de la regla del servidor
export const TRANSICIONES_CAMPANIA = {
  [ESTADOS_CAMPANIA.PLANIFICADA]: [ESTADOS_CAMPANIA.EN_CURSO, ESTADOS_CAMPANIA.CANCELADA],
  [ESTADOS_CAMPANIA.EN_CURSO]: [ESTADOS_CAMPANIA.FINALIZADA, ESTADOS_CAMPANIA.CANCELADA],
  [ESTADOS_CAMPANIA.FINALIZADA]: [],
  [ESTADOS_CAMPANIA.CANCELADA]: [],
}

export const ESTADOS_DENUNCIA = {
  PENDIENTE: 'Pendiente',
  NOTIFICADO: 'Notificado',
  CERRADO: 'Cerrado',
}

// Transiciones de estado válidas para un reclamo (CU04.4), espejo de la regla del servidor
export const TRANSICIONES_DENUNCIA = {
  [ESTADOS_DENUNCIA.PENDIENTE]: [ESTADOS_DENUNCIA.NOTIFICADO, ESTADOS_DENUNCIA.CERRADO],
  [ESTADOS_DENUNCIA.NOTIFICADO]: [ESTADOS_DENUNCIA.CERRADO],
  [ESTADOS_DENUNCIA.CERRADO]: [],
}

const TODOS = Object.values(ROLES)
// Roles con tareas clínicas/de padrón (excluye Inspector, propio de CU04 Gestión de Denuncias)
const EQUIPO_CLINICO = [ROLES.ADMIN, ROLES.ADMINISTRATIVO, ROLES.VETERINARIO]
// Roles con tareas de denuncias (excluye Veterinario, ajeno a este módulo)
const EQUIPO_DENUNCIAS = [ROLES.ADMIN, ROLES.ADMINISTRATIVO, ROLES.INSPECTOR]

// Ejido de Colonia Caroya (bounding box real, tomado de OpenStreetMap/Nominatim, con un margen de
// ~2 km para tolerar la precisión del GPS del celular cerca del límite administrativo). Se usa para
// validar en el Portal Web (CU04.1) que el reclamo se origine dentro de la localidad.
export const EJIDO_COLONIA_CAROYA = { sur: -31.14, norte: -30.96, oeste: -64.18, este: -63.95 }
export const dentroDeColoniaCaroya = (lat, lng) =>
  lat >= EJIDO_COLONIA_CAROYA.sur && lat <= EJIDO_COLONIA_CAROYA.norte && lng >= EJIDO_COLONIA_CAROYA.oeste && lng <= EJIDO_COLONIA_CAROYA.este

export const hoyISO = () => {
  const d = new Date()
  d.setMinutes(d.getMinutes() - d.getTimezoneOffset())
  return d.toISOString().slice(0, 10)
}

// Menú principal basado en el Diagrama de Árbol de Casos de Uso del informe.
// `vista` indica que el caso de uso está desarrollado en este incremento; el resto se muestra como "próximamente".
export const MENU = [
  {
    cu: 'CU01',
    titulo: 'Gestión de Padrón',
    icon: Users,
    items: [
      { cu: 'CU01.1', label: 'Registrar Ciudadano (Tutor)', vista: 'ciudadanos', roles: [ROLES.ADMIN, ROLES.ADMINISTRATIVO] },
      { cu: 'CU01.2', label: 'Registrar Mascota', vista: 'mascotas', roles: [ROLES.ADMIN, ROLES.ADMINISTRATIVO] },
      { cu: 'CU01.3', label: 'Registrar PPP', vista: 'ppp', roles: EQUIPO_CLINICO },
    ],
  },
  {
    cu: 'CU02',
    titulo: 'Gestión Clínica',
    icon: Stethoscope,
    items: [
      { cu: 'CU02.1', label: 'Asignar Turno de Castración', vista: 'nuevo', roles: [ROLES.ADMIN, ROLES.ADMINISTRATIVO] },
      { cu: 'CU02.2', label: 'Modificar Estado de Cirugía', vista: 'turnos', roles: EQUIPO_CLINICO },
      { cu: 'CU02.3', label: 'Cargar Historia Clínica', vista: 'historias', roles: EQUIPO_CLINICO },
    ],
  },
  {
    cu: 'CU03',
    titulo: 'Gestión de Campañas',
    icon: Syringe,
    items: [
      { cu: 'CU03.1', label: 'Configurar Nueva Campaña', vista: 'campanias', roles: [ROLES.ADMIN] },
      { cu: 'CU03.2', label: 'Registrar Vacunación en Terreno (Offline)', vista: 'vacunar', roles: EQUIPO_CLINICO },
      { cu: 'CU03.3', label: 'Sincronizar Datos Locales', vista: 'sincronizar', roles: EQUIPO_CLINICO },
    ],
  },
  {
    cu: 'CU04',
    titulo: 'Gestión de Denuncias',
    icon: Megaphone,
    items: [
      { cu: 'CU04.1', label: 'Generar Ticket desde Bot', vista: 'denuncias', roles: EQUIPO_DENUNCIAS },
      { cu: 'CU04.2', label: 'Asignar Inspector al Caso', vista: 'denuncias', roles: EQUIPO_DENUNCIAS },
      { cu: 'CU04.3', label: 'Cargar Evidencia Multimedia', vista: 'denuncias', roles: EQUIPO_DENUNCIAS },
      { cu: 'CU04.4', label: 'Actualizar Estado de Reclamo', vista: 'denuncias', roles: EQUIPO_DENUNCIAS },
    ],
  },
  {
    cu: 'CU05',
    titulo: 'Reportes y Estadísticas',
    icon: FileBarChart,
    items: [
      { cu: 'CU05.1', label: 'Generar Mapa de Calor Territorial', vista: 'mapa-calor', roles: [ROLES.ADMIN] },
      { cu: 'CU05.2', label: 'Exportar Reporte Epidemiológico', vista: 'reporte-epidemiologico', roles: [ROLES.ADMIN] },
    ],
  },
  {
    cu: 'CU06',
    titulo: 'Seguridad y Administración',
    icon: ShieldCheck,
    items: [
      { cu: 'CU06.1', label: 'Iniciar Sesión (Login)', vista: 'sesion', roles: TODOS },
      { cu: 'CU06.2', label: 'Gestionar Usuarios y Roles', vista: 'usuarios', roles: [ROLES.ADMIN] },
      { cu: 'RF19', label: 'Auditoría de operaciones', vista: 'auditoria', roles: [ROLES.ADMIN] },
    ],
  },
]

export const buscarItemMenu = (cu) => MENU.flatMap((g) => g.items.map((i) => ({ ...i, grupo: g }))).find((i) => i.cu === cu)
