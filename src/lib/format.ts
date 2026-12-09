const KST = 'Asia/Seoul';

const krw = new Intl.NumberFormat('ko-KR');

/** 799000 → '799,000원' */
export function formatWon(value: number): string {
  return `${krw.format(Math.round(value))}원`;
}

/** 1234567 → '1,234,567' */
export function formatNumber(value: number, maximumFractionDigits = 0): string {
  return new Intl.NumberFormat('ko-KR', { maximumFractionDigits }).format(value);
}

/** Date → '2025. 3. 10.' (KST) */
export function formatDate(date: Date | string): string {
  const d = typeof date === 'string' ? new Date(date) : date;
  return new Intl.DateTimeFormat('ko-KR', { timeZone: KST, dateStyle: 'medium' }).format(d);
}

/** ISO 문자열 → '12. 9. 오후 3:00' (KST) */
export function formatDateTime(date: Date | string): string {
  const d = typeof date === 'string' ? new Date(date) : date;
  return new Intl.DateTimeFormat('ko-KR', {
    timeZone: KST,
    month: 'numeric',
    day: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  }).format(d);
}

/** 'YYYY-MM-DD' (KST 기준 오늘) */
export function todayKst(now: Date = new Date()): string {
  return new Intl.DateTimeFormat('en-CA', { timeZone: KST }).format(now);
}

/** YAML 날짜(UTC 자정 Date) 또는 'YYYY-MM-DD' → 'YYYY-MM-DD' */
export function toIsoDate(date: Date | string): string {
  if (typeof date === 'string') return date.slice(0, 10);
  return date.toISOString().slice(0, 10);
}

/** 두 'YYYY-MM-DD' 사이의 일 수 (b - a) */
export function diffDays(a: string, b: string): number {
  const ms = Date.parse(`${b}T00:00:00Z`) - Date.parse(`${a}T00:00:00Z`);
  return Math.round(ms / 86_400_000);
}

/** 분 → '7시간 12분' */
export function formatMinutes(minutes: number): string {
  const m = Math.round(minutes);
  const h = Math.floor(m / 60);
  const rest = m % 60;
  if (h === 0) return `${rest}분`;
  return rest === 0 ? `${h}시간` : `${h}시간 ${rest}분`;
}
