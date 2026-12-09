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
YOUR_USERNAME.github.io/
├── .github/
│   └── workflows/
│       └── deploy.yml          # push 또는 DB Repo의 dispatch 신호 시 자동 빌드·배포
├── src/
│   ├── content/
│   │   ├── gear/               # My Gear: 기기별 스펙, 구매 이력, 장기 후기 (.md)
│   │   └── wiki/               # Tech Wiki: 기기 세팅, 자동화 레시피 (.md)
│   ├── components/
│   │   ├── charts/             # 수면·운동·게임 상관관계 차트 컴포넌트
│   │   └── radar/              # 뉴스·할인·펌웨어 필터 카드
│   ├── layouts/                # 공통 헤더, 다크모드, 네비게이션
│   └── pages/
│       ├── index.astro         # 홈 (최근 활동·최신 레이더·최근 후기 요약)
│       ├── play-move.astro     # Play & Move 대시보드
│       ├── radar.astro         # Gadget Radar 피드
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
---
```

### Tech Wiki & My Automation (`src/content/wiki/*.md`)
```yaml
---
title: "가민 러닝 화면 데이터 필드 최적화 세팅"
device: "garmin"
category: "setting"             # setting | automation | troubleshooting
updatedDate: 2026-12-09
tags: ["가민", "데이터필드", "러닝"]
---
```

---

## 로컬 실행 및 배포

```bash
# 1. 의존성 설치
npm install

# 2. 로컬 개발 서버 실행
npm run dev

# 3. 프로덕션 빌드 테스트
npm run build
```

- `main` 브랜치에 글을 커밋해 푸시하거나, DB Repo에서 데이터 갱신 완료 이벤트(`repository_dispatch`)가 들어오면 GitHub Actions가 최신 JSON을 받아 사이트를 자동 재배포합니다.

---

## 구축 로드맵

- [ ] **Phase 1:** Astro 기본 레이아웃 배포 + `My Gear` & `Tech Wiki` 첫 글 업로드
- [ ] **Phase 2:** DB Repo 연동 및 `Gadget Radar` 피드 페이지 오픈
- [ ] **Phase 3:** `Play & Move` 가민 수면·운동 및 콘솔 게임 대시보드 차트 구축