/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,jsx}'],
  theme: {
    extend: {
      colors: {
        institucional: '#1859A8',
        cta: '#00AEEF',
        fondo: '#F8FAFC',
        texto: '#595959',
        exito: '#6EAE21',
        error: '#EB2227',
        advertencia: '#FBC02D',
      },
      fontFamily: {
        // Poppins para la interfaz (como el sitio de la Municipalidad); Roboto se aplica a tablas y campos en index.css
        sans: ['Poppins', 'system-ui', 'Segoe UI', 'sans-serif'],
        mono: ['"Roboto Mono"', 'ui-monospace', 'Consolas', 'monospace'],
      },
    },
  },
  plugins: [],
}
