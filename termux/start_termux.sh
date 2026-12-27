#!/data/data/com.termux/files/usr/bin/bash
set -e

echo "=== Iniciando GridPulse en Termux ==="

if ! command -v node >/dev/null 2>&1; then
  echo "Instalando Node.js LTS..."
  pkg update -y && pkg install -y nodejs-lts
fi

if [ ! -d "node_modules" ]; then
  echo "Instalando dependencias..."
  npm install
fi

if [ ! -d "dist" ]; then
  echo "Compilando interfaz GridPulse..."
  npm run build
fi

export NODE_ENV=production
export PORT="${PORT:-3000}"

echo "GridPulse listo en: http://127.0.0.1:${PORT}"
echo "Abre esa dirección en Chrome de tu celular y toca 'Instalar app'."
node server.ts
