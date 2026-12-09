import { getCollection, type CollectionEntry } from 'astro:content';
import { diffDays, toIsoDate, todayKst } from './format';

export type GearEntry = CollectionEntry<'gear'>;

/**
 * 가성비 등급 기준 (일일 사용 비용, 원).
 * 위에서부터 차례로 비교해 처음 만족하는 등급을 준다. 취향에 맞게 조정하면 된다.
 */
export const VALUE_GRADES = [
  { grade: 'S', max: 300, label: '최고의 가성비' },
  { grade: 'A', max: 700, label: '아주 좋음' },
  { grade: 'B', max: 1500, label: '무난함' },
  { grade: 'C', max: 3000, label: '아쉬움' },
  { grade: 'D', max: Number.POSITIVE_INFINITY, label: '사치' },
] as const;

export type ValueGrade = (typeof VALUE_GRADES)[number];

export interface GearCost {
  /** 사용 시작일 ~ 종료일(방출일 또는 오늘) 일 수, 당일 포함 */
  daysUsed: number;
  /** 실제 부담한 금액 = 구입가 - 방출가 */
  netCost: number;
  /** 일일 사용 비용 = netCost / daysUsed */
  dailyCost: number;
  /** 월 환산 비용 (30일) */
  monthlyCost: number;
  /** 방출가 / 구입가 (잔존 가치율, 0~1) */
  retention: number;
  grade: ValueGrade;
  /** 계산 기준 종료일 'YYYY-MM-DD' */
  endDate: string;
  /** 아직 사용 중이라 매일 값이 바뀌는지 */
  ongoing: boolean;
}

/**
 * 일일 사용 비용(가성비 지수) 계산.
 * - 사용 중(active): 오늘(KST, 빌드 시점)까지, 방출가 0 으로 가정
 * - 방출(sold) / 은퇴(retired): soldDate 까지 (retired 에 soldDate 가 없으면 오늘까지)
 */
export function calcGearCost(data: GearEntry['data'], today: string = todayKst()): GearCost {
  const start = toIsoDate(data.boughtDate);
  const ongoing = data.soldDate === null;
  const endDate = data.soldDate ? toIsoDate(data.soldDate) : today;
  const daysUsed = Math.max(1, diffDays(start, endDate) + 1);
  const netCost = Math.max(0, data.boughtPrice - data.soldPrice);
  const dailyCost = netCost / daysUsed;
  const grade = VALUE_GRADES.find((g) => dailyCost <= g.max) ?? VALUE_GRADES[VALUE_GRADES.length - 1];
  return {
    daysUsed,
    netCost,
    dailyCost,
    monthlyCost: dailyCost * 30,
    retention: data.boughtPrice > 0 ? data.soldPrice / data.boughtPrice : 0,
    grade,
    endDate,
    ongoing,
  };
}

/** draft 를 제외한 전체 기기, 최근 구입순 */
export async function getAllGear(): Promise<GearEntry[]> {
  const items = await getCollection('gear', ({ data }) => import.meta.env.DEV || !data.draft);
  return items.sort((a, b) => b.data.boughtDate.getTime() - a.data.boughtDate.getTime());
}
