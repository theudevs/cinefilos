import { isUnexpiredJwt } from './tokenExpiry';

function token(exp: unknown) {
  const encoded = btoa(JSON.stringify({ exp })).replace(/\+/g, '-').replace(/\//g, '_').replace(/=/g, '');
  return `header.${encoded}.signature`;
}

describe('expiração local do JWT', () => {
  it('restaura somente JWT ainda válido', () => {
    expect(isUnexpiredJwt(token(1_900_000_000), 1_800_000_000_000)).toBe(true);
    expect(isUnexpiredJwt(token(1_800_000_000), 1_800_000_000_000)).toBe(false);
    expect(isUnexpiredJwt(token('amanhã'), 1_800_000_000_000)).toBe(false);
    expect(isUnexpiredJwt('inválido', 1_800_000_000_000)).toBe(false);
  });
});
