# Guía paso a paso: Correr GridPulse en Termux (Android)

Al ejecutar **GridPulse** directamente en tu celular con **Termux**:
- **Bybit y Binance responden sin bloqueo `403`/`451`** (salen desde tu propia red, no desde un servidor en EE. UU.).
- **No necesitas tarjeta ni facturación en Google Cloud.**
- **Chrome te permite instalar GridPulse como app real** con su ícono propio desde `http://127.0.0.1:3000`.
- **Tus bots en Python leen los cambios** (ON/OFF, los 3 grupos de grillas, trailing y cancelaciones) sin editar código a mano.

---

## Paso 1: Descargar el proyecto en Termux

Desde AI Studio usa el botón **GitHub** para guardar el proyecto en tu repositorio, y luego en Termux ejecuta:

```bash
pkg update -y && pkg install -y git nodejs-lts
git clone https://github.com/TU_USUARIO/TU_REPO.git gridpulse
cd gridpulse
chmod +x termux/start_termux.sh
```

## Paso 2: Iniciar GridPulse

```bash
./termux/start_termux.sh
```

Abre **Chrome** en tu celular y entra a:
`http://127.0.0.1:3000`

Desde ahí ya puedes tocar **Instalar app** (o los 3 puntos `⋮ → Instalar aplicación`).

## Paso 3: Conectar tus bots de Python

1. En GridPulse ve a **Ajustes → Puente Termux (Python)** y pulsa **Sincronizar configuración**.
2. Esto guarda un archivo seguro `bridge_data/bots_config.json` (sin claves ni API Secrets).
3. Copia `termux/gridpulse_bridge.py` junto a tus bots y pruébalo:

```bash
python gridpulse_bridge.py --test
```

4. Luego agrega estas líneas en el bucle de cada bot Python (por ejemplo `BTCUSDT`):

```python
from gridpulse_bridge import GridPulseBridge

bridge = GridPulseBridge(symbol="BTCUSDT")

# 1) Leer configuración actual desde GridPulse
cfg = bridge.get_config()
if cfg:
    bot_activo = cfg["enabled"]
    grupo1, grupo2, grupo3 = cfg["groups"]
    trailing = cfg["trailing"]

# 2) Atender órdenes enviadas desde el celular
for cmd in bridge.pop_commands():
    if cmd["action"] == "cancel_group_buys":
        # cancelar_compras_de_grupo(cmd["groupId"])
        pass
    elif cmd["action"] == "cancel_all_sells":
        # cancelar_todas_las_ventas()
        pass
    bridge.ack_command(cmd["id"])

# 3) Reportar estado real al panel
bridge.report_status(
    status="on" if bot_activo else "off",
    current_price=precio_actual,
    available_usdt=usdt_libre,
    open_buys=len(compras_abiertas),
    open_sells=len(ventas_abiertas),
    today_profit_usdt=ganancia_hoy,
)
```

## Seguridad recomendada
- Mantén `BRIDGE_TOKEN` en tu `.env` si vas a abrir el panel desde otro dispositivo en la misma red Wi-Fi.
- Si solo lo usas en el mismo celular (`127.0.0.1:3000`), el servidor bloquea automáticamente peticiones externas.
- Las claves API de Bybit deben tener **solo permisos de Spot** y **retiros desactivados**.
