/**
 * Play & Move 집계 로직. 빌드(서버)와 브라우저 양쪽에서 쓰는 순수 함수만 둔다.
 *
 * 날짜 규칙: 가민은 수면을 '일어난 날짜'에 기록한다.
 * 따라서 D 일의 게임·운동이 영향을 주는 수면은 D+1 일 기록이다.
 */

export type Platform = 'playstation' | 'nintendo';
export type ActivityGroup = 'running' | 'strength' | 'cycling' | 'other';

export const PLATFORMS: Platform[] = ['playstation', 'nintendo'];
export const ACTIVITY_GROUPS: ActivityGroup[] = ['running', 'strength', 'cycling', 'other'];

export interface PlayMoveInput {
  /** 데이터 상 마지막 날짜 'YYYY-MM-DD' */
  end: string;
  daily: { date: string; sleepMinutes: number | null; sleepScore: number | null; steps: number | null }[];
  activities: { date: string; type: string; durationMinutes: number; distanceKm: number | null }[];
  sessions: { date: string; platform: Platform; minutes: number }[];
}

export interface CorrelationPoint {
  /** 게임(또는 운동)한 날 */
  date: string;
  /** 그날 게임/운동 시간(분) */
  x: number;
  /** 그날 밤 수면 점수 (다음 날 기록) */
  y: number;
}

export interface Kpi {
  avgSleepMinutes: number | null;
  avgSleepScore: number | null;
  avgSteps: number | null;
  activityMinutes: number;
  runningKm: number;
  playMinutes: number;
  playDays: number;
}

export interface PlayMoveSeries {
  days: number;
  dates: string[];
  sleepMinutes: (number | null)[];
  sleepScore: (number | null)[];
  steps: (number | null)[];
  activity: Record<ActivityGroup, number[]>;
  game: Record<Platform, number[]>;
  gamePairs: CorrelationPoint[];
  exercisePairs: CorrelationPoint[];
  rGame: number | null;
  rExercise: number | null;
  kpi: Kpi;
  /** 같은 길이의 직전 기간 KPI (데이터가 충분할 때만) */
  prevKpi: Kpi | null;
}

