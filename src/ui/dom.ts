export function escapeHtml(value: unknown): string {
  return String(value).replace(/[&<>"']/g, c => (
    { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]!
  ));
}

export const cx = (...parts: (string | false | null | undefined)[]): string =>
  parts.filter(Boolean).join(' ');

export const pct = (value: number, max: number): number =>
  Math.max(0, Math.min(100, max > 0 ? value / max * 100 : 0));
