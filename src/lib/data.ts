/**
 * DB Repo(gadget-hub-data)에서 동기화되는 JSON 데이터의 스키마와 로더.
 *
 * 로딩 우선순위 (빌드/개발 시 서버 전용):
 *   1. 환경변수 GADGET_DATA_DIR/<file> (예: ../gadget-hub-data/data)
 *   2. src/data/local/<file> (gitignored 로컬 실데이터)
 *   3. src/data/<file> (저장소에 포함된 샘플 데이터)
 *
 * - 실제 개인 Garmin 데이터는 src/data/local/ 또는 비공개 DB Repo에만 두어
 *   공개 웹 저장소에 실수로 커밋되지 않도록 격리한다.
 * - 스키마에 맞지 않는 JSON 이 들어오면 빌드가 실패하므로, 깨진 데이터가 배포되지 않는다.
 */
import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { z } from 'astro/zod';
import garminSample from '../data/garmin.json';
import gamesSample from '../data/games.json';
import radarSample from '../data/radar.json';
import { diffDays } from './format';

const LOCAL_DATA_ROOT = resolve(process.cwd(), 'src/data/local');

function loadJson(file: string, fallback: unknown): unknown {
  const candidates: string[] = [];
  if (process.env.GADGET_DATA_DIR) {
    candidates.push(resolve(process.cwd(), process.env.GADGET_DATA_DIR, file));
  }
  candidates.push(resolve(LOCAL_DATA_ROOT, file));

  for (const candidate of candidates) {
    if (existsSync(candidate)) {
      return JSON.parse(readFileSync(candidate, 'utf-8'));
    }
  }
  return fallback;
}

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
      /** 총 수면 시간(분). 미착용/미동기화 날은 null */
      sleepMinutes: z.number().nonnegative().nullable().default(null),
      /** 가민 수면 점수 0~100 */
      sleepScore: z.number().min(0).max(100).nullable().default(null),
      deepSleepMinutes: z.number().nonnegative().nullable().default(null),
      restingHr: z.number().nullable().default(null),
      hrv: z.number().nullable().default(null),
      steps: z.number().int().nonnegative().nullable().default(null),
      bodyBattery: z.number().nullable().default(null),
    }),
  ),
  activities: z.array(
    z.object({
      /** 가민 활동 ID (증분 병합/중복 제거용, 선택) */
      id: z.string().optional(),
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
export const RADAR_DEVICES = ['smartphone', 'playstation', 'nintendo', 'garmin', 'network', 'general'] as const;

const radarSchema = z.object({
  ...meta,
  items: z.array(
    z.object({
      id: z.string(),
      type: z.enum(RADAR_TYPES),
      device: z.enum(RADAR_DEVICES).catch('general'),
      source: z.string(),
      sourceId: z.string().optional(),
      title: z.string(),
      summary: z.string().optional(),
      url: z.url(),
      publishedAt: z.string().nullable().default(null),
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
    throw new Error(`[data] ${file} 형식이 올바르지 않습니다.\n${z.prettifyError(result.error)}`);
  }
  return result.data;
}

export const garmin: GarminData = parse(garminSchema, loadJson('garmin.json', garminSample), 'garmin.json');
export const games: GamesData = parse(gamesSchema, loadJson('games.json', gamesSample), 'games.json');
export const radar: RadarData = parse(radarSchema, loadJson('radar.json', radarSample), 'radar.json');

// ── 집계 헬퍼 ───────────────────────────────────────────

/**
 * 데이터 상 가장 최근 날짜.
 * 한쪽만 실데이터(sample: false)이고 다른 쪽이 샘플이면 실데이터의 날짜 범위를 기준으로 삼는다.
 */
export function latestDataDate(): string {
  const garminDates = [...garmin.daily.map((d) => d.date), ...garmin.activities.map((a) => a.date)];
  const gameDates = games.sessions.map((s) => s.date);
  const useGarminOnly = !garmin.sample && games.sample && garminDates.length > 0;
  const useGamesOnly = garmin.sample && !games.sample && gameDates.length > 0;
  const dates = (useGarminOnly ? garminDates : useGamesOnly ? gameDates : [...garminDates, ...gameDates]).sort();
  return dates.at(-1) ?? new Date().toISOString().slice(0, 10);
}

/** Play & Move / 홈의 대표 동기화 시각 및 샘플 안내 문구 */
export function playMoveMeta(): { sample: boolean; sampleLabel?: string; updatedAt: string } {
  if (!garmin.sample && !games.sample) {
    return { sample: false, updatedAt: [garmin.updatedAt, games.updatedAt].sort().at(-1)! };
  }
  if (!garmin.sample && games.sample) {
    return {
      sample: true,
      sampleLabel: '가민 기록은 실제 동기화 · 게임 기록은 샘플 데이터',
      updatedAt: garmin.updatedAt,
    };
  }
  if (garmin.sample && !games.sample) {
    return {
      sample: true,
      sampleLabel: '게임 기록은 실제 동기화 · 가민 기록은 샘플 데이터',
      updatedAt: games.updatedAt,
    };
  }
  return { sample: true, updatedAt: [garmin.updatedAt, games.updatedAt].sort().at(-1)! };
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
    avgSleepMinutes: avg(daily.map((d) => d.sleepMinutes).filter((v): v is number => v !== null)),
    avgSleepScore: avg(daily.map((d) => d.sleepScore).filter((v): v is number => v !== null)),
    avgSteps: avg(daily.map((d) => d.steps).filter((v): v is number => v !== null)),
    activityMinutes: acts.reduce((s, a) => s + a.durationMinutes, 0),
    runningKm: acts.filter((a) => a.type === 'running').reduce((s, a) => s + (a.distanceKm ?? 0), 0),
    playMinutes: sessions.reduce((s, x) => s + x.minutes, 0),
    lastSession,
    lastRun,
  };
}

/** 최신순 레이더 항목 (발행 시각이 없는 항목은 뒤로 배치) */
export function sortedRadarItems(): RadarItem[] {
  return [...radar.items].sort((a, b) => {
    const tb = b.publishedAt ? Date.parse(b.publishedAt) : -Infinity;
    const ta = a.publishedAt ? Date.parse(a.publishedAt) : -Infinity;
    return tb - ta;
  });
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
