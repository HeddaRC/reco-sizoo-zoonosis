// Borra todos los datos y los vuelve a crear con los datos de ejemplo (útil antes de la demo)
import { rmSync } from 'node:fs'
import { UPLOADS_PATH, abrirBase, cerrarBase } from './db.js'

rmSync(UPLOADS_PATH, { recursive: true, force: true })
await abrirBase({ reiniciar: true })
await cerrarBase()
console.log('Base de datos recreada con los datos de ejemplo.')
