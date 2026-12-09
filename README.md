# Gadget Hub — Play, Move, Gear & Automation

스마트폰, 플레이스테이션, 닌텐도, 가민(Garmin)을 중심으로 라이프로그 시각화, 최신 소식 자동 수집, 장비 아카이브, 개인 세팅 위키를 한곳에 모은 정적 웹 허브입니다.

- **Live Site:** `https://YOUR_USERNAME.github.io`
- **Data Pipeline Repo:** [gadget-hub-data](https://github.com/YOUR_USERNAME/gadget-hub-data)

---

## 핵심 메뉴 구성

| 메뉴 | 경로 | 주요 기능 | 업데이트 방식 |
| :--- | :--- | :--- | :--- |
| **Play & Move** | `/play-move` | 가민 수면·운동 기록과 콘솔(PS/닌텐도) 플레이 타임·클리어 기록을 통합 시각화하는 라이프로그 대시보드 | DB Repo에서 매일 자동 동기화 (`garmin.json`, `games.json`) |
| **Gadget Radar** | `/radar` | 닌텐도 eShop·PS Store 할인, 가민·콘솔 펌웨어 업데이트, 주요 스마트폰 뉴스 필터링 피드 | DB Repo에서 주기적 자동 수집 (`radar.json`) |
| **My Gear** | `/gear` | 거쳐 온 스마트폰·콘솔·워치 변천사, 구입가·방출가 기반 **일일 사용 비용(가성비 지수)** 자동 계산 및 장기 실사용 후기 | Markdown 문서 직접 작성 |
| **Tech Wiki & Automation** | `/wiki` | 가민 데이터 필드 세팅, 스마트폰 자동화(단축어/모드 및 루틴), PS5·닌텐도 TV·네트워크 최적화 가이드 | Markdown 문서 직접 작성 |

---

## 시스템 아키텍처

봇의 자동 커밋으로 웹 저장소 히스토리가 지저분해지지 않도록 **UI/콘텐츠 저장소(Web Repo)**와 **데이터 수집 저장소(DB Repo)**를 분리해 운영합니다.

```mermaid
flowchart LR
    A[Garmin / RSS / Store Feeds] -->|GitHub Actions Cron| B[(DB Repo: gadget-hub-data)]
    B -->|JSON Commit & repository_dispatch| C[Web Repo: YOUR_USERNAME.github.io]
    D[My Gear / Tech Wiki Markdown] -->|Git Push| C
    C -->|Astro Build| E[GitHub Pages]
```

---

## 기술 스택

- **Framework:** [Astro](https://astro.build/) (정적 마크다운 관리 + 아일랜드 아키텍처)
- **Styling:** Tailwind CSS
- **Visualization:** ECharts 또는 Chart.js (`Play & Move` 차트 렌더링)
- **Search:** Pagefind (서버 없는 정적 전문 검색 — `My Gear`, `Tech Wiki` 통합 검색)
- **Hosting & CI/CD:** GitHub Pages & GitHub Actions

---

## 폴더 구조

```text
gadget-web/
├── .github/
│   └── workflows/
│       └── deploy.yml          # push 또는 DB Repo의 dispatch 신호 시 자동 빌드·배포
├── scripts/
│   └── generate-sample-data.mjs  # 로컬 개발용 샘플 garmin/games JSON 생성
├── src/
│   ├── content.config.ts       # gear / wiki 컬렉션 frontmatter 스키마
│   ├── content/
│   │   ├── gear/               # My Gear: 기기별 스펙, 구매 이력, 장기 후기 (.md)
│   │   └── wiki/               # Tech Wiki: 기기 세팅, 자동화 레시피 (.md)
│   ├── data/                   # DB Repo에서 동기화되는 JSON (garmin / games / radar)
│   ├── lib/                    # 데이터 스키마·집계, 가성비 계산, 포맷 헬퍼
│   ├── components/
│   │   ├── charts/             # 수면·운동·게임 상관관계 차트 (ECharts)
│   │   ├── radar/              # 뉴스·할인·펌웨어 필터 카드
│   │   ├── gear/               # 기기 카드, 변천사 타임라인, 가성비 등급
│   │   └── ui/                 # 헤더, 다크모드 토글, 공통 카드
│   ├── layouts/                # 공통 헤더, 다크모드, 네비게이션
│   ├── styles/global.css       # Tailwind v4 + typography
│   └── pages/
│       ├── index.astro         # 홈 (최근 활동·최신 레이더·최근 후기 요약)
│       ├── play-move.astro     # Play & Move 대시보드
│       ├── radar.astro         # Gadget Radar 피드
│       ├── search.astro        # Pagefind 통합 검색
│       ├── gear/               # My Gear 목록 및 상세 페이지
│       └── wiki/               # Tech Wiki 목록 및 상세 페이지
└── astro.config.mjs
```

---

## 콘텐츠 작성 규칙 (Frontmatter 예시)

### My Gear (`src/content/gear/*.md`)
```yaml
---
name: "Garmin Forerunner 965"
category: "garmin"              # smartphone | playstation | nintendo | garmin | accessory
status: "active"                # active | sold | retired
boughtDate: 2025-03-10
soldDate: null
boughtPrice: 799000
soldPrice: 0
rating: 4.5
tags: ["러닝", "AMOLED", "수면트래킹"]
# ── 선택 필드 ──
summary: "목록 카드에 보이는 한 줄 요약"
specs:                          # 상세 페이지 스펙 표
  디스플레이: "1.4인치 AMOLED"
draft: false                    # true 면 배포에서 제외
---
```

- **일일 사용 비용** = (구입가 − 방출가) ÷ 사용 일수. 사용 중인 기기는 방출가 0원, 빌드 날짜까지로 계산합니다.
- 가성비 등급(S~D) 기준은 `src/lib/gear.ts` 의 `VALUE_GRADES` 에서 조정합니다.
- `status: "sold"` 인데 `soldDate` 가 없으면 빌드가 실패합니다.

### Tech Wiki & My Automation (`src/content/wiki/*.md`)
```yaml
---
title: "가민 러닝 화면 데이터 필드 최적화 세팅"
device: "garmin"
category: "setting"             # setting | automation | troubleshooting
updatedDate: 2026-12-09
tags: ["가민", "데이터필드", "러닝"]
# ── 선택 필드 ──
summary: "목록 카드에 보이는 한 줄 요약"
draft: false
---
```

- `device`: `smartphone | playstation | nintendo | garmin | network | general`

> `src/content/` 에 들어 있는 글은 형식 확인용 **샘플**입니다. 실제 후기·세팅으로 교체하세요.

---

## DB Repo 데이터 규약 (`src/data/*.json`)

DB Repo는 아래 형식의 JSON을 `data/` 폴더(저장소 변수 `DATA_DIR` 로 변경 가능)에 커밋합니다. 형식이 맞지 않으면 **빌드가 실패해 깨진 데이터가 배포되지 않습니다** (스키마: `src/lib/data.ts`). `"sample": true` 이면 화면에 '샘플 데이터' 배지가 뜹니다.

<details>
<summary><code>garmin.json</code></summary>

```jsonc
{
  "updatedAt": "2026-12-09T06:00:00+09:00",
  "daily": [
    // 수면은 가민처럼 '일어난 날짜'에 기록
    { "date": "2026-12-09", "sleepMinutes": 432, "sleepScore": 81, "deepSleepMinutes": 85,
      "restingHr": 47, "hrv": 63, "steps": 11234, "bodyBattery": 78 }
  ],
  "activities": [
    // type: running | cycling | strength | walking | swimming | hiking | other
    { "date": "2026-12-08", "type": "running", "name": "이지 런", "durationMinutes": 46,
      "distanceKm": 8.2, "avgHr": 142, "calories": 560 }
  ]
}
```
</details>

<details>
<summary><code>games.json</code></summary>

```jsonc
{
  "updatedAt": "2026-12-09T06:00:00+09:00",
  "sessions": [
    // platform: playstation | nintendo, endedAt(선택): 마지막 플레이 종료 시각
    { "date": "2026-12-08", "platform": "playstation", "title": "게임 제목", "minutes": 95, "endedAt": "23:40" }
  ],
  "library": [
    // status: playing | cleared | backlog | dropped, playtimeHours 가 null 이면 sessions 합계로 계산
    { "title": "게임 제목", "platform": "nintendo", "status": "cleared", "startedDate": "2026-10-12",
      "clearedDate": "2026-11-09", "playtimeHours": 8.8, "progress": 85 }
  ]
}
```
</details>

<details>
<summary><code>radar.json</code></summary>

```jsonc
{
  "updatedAt": "2026-12-09T06:00:00+09:00",
  "items": [
    // type: deal | firmware | news, device: smartphone | playstation | nintendo | garmin | general
    { "id": "eshop-123", "type": "deal", "device": "nintendo", "source": "Nintendo eShop",
      "title": "...", "summary": "...", "url": "https://...", "publishedAt": "2026-12-09T00:10:00+09:00",
      "deal": { "price": 38880, "originalPrice": 64800, "endsAt": "2026-12-25T23:59:00+09:00" } },
    { "id": "fw-1", "type": "firmware", "device": "garmin", "source": "Garmin", "title": "...",
      "url": "https://...", "publishedAt": "...", "version": "20.26" }
  ]
}
```
</details>

---

## 로컬 실행 및 배포

```bash
# 1. 의존성 설치
npm install

# 2. 로컬 개발 서버 실행
npm run dev

# 3. 프로덕션 빌드 테스트 (Astro 빌드 + Pagefind 색인)
npm run build && npm run preview

# 타입·스키마 검사
npm run check

# 샘플 데이터 다시 만들기 (기본: 오늘까지 90일)
npm run sample-data
```

> 검색(`/search`)은 Pagefind 색인이 빌드 시 만들어지므로 `npm run dev` 에서는 동작하지 않고, `build` 후 `preview` 에서 확인할 수 있습니다.

### GitHub Pages 배포 설정

1. 저장소 **Settings → Pages → Source** 를 **GitHub Actions** 로 지정합니다.
2. (DB Repo 연동 시) **Settings → Secrets and variables → Actions** 에서
   - 변수 `DATA_REPO` = `YOUR_USERNAME/gadget-hub-data`
   - 변수 `DATA_DIR` = JSON 이 들어 있는 폴더 (기본 `data`)
   - DB Repo가 비공개라면 읽기 권한 토큰을 시크릿 `DATA_REPO_TOKEN` 에 등록
3. DB Repo의 수집 워크플로 마지막 단계에서 웹 저장소로 dispatch 이벤트를 보냅니다.

```yaml
- name: Notify web repo
  run: |
    curl -sS -X POST \
      -H "Authorization: Bearer ${{ secrets.WEB_REPO_DISPATCH_TOKEN }}" \
      -H "Accept: application/vnd.github+json" \
      https://api.github.com/repos/YOUR_USERNAME/gadget-web/dispatches \
      -d '{"event_type":"data-updated"}'
```

`SITE_URL` / `BASE_PATH` 는 `actions/configure-pages` 가 자동으로 넣어 주므로, `USERNAME.github.io` 저장소(루트)든 일반 저장소(`/gadget-web` 하위 경로)든 그대로 배포됩니다.

- `main` 브랜치에 글을 커밋해 푸시하거나, DB Repo에서 데이터 갱신 완료 이벤트(`repository_dispatch`)가 들어오면 GitHub Actions가 최신 JSON을 받아 사이트를 자동 재배포합니다.

---

## 구축 로드맵

- [ ] **Phase 1:** Astro 기본 레이아웃 배포 + `My Gear` & `Tech Wiki` 첫 글 업로드
  - [x] 레이아웃·다크모드·네비게이션, My Gear(변천사 타임라인·가성비 계산)·Tech Wiki(목차·관련 문서) 페이지
  - [x] Pagefind 통합 검색, GitHub Pages 배포 워크플로
  - [ ] 샘플 글을 실제 후기·세팅 글로 교체 후 첫 배포
- [ ] **Phase 2:** DB Repo 연동 및 `Gadget Radar` 피드 페이지 오픈
  - [x] 레이더 피드 UI (유형·기기·키워드 필터, 할인 마감 표시) + JSON 스키마 검증
  - [x] 배포 워크플로의 DB Repo JSON 동기화 · `repository_dispatch` 수신
  - [ ] DB Repo(`gadget-hub-data`) 수집기 구현 (eShop·PS Store·펌웨어·뉴스 RSS)
- [ ] **Phase 3:** `Play & Move` 가민 수면·운동 및 콘솔 게임 대시보드 차트 구축
  - [x] 수면·운동·게임 차트, 기간 필터(30/60/90일), KPI, 게임↔수면 상관관계 산점도, 게임 라이브러리
  - [ ] DB Repo에서 가민·콘솔 실제 기록 수집