# Gadget Hub — Play, Move, Gear & Automation

스마트폰, 플레이스테이션, 닌텐도, 가민(Garmin)을 중심으로 라이프로그 시각화, 최신 소식 자동 수집, 장비 아카이브, 개인 세팅 위키를 한곳에 모은 정적 웹 허브입니다.

- **Data Pipeline Repo:** [gadget-hub-data](https://github.com/stans184/gadget-hub-data) (개인 Garmin 데이터 포함 시 **Private** 권장)
- **Mobile Webapp (PWA):** iPhone Safari / Galaxy Chrome·Samsung Internet **홈 화면 추가** 지원 (`manifest.webmanifest`, `apple-touch-icon.png`)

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
    A[Garmin / RSS Feeds] -->|GitHub Actions Cron| B[(Private DB Repo: gadget-hub-data)]
    B -->|git pull + sync-and-build.sh| C[Mac / AWS Lightsail]
    D[Public Web Repo: gadget-web] -->|git pull| C
    C -->|127.0.0.1:4321 + tailscale serve| E[Tailnet HTTPS · iPhone / Galaxy PWA]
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
  "sample": false,
  "daily": [
    // 수면은 가민처럼 '일어난 날짜'에 기록 (미착용/미동기화 날은 null 허용)
    { "date": "2026-12-09", "sleepMinutes": 432, "sleepScore": 81, "deepSleepMinutes": 85,
      "restingHr": 47, "hrv": 63, "steps": 11234, "bodyBattery": 78 }
  ],
  "activities": [
    // type: running | cycling | strength | walking | swimming | hiking | other
    { "id": "12345678901", "date": "2026-12-08", "type": "running", "name": "이지 런", "durationMinutes": 46,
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
    // type: deal | firmware | news, device: smartphone | playstation | nintendo | garmin | network | general
    { "id": "eshop-123", "type": "deal", "device": "nintendo", "source": "Nintendo eShop", "sourceId": "eshop",
      "title": "...", "summary": "...", "url": "https://...", "publishedAt": "2026-12-09T00:10:00+09:00",
      "deal": { "price": 38880, "originalPrice": 64800, "endsAt": "2026-12-25T23:59:00+09:00" } },
    { "id": "fw-1", "type": "firmware", "device": "network", "source": "OpenWrt", "sourceId": "openwrt-releases",
      "title": "v25.12.6", "url": "https://...", "publishedAt": "2026-10-19T09:43:09+00:00", "version": "25.12.6" }
  ]
}
```
</details>

---

## 로컬 실행 및 배포

```bash
# 1. 의존성 설치
npm install

# 2. 로컬 개발 서버 실행 (샘플 데이터)
npm run dev

# 2-b. 로컬에서 옆 폴더의 gadget-hub-data 실데이터로 바로 미리보기 (공개 레포에 커밋되지 않음)
GADGET_DATA_DIR=../gadget-hub-data/data npm run dev

# 3. 프로덕션 빌드 테스트 (Astro 빌드 + Pagefind 색인)
GADGET_DATA_DIR=../gadget-hub-data/data npm run build && npm run preview

# 타입·스키마 검사
npm run check

# 샘플 데이터 다시 만들기 (기본: 오늘까지 90일)
npm run sample-data
```

> 검색(`/search`)은 Pagefind 색인이 빌드 시 만들어지므로 `npm run dev` 에서는 동작하지 않고, `build` 후 `preview` 에서 확인할 수 있습니다.

### 개인 전용 서빙: Mac 또는 AWS Lightsail + Tailscale (권장)

`gadget-hub-data`는 **Private 저장소**에서 GitHub Actions로 매일 자동 수집하고, 실제 웹 서빙은 **Mac 또는 AWS Lightsail**에서 `127.0.0.1:4321`로만 띄운 뒤 **`tailscale serve`**로 본인 Tailnet 기기(iPhone·Galaxy·Mac)에만 HTTPS로 노출합니다.

- 외부 인터넷 포트(80/443)를 열 필요가 없습니다.
- Tailscale MagicDNS가 자동 HTTPS 인증서(`https://<노드명>.<tailnet>.ts.net`)를 발급하므로 iOS/Android PWA(**홈 화면 추가**)가 네이티브로 동작합니다.
- `gadget-web`의 GitHub Actions([deploy.yml](.github/workflows/deploy.yml))는 기본으로 **샘플 데이터 기반 CI 검증만 수행**하므로 실데이터가 공개 GitHub Pages로 유출되지 않습니다.

#### 1. 빌드 & 로컬 전용 서버 실행 (Mac / Lightsail 공통)

```bash
cd gadget-web
# 1) Private gadget-hub-data 를 pull 하고 변경이 있을 때만 dist-live/ 무중단 갱신
SITE_URL=https://<노드명>.<tailnet>.ts.net npm run sync:build

# 2) 로컬 루프백(127.0.0.1:4321)으로 정적 서빙
npm run serve:live

# 3) 별도 터미널에서 Tailscale HTTPS 프록시 활성화 (1회 실행, 백그라운드 유지)
tailscale serve --bg http://127.0.0.1:4321
```

#### 2. Mac에서 시작하기

1. Tailscale 설치 (`brew install --cask tailscale` 또는 App Store) 후 로그인, Tailscale Admin Console → **DNS**에서 **MagicDNS**와 **HTTPS Certificates** 활성화
2. 위 1~3번 명령 실행 후 iPhone/Galaxy에 Tailscale 앱 로그인
3. 스마트폰 브라우저에서 `https://<mac-호스트명>.<tailnet>.ts.net` 접속 → **홈 화면에 추가**
4. 자동 갱신은 `crontab -e` 또는 `launchd`에 30분 주기로 등록:
   ```cron
   */30 * * * * SITE_URL=https://<mac-호스트명>.<tailnet>.ts.net /Users/hyun/WP/gadget-web/scripts/sync-and-build.sh >> /tmp/gadget-hub-sync.log 2>&1
   ```

#### 3. AWS Lightsail (Ubuntu 24.04)로 이전할 때

Lightsail 방화벽은 **SSH(또는 Tailscale SSH만 사용 시 전체 차단)** 외 80/443 포트를 모두 닫아둡니다.

```bash
# 1) Node 22+ & Tailscale 설치
curl -fsSL https://tailscale.com/install.sh | sh
sudo tailscale up

# 2) 저장소 clone (gadget-hub-data 는 Deploy Key 또는 PAT 로 clone)
mkdir -p ~/gadget-hub && cd ~/gadget-hub
git clone https://github.com/stans184/gadget-web.git
git clone https://github.com/stans184/gadget-hub-data.git
cd gadget-web && npm ci

# 3) 최초 빌드 + Tailscale Serve 등록
SITE_URL=https://<lightsail-노드명>.<tailnet>.ts.net npm run sync:build
sudo tailscale serve --bg http://127.0.0.1:4321
```

- 상시 실행: `systemd` 서비스로 `node /home/ubuntu/gadget-hub/gadget-web/scripts/serve-dist.mjs` 등록
- 자동 동기화(`crontab -e`):
  ```cron
  # Garmin(07:30 KST) 및 Radar(매 6시간) 수집 이후 자동 pull & 무중단 리빌드
  */30 * * * * SITE_URL=https://<lightsail-노드명>.<tailnet>.ts.net /home/ubuntu/gadget-hub/gadget-web/scripts/sync-and-build.sh --pull-web >> /home/ubuntu/gadget-hub/sync.log 2>&1
  ```

### (선택) GitHub Pages 공개 배포

공개 사이트로 배포해야 할 경우에만 저장소 변수 `DEPLOY_TARGET=github-pages`를 설정하세요. 기본값에서는 공개 배포가 실행되지 않습니다.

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