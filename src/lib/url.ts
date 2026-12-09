/**
 * base 경로(GitHub Pages 프로젝트 사이트의 /repo-name 등)를 반영한 내부 링크를 만든다.
 * url('/gear/') → '/gadget-web/gear/'
 */
export function url(path = '/'): string {
  const base = import.meta.env.BASE_URL.replace(/\/$/, '');
  const clean = path.startsWith('/') ? path : `/${path}`;
  return `${base}${clean}`;
}

/** 현재 경로가 메뉴 경로에 해당하는지 (base 경로 제거 후 비교) */
export function isActivePath(currentPath: string, menuPath: string): boolean {
  const base = import.meta.env.BASE_URL.replace(/\/$/, '');
  const current = currentPath.replace(base, '') || '/';
  if (menuPath === '/') return current === '/';
  return current.startsWith(menuPath.replace(/\/$/, ''));
}
