const alphabet = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';

function decodeBase64Url(value: string): string | null {
  const normalized = value.replace(/-/g, '+').replace(/_/g, '/');
  if (!/^[A-Za-z0-9+/]*={0,2}$/.test(normalized)) return null;
  let output = '';
  let bits = 0;
  let buffer = 0;
  for (const char of normalized.replace(/=/g, '')) {
    buffer = (buffer << 6) | alphabet.indexOf(char);
    bits += 6;
    if (bits >= 8) {
      bits -= 8;
      output += String.fromCharCode((buffer >> bits) & 255);
    }
  }
  return output;
}

export function isUnexpiredJwt(token: string, now = Date.now()): boolean {
  const parts = token.split('.');
  if (parts.length !== 3) return false;
  const raw = decodeBase64Url(parts[1]);
  if (!raw) return false;
  try {
    const payload: unknown = JSON.parse(raw);
    return !!payload && typeof payload === 'object' && 'exp' in payload &&
      typeof payload.exp === 'number' && Number.isFinite(payload.exp) && payload.exp * 1000 > now;
  } catch {
    return false;
  }
}
