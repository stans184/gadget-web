import { getCollection, type CollectionEntry } from 'astro:content';

export type WikiEntry = CollectionEntry<'wiki'>;

/** draft 를 제외한 전체 위키 문서, 최근 수정순 */
export async function getAllWiki(): Promise<WikiEntry[]> {
  const items = await getCollection('wiki', ({ data }) => import.meta.env.DEV || !data.draft);
  return items.sort((a, b) => b.data.updatedDate.getTime() - a.data.updatedDate.getTime());
}
