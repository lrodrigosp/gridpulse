"""
Conector oficial entre GridPulse y tus bots de Spot Grid en Python (Termux / Android).
Usa únicamente la librería estándar de Python (no requiere pip install extra).

Uso mínimo dentro de tu bot (ej. btc_grid_bot.py):

    from gridpulse_bridge import GridPulseBridge

    bridge = GridPulseBridge(symbol="BTCUSDT")

    # Dentro del bucle principal de tu bot:
    cfg = bridge.get_config()
    if cfg:
        bot_on = cfg["enabled"]
        grupo_1 = cfg["groups"][0]  # gridCount, stepPercent, investmentPerGridUsdt, enabled
        trailing = cfg["trailing"]  # enabled, stepPercent

    for cmd in bridge.pop_commands():
        if cmd["action"] == "cancel_group_buys":
            cancelar_compras_grupo(cmd["groupId"])
        elif cmd["action"] == "cancel_all_sells":
            cancelar_todas_las_ventas()
        bridge.ack_command(cmd["id"])

    bridge.report_status(
        status="on" if bot_on else "off",
        current_price=precio_actual,
        available_usdt=usdt_libre,
        open_buys=len(compras_abiertas),
        open_sells=len(ventas_abiertas),
        today_profit_usdt=ganancia_hoy,
    )

Prueba rápida desde Termux:
    python gridpulse_bridge.py --test
"""

import json
import os
import sys
import urllib.error
import urllib.request
from typing import Any, Dict, List, Optional


class GridPulseBridge:
    def __init__(
        self,
        symbol: str,
        base_url: Optional[str] = None,
        token: Optional[str] = None,
        timeout: int = 5,
    ) -> None:
        self.symbol = symbol.strip().upper()
        self.base_url = (base_url or os.getenv("GRIDPULSE_URL", "http://127.0.0.1:3000")).rstrip("/")
        self.token = (token or os.getenv("BRIDGE_TOKEN", "")).strip()
        self.timeout = timeout

    def _request(self, method: str, path: str, payload: Optional[Dict[str, Any]] = None) -> Dict[str, Any]:
        url = f"{self.base_url}{path}"
        headers = {"Accept": "application/json"}
        data = None

        if self.token:
            headers["Authorization"] = f"Bearer {self.token}"
        if payload is not None:
            headers["Content-Type"] = "application/json"
            data = json.dumps(payload).encode("utf-8")

        req = urllib.request.Request(url, data=data, headers=headers, method=method)
        try:
            with urllib.request.urlopen(req, timeout=self.timeout) as resp:
                return json.loads(resp.read().decode("utf-8"))
        except urllib.error.HTTPError as err:
            raw = err.read().decode("utf-8", errors="ignore")
            raise RuntimeError(f"GridPulse HTTP {err.code}: {raw}") from err
        except Exception as err:
            raise RuntimeError(f"No se pudo conectar con GridPulse en {self.base_url}: {err}") from err

    def get_config(self) -> Optional[Dict[str, Any]]:
        """Obtiene la configuración más reciente de este par (ON/OFF, trailing y 3 grupos)."""
        data = self._request("GET", "/api/bridge/config")
        for bot in data.get("bots", []):
            if str(bot.get("symbol", "")).upper() == self.symbol:
                return bot
        return None

    def report_status(
        self,
        status: str = "on",
        current_price: Optional[float] = None,
        available_usdt: Optional[float] = None,
        open_buys: Optional[int] = None,
        open_sells: Optional[int] = None,
        today_profit_usdt: Optional[float] = None,
        change_24h_percent: Optional[float] = None,
        status_message: Optional[str] = None,
    ) -> Dict[str, Any]:
        """Envía el estado en vivo de este bot al panel GridPulse."""
        payload: Dict[str, Any] = {
            "symbol": self.symbol,
            "status": status,
        }
        if current_price is not None:
            payload["currentPrice"] = float(current_price)
        if available_usdt is not None:
            payload["availableUsdt"] = float(available_usdt)
        if open_buys is not None:
            payload["openBuysCount"] = int(open_buys)
        if open_sells is not None:
            payload["openSellsCount"] = int(open_sells)
        if today_profit_usdt is not None:
            payload["todayProfitUsdt"] = float(today_profit_usdt)
        if change_24h_percent is not None:
            payload["change24hPercent"] = float(change_24h_percent)
        if status_message:
            payload["statusMessage"] = str(status_message)[:200]
        return self._request("POST", "/api/bridge/status", payload)

    def pop_commands(self) -> List[Dict[str, Any]]:
        """Lista comandos pendientes enviados desde la interfaz (ej. cancelar compras de un grupo)."""
        data = self._request("GET", f"/api/bridge/commands?symbol={self.symbol}")
        return list(data.get("commands", []))

    def ack_command(self, command_id: str) -> Dict[str, Any]:
        """Marca un comando como procesado en el panel GridPulse."""
        return self._request("POST", "/api/bridge/commands/ack", {"commandId": command_id})


def _run_self_test() -> None:
    bridge = GridPulseBridge(symbol="BTCUSDT")
    health = bridge._request("GET", "/api/bridge/health")
    print("Puente GridPulse OK:", json.dumps(health, ensure_ascii=False))
    cfg = bridge.get_config()
    if cfg:
        print("Config recibida para BTCUSDT:", json.dumps(cfg, ensure_ascii=False, indent=2))
    else:
        print("Todavía no hay bots sincronizados. En la app ve a Ajustes -> Puente Termux -> Sincronizar configuración.")
    res = bridge.report_status(
        status="on",
        current_price=95680.25,
        available_usdt=1450.50,
        open_buys=10,
        open_sells=4,
        today_profit_usdt=21.84,
    )
    print("Estado reportado correctamente:", res)


if __name__ == "__main__":
    if "--test" in sys.argv:
        _run_self_test()
    else:
        print("Ejecuta: python gridpulse_bridge.py --test")
