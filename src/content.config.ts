import { defineCollection } from 'astro:content';
import { glob } from 'astro/loaders';
import { z } from 'astro/zod';

/** My Gear 기기 분류 */
export const GEAR_CATEGORIES = ['smartphone', 'playstation', 'nintendo', 'garmin', 'accessory'] as const;
/** My Gear 보유 상태 */
export const GEAR_STATUSES = ['active', 'sold', 'retired'] as const;
/** Tech Wiki 대상 기기 */
export const WIKI_DEVICES = ['smartphone', 'playstation', 'nintendo', 'garmin', 'network', 'general'] as const;
/** Tech Wiki 문서 분류 */
export const WIKI_CATEGORIES = ['setting', 'automation', 'troubleshooting'] as const;

const gear = defineCollection({
  loader: glob({ pattern: '**/*.md', base: './src/content/gear' }),
  schema: z
    .object({
      name: z.string(),
      category: z.enum(GEAR_CATEGORIES),
      status: z.enum(GEAR_STATUSES),
      boughtDate: z.coerce.date(),
      /** 방출(판매)일. retired 기기는 '사용 종료일'로 써도 된다. */
      soldDate: z.coerce.date().nullable().default(null),
      boughtPrice: z.number().int().nonnegative(),
      soldPrice: z.number().int().nonnegative().default(0),
      rating: z.number().min(0).max(5),
      tags: z.array(z.string()).default([]),
      // ── 아래는 README 예시에 없는 선택 필드 ──
      /** 목록 카드에 노출할 한 줄 요약 */
      summary: z.string().optional(),
      /** 상세 페이지 스펙 표 (예: { 디스플레이: "1.4\" AMOLED" }) */
      specs: z.record(z.string(), z.string()).optional(),
      /** true 면 빌드에서 제외 */
      draft: z.boolean().default(false),
    })
    .refine((d) => d.status !== 'sold' || d.soldDate !== null, {
      message: 'status 가 "sold" 이면 soldDate 를 입력해야 합니다.',
      path: ['soldDate'],
    }),
});

const wiki = defineCollection({
  loader: glob({ pattern: '**/*.md', base: './src/content/wiki' }),
  schema: z.object({
    title: z.string(),
    device: z.enum(WIKI_DEVICES),
    category: z.enum(WIKI_CATEGORIES),
    updatedDate: z.coerce.date(),
    tags: z.array(z.string()).default([]),
    summary: z.string().optional(),
    draft: z.boolean().default(false),
  }),
});

export const collections = { gear, wiki };
