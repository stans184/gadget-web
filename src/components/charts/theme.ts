/**
 * 차트 색·잉크 토큰과 ECharts 초기화 헬퍼 (브라우저 전용).
 *
 * 시리즈 색은 검증된 categorical 팔레트의 앞쪽 3칸만 쓴다(라이트/다크 각각 별도 단계).
 * 라이트 모드의 2·3번 색은 배경 대비가 3:1 미만이므로, 범례 + 툴팁 + '표로 보기'를 항상 함께 제공한다.
 */
import * as echarts from 'echarts/core';
import { BarChart, ScatterChart } from 'echarts/charts';
import { GridComponent, LegendComponent, MarkLineComponent, TooltipComponent } from 'echarts/components';
import { SVGRenderer } from 'echarts/renderers';

echarts.use([BarChart, ScatterChart, GridComponent, LegendComponent, MarkLineComponent, TooltipComponent, SVGRenderer]);

export interface ChartTokens {
  surface: string;
  ink: string;
  inkSecondary: string;
  grid: string;
  axis: string;
  /** categorical 슬롯 1~3 */
  series: [string, string, string];
  /** '기타'처럼 정체성이 없는 묶음용 중립색 */
  neutral: string;
}

const LIGHT: ChartTokens = {
  surface: '#ffffff',
  ink: '#191919',
  inkSecondary: '#666666',
  grid: '#e7e7e7',
  axis: '#c2c2c2',
  series: ['#257de0', '#f47230', '#00b894'],
  neutral: '#a3a3a3',
};

const DARK: ChartTokens = {
  surface: '#18181b',
  ink: '#efefef',
  inkSecondary: '#9c9c9c',
  grid: '#303030',
  axis: '#474747',
  series: ['#338ced', '#e76624', '#00a888'],
  neutral: '#6b6b6b',
};

export function currentTokens(): ChartTokens {
  return document.documentElement.classList.contains('dark') ? DARK : LIGHT;
}

export type ECOption = echarts.EChartsCoreOption;

/** 공통 축·툴팁·범례 스타일 */
export function baseOption(t: ChartTokens): ECOption {
  return {
    animationDuration: 300,
    textStyle: { fontFamily: getComputedStyle(document.body).fontFamily, color: t.inkSecondary },
    grid: { left: 8, right: 16, top: 40, bottom: 8, containLabel: true },
    tooltip: {
      backgroundColor: t.surface,
      borderColor: t.grid,
      borderWidth: 1,
      padding: [8, 12],
      textStyle: { color: t.ink, fontSize: 12 },
      extraCssText: 'border-radius:10px;box-shadow:0 4px 16px rgba(0,0,0,.08);',
    },
    legend: {
      top: 0,
      left: 0,
      icon: 'roundRect',
      itemWidth: 10,
      itemHeight: 10,
      itemGap: 16,
      textStyle: { color: t.inkSecondary, fontSize: 12 },
    },
  };
}

export function categoryAxis(t: ChartTokens, dates: string[]) {
  return {
    type: 'category',
    data: dates,
    axisLine: { lineStyle: { color: t.axis } },
    axisTick: { show: false },
    axisLabel: {
      color: t.inkSecondary,
      fontSize: 11,
      hideOverlap: true,
      formatter: (v: string) => `${Number(v.slice(5, 7))}/${Number(v.slice(8, 10))}`,
    },
  };
}

export function valueAxis(t: ChartTokens, extra: Record<string, unknown> = {}) {
  return {
    type: 'value',
    splitLine: { lineStyle: { color: t.grid, width: 1, type: 'solid' } },
    axisLine: { show: false },
    axisTick: { show: false },
    axisLabel: { color: t.inkSecondary, fontSize: 11 },
    ...extra,
  };
}

/**
 * 컨테이너에 차트를 붙이고, 크기 변화·테마 변경 시 자동으로 다시 그린다.
 * build(tokens) 는 현재 테마 토큰으로 전체 옵션을 돌려주는 함수.
 */
export function mountChart(el: HTMLElement, build: (t: ChartTokens) => ECOption) {
  const chart = echarts.init(el, undefined, { renderer: 'svg' });
  let builder = build;
  const draw = () => chart.setOption(builder(currentTokens()), { notMerge: true });
  draw();
  new ResizeObserver(() => chart.resize()).observe(el);
  document.addEventListener('themechange', draw);
  return {
    chart,
    /** 데이터(기간)가 바뀌었을 때 새 builder 로 다시 그린다 */
    update(next: (t: ChartTokens) => ECOption) {
      builder = next;
      draw();
    },
  };
}
