# 🎤 노래방 아틀리에 (karaoke-atelier)

중저음 방송톤 → **상큼·청량·살랑살랑** 귀여운 노래방 톤으로 바꾸는 발성 훈련 & 애창곡 노트 단일 HTML 아틀리에.
외부 CDN 없는 단일 `index.html`, 한국어 UI, 다크(기본·보컬 부스 네온) / 라이트 모드, 반응형(데스크톱 + 모바일 390px).
기존 아틀리에 공통형(패밀리 바 · `🔄 동기화` · 운영자 모드 · 피드백 · JSON 백업 · 게스트 숨김 규칙)을 그대로 따른다.

- 라이브(저장소 생성 후): https://whdhrdus07-beep.github.io/karaoke-atelier/
- 저장: `localStorage` prefix `kar.`
  - `kar.theme.v1` 테마 `dark` / `light`
  - `kar.tab.v1` 마지막으로 연 탭
  - `kar.lab.preset.v1` 선택한 목표 톤 프리셋 (기본 `fresh` = 상큼·청량·살랑살랑)
  - `kar.lab.check.v1` 오늘의 핵심 5요소 연습 체크 `{ date, items }` (날짜가 바뀌면 자동으로 비워 짐)
  - `kar.routine.v1` 5분 루틴 완료 기록 `{ lastDate, streak, total }`
  - `kar.dex.bm.v1` 톤별 기술 도감 북마크 `{ id: true }`
  - `kar.dex.check.v1` 톤별 기술 도감 연습 체크 `{ id: true }`
  - `kar.refs.v1` 레퍼런스 곡 배열 (기본 3곡 시드 포함)
  - `kar.notes.v1` 내 노래방 노트 배열 (샘플 2곡 포함)

## 탭 4개

1. **01 발성 변환 Lab**
   - 중저음 방송톤 vs 귀여운 노래방 톤 비교표 6행 (후두 위치 · 비강 공명 · 성대 접촉 · 입모양/미소 · 호흡/어택 · 끝음 처리)
   - 인라인 SVG 다이어그램: 흉성(가슴·목) vs 두성·비강 공명(코·앞니 뒤) 위치 비교 (후두 ↓/↑ 표시)
   - 목표 톤 프리셋 5종 — 첫 번째 기본 선택 `🍋 상큼·청량·살랑살랑`, `⭐ 아이돌 미성`, `💕 애교 꺾기`, `🌙 달달 발라드`, `✨ 애니 캐릭터 톤`
     → 클릭하면 핵심 5요소 권장값(미터 %)·라벨·연습 팁·어울리는 곡이 즉시 전환
   - 핵심 5요소 가이드 카드 (후두 위치 · 비강 공명 · 성대 접촉 · 입모양·미소 · 호흡·어택·끝음) + 오늘 체크(날짜별)
   - 매일 5분 워밍업·발성 루틴 타이머: 1분 립트릴·허밍 → 1분 비강 공명 → 1분 미소 후두 위치 → 1분 구간 반복 → 1분 쿨다운
     (시작/일시정지 · 다음 단계 · 리셋 · 단계 클릭 점프 · 원형 진행 링 · 자동 다음 단계 · 완료 시 연속 일수 기록)
2. **02 톤별 기술 도감**
   - 실전 발성 기술 15장 — 기초 2(립트릴·허밍, 복식 호흡) / 공명 4(하이 래링스, 비강 공명, 웃는 입꼬리 공명, 모음 좁히기) / 성대 4(미성·얇은 성대 접촉, 가성 연결, 에어리, 다운 릴리즈) / 표현 5(애교 꺾기, 아이돌 스타카토, 청량 떼창 벨팅, 끝음 띄우기, 발음 앞당기기)
   - 카테고리 필터 + 검색 + ⭐ 북마크만 보기 + 카드 상세 모달(원리 · 따라 하는 단계 · 잘 될 때 느낌 · 실수/목 무리 주의 신호 · 어울리는 곡 느낌)
   - 카드·모달에서 북마크(⭐) / 연습 체크(✓) (`localStorage` 저장)
