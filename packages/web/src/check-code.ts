export function truncateCheckCode(code: string): string {
  if (code.length <= 12) return code;
  return `${code.slice(0, 8)}…${code.slice(-4)}`;
}