/**
 * Play & Move 차트 옵션 빌더 (브라우저 전용).
 * - 한 차트에 y축은 하나만 둔다(이중 축 금지). 수면 시간과 점수는 툴팁으로 함께 보여 준다.
 * - 시리즈 색은 엔티티에 고정한다(PlayStation=1번, Nintendo=2번 …). 기간 필터가 바뀌어도 색은 그대로.
 */
import type { ActivityGroup, CorrelationPoint, Platform, PlayMoveSeries } from '../../lib/playmove';
import { minutesLabel } from '../../lib/playmove';
import { baseOption, categoryAxis, valueAxis, type ChartTokens, type ECOption } from './theme';

const WEEKDAY = ['일', '월', '화', '수', '목', '금', '토'];
const dayLabel = (iso: string) => {
  const d = new Date(`${iso}T00:00:00Z`);
  return `${d.getUTCMonth() + 1}/${d.getUTCDate()} (${WEEKDAY[d.getUTCDay()]})`;
};

const PLATFORM_LABEL: Record<Platform, string> = { playstation: 'PlayStation', nintendo: 'Nintendo' };
const ACTIVITY_LABEL: Record<ActivityGroup, string> = { running: '러닝', strength: '근력', cycling: '사이클', other: '기타' };

function platformColor(t: ChartTokens, p: Platform) {
  return p === 'playstation' ? t.series[0] : t.series[1];
}
function activityColor(t: ChartTokens, g: ActivityGroup) {
  return g === 'running' ? t.series[0] : g === 'strength' ? t.series[1] : g === 'cycling' ? t.series[2] : t.neutral;
}

interface AxisTooltipParam {
  axisValue: string;
  seriesName: string;
  value: number | null;
  color: string;
}

const swatch = (color: string) =>
  `<span style="display:inline-block;width:8px;height:8px;border-radius:2px;margin-right:6px;background:${color}"></span>`;

/** 1) 수면 시간 막대 (한 시리즈 → 범례 없음), 평균선 */
export function sleepOption(s: PlayMoveSeries, t: ChartTokens): ECOption {
  const hours = s.sleepMinutes.map((m) => (m === null ? null : Math.round((m / 60) * 100) / 100));
  const valid = s.sleepMinutes.filter((m): m is number => m !== null);
  const avg = valid.length ? valid.reduce((a, b) => a + b, 0) / valid.length / 60 : null;
  return {
    ...baseOption(t),
    legend: { show: false },
    grid: { left: 8, right: 16, top: 24, bottom: 8, containLabel: true },
    tooltip: {
      ...(baseOption(t).tooltip as object),
      trigger: 'axis',
      axisPointer: { type: 'shadow', shadowStyle: { color: t.grid, opacity: 0.4 } },
      formatter: (params: AxisTooltipParam[]) => {
        const i = s.dates.indexOf(params[0].axisValue);
        const score = s.sleepScore[i];
        return `<b>${dayLabel(params[0].axisValue)}</b><br/>${swatch(t.series[0])}수면 ${minutesLabel(s.sleepMinutes[i])}<br/><span style="color:${t.inkSecondary}">수면 점수 ${score ?? '—'}</span>`;
      },
    },
    xAxis: categoryAxis(t, s.dates),
    yAxis: valueAxis(t, { min: 0, axisLabel: { color: t.inkSecondary, fontSize: 11, formatter: '{value}h' } }),
    series: [
      {
        name: '수면 시간',
        type: 'bar',
        data: hours,
        barMaxWidth: 14,
        itemStyle: { color: t.series[0], borderRadius: [4, 4, 0, 0] },
        emphasis: { itemStyle: { color: t.series[0], opacity: 0.85 } },
        markLine:
          avg === null
            ? undefined
            : {
                silent: true,
                symbol: 'none',
                lineStyle: { color: t.inkSecondary, width: 1, type: 'solid' },
                label: {
                  position: 'insideEndTop',
                  color: t.ink,
                  fontSize: 11,
                  formatter: `평균 ${minutesLabel(avg * 60)}`,
                },
                data: [{ yAxis: Math.round(avg * 100) / 100 }],
              },
      },
    ],
  };
}

