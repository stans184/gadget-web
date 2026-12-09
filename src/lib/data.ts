/**
 * DB Repo(gadget-hub-data)에서 동기화되는 JSON 데이터의 스키마와 로더.
 *
 * - src/data/*.json 은 로컬 개발용 샘플이며, CI 에서는 DB Repo 의 최신 파일로 덮어쓴다.
 * - 스키마에 맞지 않는 JSON 이 들어오면 빌드가 실패하므로, 깨진 데이터가 배포되지 않는다.
 */
import { z } from 'astro/zod';
import garminJson from '../data/garmin.json';
import gamesJson from '../data/games.json';
import radarJson from '../data/radar.json';
import { diffDays } from './format';

const isoDate = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'YYYY-MM-DD 형식이어야 합니다.');
const meta = {
  /** 마지막 수집 시각 (ISO 8601) */
  updatedAt: z.string(),
  /** true 면 화면에 '샘플 데이터' 배지를 띄운다 */
  sample: z.boolean().default(false),
};

// ── Garmin ──────────────────────────────────────────────
export const ACTIVITY_TYPES = ['running', 'cycling', 'strength', 'walking', 'swimming', 'hiking', 'other'] as const;

const garminSchema = z.object({
  ...meta,
  daily: z.array(
    z.object({
      date: isoDate,
      /** 총 수면 시간(분) */
      sleepMinutes: z.number().nonnegative(),
      /** 가민 수면 점수 0~100 */
      sleepScore: z.number().min(0).max(100).nullable().default(null),
      deepSleepMinutes: z.number().nonnegative().nullable().default(null),
      restingHr: z.number().nullable().default(null),
      hrv: z.number().nullable().default(null),
      steps: z.number().int().nonnegative(),
      bodyBattery: z.number().nullable().default(null),
    }),
  ),
  activities: z.array(
    z.object({
      date: isoDate,
      type: z.enum(ACTIVITY_TYPES).catch('other'),
      name: z.string(),
      durationMinutes: z.number().nonnegative(),
      distanceKm: z.number().nonnegative().nullable().default(null),
      avgHr: z.number().nullable().default(null),
      calories: z.number().nullable().default(null),
    }),
  ),
});

// ── Games ───────────────────────────────────────────────
export const GAME_PLATFORMS = ['playstation', 'nintendo'] as const;
export const GAME_STATUSES = ['playing', 'cleared', 'backlog', 'dropped'] as const;

const gamesSchema = z.object({
  ...meta,
  /** 일자별 플레이 기록 */
  sessions: z.array(
    z.object({
      date: isoDate,
      platform: z.enum(GAME_PLATFORMS),
      title: z.string(),
      minutes: z.number().nonnegative(),
      /** 마지막으로 플레이를 끝낸 시각 'HH:mm' (수면 상관관계 분석용, 선택) */
      endedAt: z
        .string()
        .regex(/^\d{2}:\d{2}$/)
        .optional(),
    }),
  ),
  /** 게임 라이브러리 (클리어 기록) */
  library: z.array(
    z.object({
      title: z.string(),
      platform: z.enum(GAME_PLATFORMS),
      status: z.enum(GAME_STATUSES),
      startedDate: isoDate.nullable().default(null),
      clearedDate: isoDate.nullable().default(null),
      /** 누적 플레이 시간. 없으면 sessions 합계로 계산 */
      playtimeHours: z.number().nonnegative().nullable().default(null),
      /** 트로피/도전과제 달성률 0~100 */
      progress: z.number().min(0).max(100).nullable().default(null),
    }),
  ),
});

// ── Radar ───────────────────────────────────────────────
export const RADAR_TYPES = ['deal', 'firmware', 'news'] as const;
export const RADAR_DEVICES = ['smartphone', 'playstation', 'nintendo', 'garmin', 'general'] as const;