3. **03 레퍼런스 곡 & 구간 분석**
   - 기본 시드 3곡 (다른 사람의 아바타/피드 이미지는 저장소에 넣지 않고 링크와 분석 텍스트만 수록)
     - `장발남 "🍬"` — **Candy - NCT DREAM** (`https://z3p.me/eo7hjS2`)
     - `장발남 "새벽에 슬쩍"` — **I'm Your Girl - S.E.S** (`https://z3p.me/HSv1eA2`)
     - `하곰 habear Ⓖ⋆⁺` — **노래팀 러브송 (#간지크루연말행사)** (`https://z3p.me/AYtjw53`)
   - 곡별 발성 포인트 · `🔀 중저음 방송톤 → 귀여운 톤 전환 포인트` · 파트별 메모(인트로/벌스/프리코러스/후렴/애드리브) 초안 — Candy·I'm Your Girl 메모에 상큼·청량·살랑살랑 키워드 반영
   - 태그 필터(`#아이돌` `#청량` `#귀여운톤` `#중저음반전` `#상큼살랑` `#러브송` `#크루`), 원클릭 `🔗 피드 열기`, 추가·수정·삭제 모달(파트 행 추가/삭제)
4. **04 내 노래방 노트**
   - 곡명 · 가수 · 원키 · 내 키(± 반키 −/＋ 버튼 + 슬라이더 −6~+6, 원키가 음이름이면 전조 자동 계산 예: D +2 → E) · 최고음 메모 · 상태(연습 중/가능/애창곡) · 성공 구간 · 아쉬운 구간 · 녹음 피드백 · 목 컨디션
   - 카드에서 바로 키 반키 조절 · 상태 변경 가능, 검색 · 상태 필터 · 정렬(최근 수정/곡명/내 키 높은순/애창곡 우선)
   - 요약 카운터(전체/연습 중/가능/애창곡), 샘플 2곡(Candy, I'm Your Girl 기반 템플릿 · 삭제 가능)

## 구조

```
index.html                 앱 본체(단일 HTML, CDN 없음). _src/build_index.py 로 조립
.nojekyll                  GitHub Pages Jekyll 비활성
_src/head.html             CSS(다크·라이트 변수, 레이아웃, 반응형)
_src/body.html             마크업(패밀리 바 · 헤더 · 탭 4개 · 모달 3종)
_src/app.js                로직(프리셋 · 타이머 · 도감 · 레퍼런스 · 노트 · JSON 백업 훅)
_src/build_index.py        조립 스크립트(공용 위젯 텍스트·site_key·prefix 치환)
_src/blocks/owner_css.html 운영자 모드 가드 CSS(공용)
_src/blocks/footer_widgets.html  공용 동기화 모달 · 게스트 동기화 · 운영자/마스터 동기화 · 운영자 배지 · 피드백
tools/e2e_check.py         로컬 HTTP 서버 + Playwright E2E(97개 체크 + 스크린샷)
_tmp/shots/                검증 스크린샷 · .gitignore 제외
```

## 공용 동기화 규격

- `🔄 동기화` 모달: `site_key = "karaoke-atelier"`, prefix `kar.`
- 게스트 숨김 규칙 유지: 게스트에게는 맨 위 `☁️ 내 노래방 아틀리에 연습 기록 클라우드 동기화`와 JSON 백업만 보이고, `🔐 운영자 동기화`·`📦 패밀리 전체 마스터 동기화`는 `.as-owner-only[data-owner-only]`로 감싸 운영자 모드에서만 보임
- `G_PREFIXES`·`MASTER_PREFIXES`·`G_LABELS`·`MASTER_LABELS`에 `kar.`(`karaoke-atelier`)·`cin.`(`cinema-atelier`) 추가
- JSON 백업·복원은 `window.karExportJson` / `window.karImportJson` (동기화 모달 맨 아래 버튼이 호출)

## 검증 (2026-12-28)

`LD_LIBRARY_PATH=/workspace/.aptwork/jslibs/usr/lib/x86_64-linux-gnu python3 tools/e2e_check.py`
→ **97 checks · 97 PASS · 0 FAIL** (데스크톱 1280×900 · 모바일 390×844, 콘솔·페이지 에러 0, 가로 넘침 0)

- 4개 탭 전환 · 프리셋 전환/저장 · 5요소 오늘 체크 · 타이머 시작/일시정지/다음/리셋/점프/완료 기록
- 도감 카테고리·검색·북마크·북마크만·상세 모달·연습 체크
- 레퍼런스 시드 3곡·링크·태그 필터·추가/수정/삭제
- 노트 샘플 2곡·추가·키 조절(−/＋·전조 계산)·상태 변경·검색·필터·정렬·삭제·새로고침 유지(localStorage)
- JSON 백업 내보내기(`karaoke-atelier-backup-YYYYMMDD.json`, `kar.*` 키만) · 게스트 동기화 모달 숨김 확인
- 다크/라이트 테마 전환 · 모바일 390px 전 화면(탭·모달 포함) 가로 넘침 0

스크린샷: `_tmp/shots/01_lab_top.png` … `19_mobile_note_modal.png`

## 배포 상태

- 로컬 git 저장소만 준비됨 (`main` · `gh-pages`, 둘 다 같은 v1.0 커밋). 원격·gh-pages 푸시는 아직 안 됨.
- GitHub 저장소 `whdhrdus07-beep/karaoke-atelier` 가 만들어지면:
  `git remote add origin https://github.com/whdhrdus07-beep/karaoke-atelier.git && git push -u origin main && git push origin gh-pages`
- 이후 다른 아틀리에 패밀리 바에 노래방 아틀리에 링크를 이어 붙이면 됨 (이번 작업에서는 다른 아틀리에 파일은 건드리지 않음)