function stackedBars<K extends string>(
  s: PlayMoveSeries,
  t: ChartTokens,
  keys: K[],
  data: Record<K, number[]>,
  label: Record<K, string>,
  color: (k: K) => string,
): ECOption {
  // 기간 내 값이 전혀 없는 시리즈는 범례에서 뺀다(색은 엔티티 고정이라 남은 시리즈 색은 변하지 않음)
  const visible = keys.filter((k) => data[k].some((v) => v > 0));
  return {
    ...baseOption(t),
    tooltip: {
      ...(baseOption(t).tooltip as object),
      trigger: 'axis',
      axisPointer: { type: 'shadow', shadowStyle: { color: t.grid, opacity: 0.4 } },
      formatter: (params: AxisTooltipParam[]) => {
        const rows = params.filter((p) => (p.value ?? 0) > 0);
        const total = rows.reduce((sum, p) => sum + (p.value ?? 0), 0);
        const body = rows.length
          ? rows.map((p) => `${swatch(p.color)}${p.seriesName} ${minutesLabel(p.value)}`).join('<br/>')
          : `<span style="color:${t.inkSecondary}">기록 없음</span>`;
        return `<b>${dayLabel(params[0].axisValue)}</b>${rows.length > 1 ? ` · 합계 ${minutesLabel(total)}` : ''}<br/>${body}`;
      },
    },
    xAxis: categoryAxis(t, s.dates),
    yAxis: valueAxis(t, { min: 0, axisLabel: { color: t.inkSecondary, fontSize: 11, formatter: '{value}분' } }),
    series: visible.map((k) => ({
      name: label[k],
      type: 'bar',
      stack: 'total',
      data: data[k],
      barMaxWidth: 14,
      // 쌓인 막대 사이에 배경색 2px 틈을 만든다
      itemStyle: { color: color(k), borderRadius: 2, borderColor: t.surface, borderWidth: 1 },
      emphasis: { focus: 'series' },
    })),
  };
}

/** 2) 운동 시간 (종목별 누적 막대) */
export function activityOption(s: PlayMoveSeries, t: ChartTokens): ECOption {
  const keys: ActivityGroup[] = ['running', 'strength', 'cycling', 'other'];
  return stackedBars(s, t, keys, s.activity, ACTIVITY_LABEL, (k) => activityColor(t, k));
}

/** 3) 게임 플레이 시간 (플랫폼별 누적 막대) */
export function gameOption(s: PlayMoveSeries, t: ChartTokens): ECOption {
  const keys: Platform[] = ['playstation', 'nintendo'];
  return stackedBars(s, t, keys, s.game, PLATFORM_LABEL, (k) => platformColor(t, k));
}

/** 최소제곱 추세선 양 끝점 */
function trendLine(points: CorrelationPoint[]) {
  if (points.length < 10) return null;
  const n = points.length;
  const mx = points.reduce((a, p) => a + p.x, 0) / n;
  const my = points.reduce((a, p) => a + p.y, 0) / n;
  const sxx = points.reduce((a, p) => a + (p.x - mx) ** 2, 0);
  if (sxx === 0) return null;
  const slope = points.reduce((a, p) => a + (p.x - mx) * (p.y - my), 0) / sxx;
  const x0 = Math.min(...points.map((p) => p.x));
  const x1 = Math.max(...points.map((p) => p.x));
  const at = (x: number) => Math.round((my + slope * (x - mx)) * 10) / 10;
  return [
    [x0, at(x0)],
    [x1, at(x1)],
  ] as const;
}

/** 4) 상관관계 산점도: 그날 게임(또는 운동) 시간 ↔ 그날 밤 수면 점수 */
export function correlationOption(points: CorrelationPoint[], xLabel: string, t: ChartTokens): ECOption {
  const line = trendLine(points);
  return {
    ...baseOption(t),
    legend: { show: false },
    grid: { left: 8, right: 24, top: 24, bottom: 28, containLabel: true },
    tooltip: {
      ...(baseOption(t).tooltip as object),
      trigger: 'item',
      formatter: (p: { data: [number, number, string] }) =>
        `<b>${dayLabel(p.data[2])} 밤</b><br/>${xLabel} ${minutesLabel(p.data[0])}<br/>수면 점수 ${p.data[1]}`,
    },
    xAxis: valueAxis(t, {
      name: `${xLabel} (분)`,
      nameLocation: 'middle',
      nameGap: 28,
      nameTextStyle: { color: t.inkSecondary, fontSize: 11 },
      min: 0,
      splitLine: { show: false },
      axisLine: { show: true, lineStyle: { color: t.axis } },
    }),
    yAxis: valueAxis(t, { name: '수면 점수', nameTextStyle: { color: t.inkSecondary, fontSize: 11, align: 'left' }, scale: true }),
    series: [
      {
        name: '날짜별 기록',
        type: 'scatter',
        symbolSize: 9,
        data: points.map((p) => [p.x, p.y, p.date]),
        // 겹치는 점 구분용 배경색 테두리
        itemStyle: { color: t.series[0], opacity: 0.85, borderColor: t.surface, borderWidth: 1.5 },
        emphasis: { scale: 1.4 },
        markLine: line
          ? {
              silent: true,
              symbol: 'none',
              lineStyle: { color: t.inkSecondary, width: 1.5, type: 'solid' },
              label: { formatter: '추세', color: t.inkSecondary, fontSize: 11, position: 'end' },
              data: [[{ coord: [...line[0]] }, { coord: [...line[1]] }]],
            }
          : undefined,
      },
    ],
  };
}