const radarSchema = z.object({
  ...meta,
  items: z.array(
    z.object({
      id: z.string(),
      type: z.enum(RADAR_TYPES),
      device: z.enum(RADAR_DEVICES).catch('general'),
      source: z.string(),
      title: z.string(),
      summary: z.string().optional(),
      url: z.url(),
      publishedAt: z.string(),
      /** type: deal */
      deal: z
        .object({
          price: z.number().nonnegative(),
          originalPrice: z.number().nonnegative(),
          endsAt: z.string().nullable().default(null),
        })
        .optional(),
      /** type: firmware */
      version: z.string().optional(),
    }),
  ),
});

export type GarminData = z.infer<typeof garminSchema>;
export type GamesData = z.infer<typeof gamesSchema>;
export type RadarData = z.infer<typeof radarSchema>;
export type RadarItem = RadarData['items'][number];

function parse<T extends z.ZodType>(schema: T, raw: unknown, file: string): z.infer<T> {
  const result = schema.safeParse(raw);
  if (!result.success) {
    throw new Error(`[data] src/data/${file} 형식이 올바르지 않습니다.\n${z.prettifyError(result.error)}`);
  }
  return result.data;
}

export const garmin: GarminData = parse(garminSchema, garminJson, 'garmin.json');
export const games: GamesData = parse(gamesSchema, gamesJson, 'games.json');
export const radar: RadarData = parse(radarSchema, radarJson, 'radar.json');

// ── 집계 헬퍼 ───────────────────────────────────────────

/** 데이터 상 가장 최근 날짜 (빌드 날짜가 아니라 수집 데이터 기준) */
export function latestDataDate(): string {
  const dates = [...garmin.daily.map((d) => d.date), ...games.sessions.map((s) => s.date)].sort();
  return dates.at(-1) ?? new Date().toISOString().slice(0, 10);
}

/** 기준일로부터 최근 n일 이내(기준일 포함) 여부 */
export function withinDays(date: string, end: string, days: number): boolean {
  const d = diffDays(date, end);
  return d >= 0 && d < days;
}

const avg = (xs: number[]) => (xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : null);

/** 홈 화면용 최근 활동 요약 */
export function recentActivitySummary(days = 7) {
  const end = latestDataDate();
  const daily = garmin.daily.filter((d) => withinDays(d.date, end, days));
  const acts = garmin.activities.filter((a) => withinDays(a.date, end, days));
  const sessions = games.sessions.filter((s) => withinDays(s.date, end, days));
  const lastSession = [...games.sessions].sort((a, b) => a.date.localeCompare(b.date)).at(-1);
  const lastRun = [...garmin.activities]
    .filter((a) => a.type === 'running')
    .sort((a, b) => a.date.localeCompare(b.date))
    .at(-1);

  return {
    end,
    days,
    avgSleepMinutes: avg(daily.map((d) => d.sleepMinutes)),
    avgSleepScore: avg(daily.map((d) => d.sleepScore).filter((v): v is number => v !== null)),
    avgSteps: avg(daily.map((d) => d.steps)),
    activityMinutes: acts.reduce((s, a) => s + a.durationMinutes, 0),
    runningKm: acts.filter((a) => a.type === 'running').reduce((s, a) => s + (a.distanceKm ?? 0), 0),
    playMinutes: sessions.reduce((s, x) => s + x.minutes, 0),
    lastSession,
    lastRun,
  };
}

/** 최신순 레이더 항목 */
export function sortedRadarItems(): RadarItem[] {
  return [...radar.items].sort((a, b) => Date.parse(b.publishedAt) - Date.parse(a.publishedAt));
}

/** 할인율(%) */
export function discountRate(deal: NonNullable<RadarItem['deal']>): number {
  if (deal.originalPrice <= 0) return 0;
  return Math.round((1 - deal.price / deal.originalPrice) * 100);
}

/** 라이브러리 항목의 누적 플레이 시간(시간). playtimeHours 가 없으면 세션 합계 */
export function playtimeHoursOf(title: string, platform: string, fallback: number | null): number {
  if (fallback !== null) return fallback;
  const minutes = games.sessions
    .filter((s) => s.title === title && s.platform === platform)
    .reduce((sum, s) => sum + s.minutes, 0);
  return minutes / 60;
}
