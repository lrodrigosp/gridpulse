/**
 * Utilidades de seguridad del cliente.
 * - El PIN se almacena únicamente como hash SHA-256 con salt aleatorio (nunca texto plano).
 * - Los secretos de API nunca se guardan completos; solo los últimos 4 caracteres.
 */

export function maskLast4(value: string): string {
  const clean = value.trim();
  if (clean.length <= 4) return '••••';
  return clean.slice(-4);
}

export function generateSaltHex(lengthBytes = 16): string {
  const bytes = new Uint8Array(lengthBytes);
  crypto.getRandomValues(bytes);
  return Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
}

export async function hashPin(pin: string, salt: string): Promise<string> {
  const encoder = new TextEncoder();
  const data = encoder.encode(`${salt}:gridpulse:${pin}`);
  const digest = await crypto.subtle.digest('SHA-256', data);
  return Array.from(new Uint8Array(digest), (b) => b.toString(16).padStart(2, '0')).join('');
}

export async function verifyPin(pin: string, salt?: string, expectedHash?: string): Promise<boolean> {
  if (!salt || !expectedHash) return false;
  const computed = await hashPin(pin, salt);
  return computed === expectedHash;
}

export function escapeCsvCell(value: string | number): string {
  const str = String(value);
  // Previene inyección de fórmulas al abrir en Excel/Sheets
  const safe = /^[=+\-@\t\r]/.test(str) ? `'${str}` : str;
  if (/[",\n;]/.test(safe)) {
    return `"${safe.replace(/"/g, '""')}"`;
  }
  return safe;
}