export function addDays(iso: string, n: number): string {
  const d = new Date(`${iso}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}

/** end 를 포함한 최근 days 일 (오래된 날짜 → 최근 날짜) */
export function dateRange(end: string, days: number): string[] {
  return Array.from({ length: days }, (_, i) => addDays(end, i - days + 1));
}

export function activityGroup(type: string): ActivityGroup {
  return type === 'running' || type === 'strength' || type === 'cycling' ? type : 'other';
}

/** 피어슨 상관계수. 표본이 10개 미만이거나 분산이 0 이면 null */
export function pearson(xs: number[], ys: number[]): number | null {
  const n = Math.min(xs.length, ys.length);
  if (n < 10) return null;
  const mx = xs.reduce((a, b) => a + b, 0) / n;
  const my = ys.reduce((a, b) => a + b, 0) / n;
  let sxy = 0;
  let sxx = 0;
  let syy = 0;
  for (let i = 0; i < n; i++) {
    sxy += (xs[i] - mx) * (ys[i] - my);
    sxx += (xs[i] - mx) ** 2;
    syy += (ys[i] - my) ** 2;
  }
  if (sxx === 0 || syy === 0) return null;
  return sxy / Math.sqrt(sxx * syy);
}

/** r 값을 사람이 읽는 말로 */
export function describeCorrelation(r: number | null): string {
  if (r === null) return '데이터 부족';
  const a = Math.abs(r);
  const strength = a < 0.1 ? '거의 없음' : a < 0.3 ? '약한' : a < 0.5 ? '중간 정도의' : '뚜렷한';
  if (a < 0.1) return '상관관계 거의 없음';
  return `${strength} ${r < 0 ? '음(−)의' : '양(+)의'} 상관관계`;
}

const mean = (xs: number[]) => (xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : null);

function sumBy<T>(items: T[], key: (t: T) => string, value: (t: T) => number): Map<string, number> {
  const m = new Map<string, number>();
  for (const it of items) m.set(key(it), (m.get(key(it)) ?? 0) + value(it));
  return m;
}

function kpiFor(input: PlayMoveInput, dates: string[]): Kpi {
  const set = new Set(dates);
  const daily = input.daily.filter((d) => set.has(d.date));
  const acts = input.activities.filter((a) => set.has(a.date));
  const sessions = input.sessions.filter((s) => set.has(s.date));
  return {
    avgSleepMinutes: mean(daily.map((d) => d.sleepMinutes).filter((v): v is number => v !== null)),
    avgSleepScore: mean(daily.map((d) => d.sleepScore).filter((v): v is number => v !== null)),
    avgSteps: mean(daily.map((d) => d.steps).filter((v): v is number => v !== null)),
    activityMinutes: acts.reduce((s, a) => s + a.durationMinutes, 0),
    runningKm: acts.filter((a) => a.type === 'running').reduce((s, a) => s + (a.distanceKm ?? 0), 0),
    playMinutes: sessions.reduce((s, x) => s + x.minutes, 0),
    playDays: new Set(sessions.map((s) => s.date)).size,
  };
}

export function buildSeries(input: PlayMoveInput, days: number): PlayMoveSeries {
  const dates = dateRange(input.end, days);
  const dailyByDate = new Map(input.daily.map((d) => [d.date, d]));
  const actMinutes = sumBy(input.activities, (a) => `${a.date}|${activityGroup(a.type)}`, (a) => a.durationMinutes);
  const actTotal = sumBy(input.activities, (a) => a.date, (a) => a.durationMinutes);
  const gameMinutes = sumBy(input.sessions, (s) => `${s.date}|${s.platform}`, (s) => s.minutes);
  const gameTotal = sumBy(input.sessions, (s) => s.date, (s) => s.minutes);

  const activity = Object.fromEntries(
    ACTIVITY_GROUPS.map((g) => [g, dates.map((d) => actMinutes.get(`${d}|${g}`) ?? 0)]),
  ) as Record<ActivityGroup, number[]>;
  const game = Object.fromEntries(PLATFORMS.map((p) => [p, dates.map((d) => gameMinutes.get(`${d}|${p}`) ?? 0)])) as Record<
    Platform,
    number[]
  >;

  // 상관관계: D 일의 게임/운동 시간 ↔ D+1 일 기록(=D 일 밤)의 수면 점수
  const gamePairs: CorrelationPoint[] = [];
  const exercisePairs: CorrelationPoint[] = [];
  for (const d of dates) {
    const nextSleep = dailyByDate.get(addDays(d, 1))?.sleepScore;
    if (nextSleep == null) continue;
    gamePairs.push({ date: d, x: gameTotal.get(d) ?? 0, y: nextSleep });
    exercisePairs.push({ date: d, x: actTotal.get(d) ?? 0, y: nextSleep });
  }

  const prevDates = dateRange(addDays(input.end, -days), days);
  const hasPrev = input.daily.some((d) => d.date <= prevDates[0]);

  return {
    days,
    dates,
    sleepMinutes: dates.map((d) => dailyByDate.get(d)?.sleepMinutes ?? null),
    sleepScore: dates.map((d) => dailyByDate.get(d)?.sleepScore ?? null),
    steps: dates.map((d) => dailyByDate.get(d)?.steps ?? null),
    activity,
    game,
    gamePairs,
    exercisePairs,
    rGame: pearson(
      gamePairs.map((p) => p.x),
      gamePairs.map((p) => p.y),
    ),
    rExercise: pearson(
      exercisePairs.map((p) => p.x),
      exercisePairs.map((p) => p.y),
    ),
    kpi: kpiFor(input, dates),
    prevKpi: hasPrev ? kpiFor(input, prevDates) : null,
  };
}

/** 분 → '7시간 12분' (브라우저에서도 쓰기 위해 format.ts 와 별도로 둔다) */
export function minutesLabel(minutes: number | null): string {
  if (minutes === null) return '—';
  const m = Math.round(minutes);
  const h = Math.floor(m / 60);
  const rest = m % 60;
  if (h === 0) return `${rest}분`;
  return rest === 0 ? `${h}시간` : `${h}시간 ${rest}분`;
}

export interface KpiTile {
  key: string;
  label: string;
  value: string;
  /** 보조 설명 (예: 러닝 거리) */
  sub: string;
  /** 직전 기간 대비 변화. 비교할 데이터가 없으면 빈 문자열 */
  delta: string;
}

const num = (v: number, digits = 0) => v.toLocaleString('ko-KR', { maximumFractionDigits: digits });

function deltaText(cur: number | null, prev: number | null | undefined, fmt: (v: number) => string, days: number) {
  if (cur === null || prev === null || prev === undefined) return '';
  const d = cur - prev;
  if (Math.abs(d) < 0.5) return `이전 ${days}일과 비슷`;
  return `이전 ${days}일 대비 ${d > 0 ? '▲' : '▼'} ${fmt(Math.abs(d))}`;
}

/** KPI 타일 문자열 (서버 렌더와 브라우저 갱신이 같은 포맷을 쓰도록 한 곳에서 만든다) */
export function kpiTiles(s: PlayMoveSeries): KpiTile[] {
  const { kpi: k, prevKpi: p, days } = s;
  return [
    {
      key: 'sleep',
      label: '평균 수면',
      value: minutesLabel(k.avgSleepMinutes),
      sub: k.avgSleepScore === null ? '' : `수면 점수 평균 ${Math.round(k.avgSleepScore)}`,
      delta: deltaText(k.avgSleepMinutes, p?.avgSleepMinutes, (v) => minutesLabel(v), days),
    },
    {
      key: 'steps',
      label: '하루 평균 걸음',
      value: k.avgSteps === null ? '—' : `${num(k.avgSteps)}보`,
      sub: '',
      delta: deltaText(k.avgSteps, p?.avgSteps, (v) => `${num(v)}보`, days),
    },
    {
      key: 'activity',
      label: '운동 시간 합계',
      value: minutesLabel(k.activityMinutes),
      sub: `러닝 ${num(k.runningKm, 1)}km`,
      delta: deltaText(k.activityMinutes, p?.activityMinutes, (v) => minutesLabel(v), days),
    },
    {
      key: 'play',
      label: '게임 플레이 합계',
      value: minutesLabel(k.playMinutes),
      sub: `${k.playDays}일 플레이`,
      delta: deltaText(k.playMinutes, p?.playMinutes, (v) => minutesLabel(v), days),
    },
  ];
}
