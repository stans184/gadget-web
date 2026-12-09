#!/usr/bin/env node
/**
 * 로컬 개발용 샘플 데이터(src/data/garmin.json, games.json)를 만든다.
 * 실제 데이터는 DB Repo(gadget-hub-data)에서 동기화되며, 이 스크립트의 출력에는 "sample": true 가 붙는다.
 *
 *   npm run sample-data                # 오늘(KST)까지 90일
 *   npm run sample-data -- 2026-12-09  # 지정한 날짜까지 90일
 *
 * 시드 고정 난수를 써서 같은 종료일이면 항상 같은 결과가 나온다.
 */
import { writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const DAYS = 90;
const endArg = process.argv[2];
const end = endArg ?? new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Seoul' }).format(new Date());
if (!/^\d{4}-\d{2}-\d{2}$/.test(end)) {
  console.error('종료일은 YYYY-MM-DD 형식이어야 합니다.');
  process.exit(1);
}

// mulberry32 — 작은 시드 고정 PRNG
function rng(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const rand = rng(20261209);
const between = (min, max) => min + rand() * (max - min);
const pick = (xs) => xs[Math.floor(rand() * xs.length)];
const round = (v, d = 0) => Math.round(v * 10 ** d) / 10 ** d;
const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));

function addDays(iso, n) {
  const d = new Date(`${iso}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}
const dates = Array.from({ length: DAYS }, (_, i) => addDays(end, i - DAYS + 1));
const weekday = (iso) => new Date(`${iso}T00:00:00Z`).getUTCDay(); // 0 = 일요일

// ── 게임 ────────────────────────────────────────────────
// 기간을 나눠서 그 시기에 주로 하던 게임을 정한다.
const schedule = [
  { from: 0, to: 34, playstation: '아스트로 봇', nintendo: '마리오 카트 월드' },
  { from: 30, to: 66, playstation: '스텔라 블레이드', nintendo: '동키콩 바난자' },
  { from: 60, to: DAYS, playstation: '고스트 오브 요테이', nintendo: '마리오 카트 월드' },
];

const sessions = [];
dates.forEach((date, i) => {
  const wd = weekday(date);
  const weekend = wd === 0 || wd === 6;
  const slot = schedule.filter((s) => i >= s.from && i < s.to).at(-1);
  // 플레이스테이션: 주말에 길게, 평일엔 가끔
  if (rand() < (weekend ? 0.8 : 0.35)) {
    const minutes = Math.round(weekend ? between(70, 220) : between(30, 110));
    const endHour = weekend ? Math.floor(between(21, 26)) : Math.floor(between(21, 25));
    sessions.push({
      date,
      platform: 'playstation',
      title: slot.playstation,
      minutes,
      endedAt: `${String(endHour % 24).padStart(2, '0')}:${pick(['00', '15', '30', '45'])}`,
    });
  }
  // 닌텐도: 짧게 자주 (출퇴근·자기 전)
  if (rand() < 0.45) {
    sessions.push({
      date,
      platform: 'nintendo',
      title: slot.nintendo,
      minutes: Math.round(between(15, 70)),
      endedAt: `${String(Math.floor(between(20, 24))).padStart(2, '0')}:${pick(['00', '20', '40'])}`,
    });
  }
});

const minutesBy = (title) => sessions.filter((s) => s.title === title).reduce((sum, s) => sum + s.minutes, 0);
const firstDate = (title) => sessions.find((s) => s.title === title)?.date ?? null;
const lastDate = (title) => sessions.filter((s) => s.title === title).at(-1)?.date ?? null;

const library = [
  { title: '아스트로 봇', platform: 'playstation', status: 'cleared', progress: 100 },
  { title: '스텔라 블레이드', platform: 'playstation', status: 'cleared', progress: 72 },
  { title: '고스트 오브 요테이', platform: 'playstation', status: 'playing', progress: 38 },
  { title: '마리오 카트 월드', platform: 'nintendo', status: 'playing', progress: null },
  { title: '동키콩 바난자', platform: 'nintendo', status: 'cleared', progress: 85 },
].map((g) => ({
  ...g,
  startedDate: firstDate(g.title),
  clearedDate: g.status === 'cleared' ? lastDate(g.title) : null,
  playtimeHours: round(minutesBy(g.title) / 60, 1),
}));

// ── 가민 ────────────────────────────────────────────────
const daily = [];
const activities = [];
let prevActiveMinutes = 0;
const isLate = (endedAt) => {
  const hour = Number(endedAt.slice(0, 2));
  return hour <= 3 || hour >= 23;
};
dates.forEach((date) => {
  const wd = weekday(date);
  // 가민은 수면을 '일어난 날짜'에 기록한다. → date 의 수면 = 전날 밤의 잠.
  // 전날 밤 늦게까지 오래 게임을 하면 수면이 살짝 짧아지고 점수가 떨어지도록 만든다.
  const prev = addDays(date, -1);
  const lateGame = sessions
    .filter((s) => s.date === prev)
    .reduce((sum, s) => sum + s.minutes * (isLate(s.endedAt) ? 1.4 : 0.6), 0);

  // 운동
  let activeMinutes = 0;
  if ([2, 4].includes(wd) && rand() < 0.85) {
    const km = round(between(5, 9), 2);
    const pace = between(5.3, 6.1); // 분/km
    const duration = round(km * pace);
    activeMinutes += duration;
    activities.push({ date, type: 'running', name: '이지 런', durationMinutes: duration, distanceKm: km, avgHr: Math.round(between(138, 152)), calories: Math.round(km * 68) });
  }
  if (wd === 0 && rand() < 0.8) {
    const km = round(between(12, 21), 2);
    const pace = between(5.6, 6.3);
    const duration = round(km * pace);
    activeMinutes += duration;
    activities.push({ date, type: 'running', name: '롱 런', durationMinutes: duration, distanceKm: km, avgHr: Math.round(between(142, 156)), calories: Math.round(km * 70) });
  }
  if ([1, 3, 5].includes(wd) && rand() < 0.6) {
    const duration = Math.round(between(35, 60));
    activeMinutes += duration;
    activities.push({ date, type: 'strength', name: '근력 운동', durationMinutes: duration, distanceKm: null, avgHr: Math.round(between(105, 125)), calories: Math.round(duration * 6) });
  }
  if (wd === 6 && rand() < 0.5) {
    const km = round(between(25, 55), 1);
    const duration = Math.round(km * between(2.4, 3));
    activeMinutes += duration;
    activities.push({ date, type: 'cycling', name: '한강 라이딩', durationMinutes: duration, distanceKm: km, avgHr: Math.round(between(122, 140)), calories: Math.round(km * 25) });
  }

  const sleepMinutes = Math.round(clamp(between(380, 470) - lateGame * 0.25 + (prevActiveMinutes > 0 ? 8 : 0), 290, 540));
  const sleepScore = Math.round(clamp(between(70, 90) - lateGame * 0.07 + (prevActiveMinutes > 0 ? 3 : 0) + (sleepMinutes - 420) * 0.05, 38, 98));
  prevActiveMinutes = activeMinutes;
  daily.push({
    date,
    sleepMinutes,
    sleepScore,
    deepSleepMinutes: Math.round(sleepMinutes * between(0.15, 0.24)),
    restingHr: Math.round(between(45, 51) + (sleepScore < 65 ? 2 : 0)),
    hrv: Math.round(between(52, 72) - (sleepScore < 65 ? 6 : 0)),
    steps: Math.round(between(5500, 9500) + activeMinutes * 95),
    bodyBattery: Math.round(clamp(sleepScore + between(-12, 8), 20, 100)),
  });
});

const updatedAt = `${end}T06:00:00+09:00`;
const out = (name, data) => {
  const file = fileURLToPath(new URL(`../src/data/${name}`, import.meta.url));
  writeFileSync(file, `${JSON.stringify(data, null, 2)}\n`);
  console.log(`wrote ${file}`);
};

out('garmin.json', { updatedAt, sample: true, daily, activities });
out('games.json', { updatedAt, sample: true, sessions, library });
