// Franja institucional de 5 colores, la misma que usa el sitio de la Municipalidad de Colonia Caroya
const COLORES = ['#1A6AB5', '#00A6FF', '#6EAE21', '#9C0AB8', '#EB2227']

export default function Franja({ className = '' }) {
  return (
    <div className={`flex h-1.5 w-full ${className}`} aria-hidden="true">
      {COLORES.map((c) => (
        <span key={c} className="flex-1" style={{ backgroundColor: c }} />
      ))}
    </div>
  )
}
