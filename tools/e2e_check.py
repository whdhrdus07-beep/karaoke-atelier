#!/usr/bin/env python3
"""🎤 노래방 아틀리에 로컬 E2E 점검 (Playwright headless Chromium + 로컬 HTTP 서버).
실행: LD_LIBRARY_PATH=/workspace/.aptwork/jslibs/usr/lib/x86_64-linux-gnu python3 tools/e2e_check.py
"""
import os
import json
import threading
import functools
import http.server
import socketserver
from playwright.sync_api import sync_playwright

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SHOTS = os.path.join(ROOT, '_tmp', 'shots')
os.makedirs(SHOTS, exist_ok=True)

results = []


def check(name, ok, detail=''):
    results.append((name, bool(ok), str(detail)))
    print(('PASS ' if ok else 'FAIL ') + name + ((' · ' + str(detail)) if detail != '' else ''))


class Quiet(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a):
        pass


def start_server():
    handler = functools.partial(Quiet, directory=ROOT)
    socketserver.TCPServer.allow_reuse_address = True
    httpd = socketserver.TCPServer(('127.0.0.1', 0), handler)
    port = httpd.server_address[1]
    t = threading.Thread(target=httpd.serve_forever, daemon=True)
    t.start()
    return httpd, port


def main():
    httpd, port = start_server()
    URL = 'http://127.0.0.1:%d/index.html' % port
    with sync_playwright() as p:
        b = p.chromium.launch(args=['--no-sandbox'])
        ctx = b.new_context(viewport={'width': 1280, 'height': 900}, accept_downloads=True)
        pg = ctx.new_page()
        errs = []
        pg.on('console', lambda m: errs.append('console:' + m.type + ':' + m.text) if m.type == 'error' else None)
        pg.on('pageerror', lambda e: errs.append('pageerror:' + str(e)))
        pg.on('dialog', lambda d: d.accept())
        pg.goto(URL)
        pg.wait_for_timeout(500)

        # ── 0) 첫 화면 · 구조 ──
        check('타이틀', '노래방 아틀리에' in pg.title(), pg.title())
        check('파비콘 데이터 URI', pg.evaluate("(document.querySelector('link[rel=icon]')||{}).href && document.querySelector('link[rel=icon]').href.startsWith('data:image/svg+xml')"))
        check('패밀리 바 표시', pg.locator('nav.famrow[aria-label="패밀리 사이트"]').is_visible())
        check('패밀리 바 라벨', '아틀리에 패밀리' in pg.locator('nav.famrow').inner_text())
        check('패밀리 바 현재 탭 표시', pg.locator('nav.famrow a.on').inner_text().find('노래방 아틀리에') >= 0)
        check('게스트: 운영자 전용 링크 숨김', pg.locator('nav.famrow a[data-owner-only]').first.is_hidden())
        check('게스트: 운영자 배지 숨김', pg.locator('#hwaniOwnerBadge').is_hidden())
        check('4개 탭', pg.locator('.tab').count() == 4, pg.locator('.tab').count())
        check('외부 CDN 없음', pg.evaluate("document.querySelectorAll('script[src],link[href^=\"http\"]').length") == 0)

        # ── 1) 01 발성 변환 Lab ──
        check('Lab 기본 표시', pg.locator('#panel-lab').is_visible())
        check('비교표 6행', pg.locator('.cmp-row').count() == 6, pg.locator('.cmp-row').count())
        check('다이어그램 SVG', pg.evaluate("document.querySelectorAll('.diagram svg path, .diagram svg circle, .diagram svg ellipse').length") > 20)
        check('프리셋 5개', pg.locator('#presetRow .preset-btn').count() == 5, pg.locator('#presetRow .preset-btn').count())
        first_preset = pg.locator('#presetRow .preset-btn').first
        check('첫 프리셋 = 상큼·청량·살랑살랑 기본 선택', '상큼·청량·살랑살랑' in first_preset.inner_text() and 'on' in (first_preset.get_attribute('class') or ''), first_preset.inner_text())
        check('기본 presetName', '상큼·청량·살랑살랑' in pg.locator('#presetName').inner_text(), pg.locator('#presetName').inner_text())
        check('프리셋 팁에 흉성 무게·입꼬리·비강 등 키워드', all(k in pg.locator('#presetTip').inner_text() for k in ['흉성', '입꼬리', '비강', '끝음']))
        check('핵심 5요소 카드', pg.locator('.el-card').count() == 5, pg.locator('.el-card').count())
        check('기본 세팅 비강 86%', pg.locator('[data-el-pct="nasal"]').inner_text() == '86%', pg.locator('[data-el-pct="nasal"]').inner_text())
        check('기본 세팅 입모양 라벨', '입꼬리' in pg.locator('[data-el-val="smile"]').inner_text(), pg.locator('[data-el-val="smile"]').inner_text())
        pg.screenshot(path=os.path.join(SHOTS, '01_lab_top.png'))

        pg.locator('#presetRow .preset-btn[data-preset="anime"]').click()
        pg.wait_for_timeout(200)
        check('프리셋 전환: 애니 캐릭터 톤', '애니 캐릭터 톤' in pg.locator('#presetName').inner_text() and pg.locator('[data-el-pct="nasal"]').inner_text() == '90%', pg.locator('[data-el-val="larynx"]').inner_text())
        check('프리셋 저장 kar.lab.preset.v1', pg.evaluate("localStorage.getItem('kar.lab.preset.v1')") == 'anime')
        pg.locator('#presetRow .preset-btn[data-preset="fresh"]').click()
        pg.wait_for_timeout(150)

        pg.locator('[data-el-chk="larynx"]').click()
        pg.wait_for_timeout(120)
        check('오늘 체크 토글', pg.locator('#topCheck').inner_text() == '1' and pg.locator('[data-el-chk="larynx"]').get_attribute('aria-pressed') == 'true')
        check('오늘 체크 저장 kar.lab.check.v1', pg.evaluate("JSON.parse(localStorage.getItem('kar.lab.check.v1')).items.larynx === true"))

        # 타이머
        check('타이머 초기 01:00', pg.locator('#tTime').inner_text() == '01:00', pg.locator('#tTime').inner_text())
        pg.locator('#tStart').click()
        pg.wait_for_timeout(1500)
        t1 = pg.locator('#tTime').inner_text()
        st = pg.evaluate("window.KarAtelier.timer()")
        check('타이머 시작 → 감소', t1 in ('00:59', '00:58') and st['running'] and st['idx'] == 0, t1 + ' ' + str(st))
        pg.locator('#tStart').click()
        pg.wait_for_timeout(150)
        check('일시정지 라벨 복귀', '시작' in pg.locator('#tStart').inner_text(), pg.locator('#tStart').inner_text())
        t_pause = pg.locator('#tTime').inner_text()
        pg.wait_for_timeout(900)
        check('일시정지 중 시간 고정', pg.locator('#tTime').inner_text() == t_pause, t_pause)
        pg.locator('#tNext').click()
        pg.wait_for_timeout(150)
        check('다음 단계 → 2/5 비강 공명', pg.locator('#tStepNo').inner_text().startswith('2 / 5') and '비강 공명' in pg.locator('#tCurName').inner_text() and pg.locator('#tTime').inner_text() == '01:00', pg.locator('#tCurName').inner_text())
        check('단계 하이라이트', pg.locator('#tSteps .step.on').get_attribute('data-step') == '1')
        pg.locator('#tStart').click()
        pg.wait_for_timeout(700)
        pg.locator('#tReset').click()
        pg.wait_for_timeout(150)
        st2 = pg.evaluate("window.KarAtelier.timer()")
        check('리셋 → 1단계 01:00 정지', pg.locator('#tTime').inner_text() == '01:00' and st2['idx'] == 0 and not st2['running'], str(st2))
        pg.locator('#tSteps .step[data-step="4"]').click()
        pg.wait_for_timeout(120)
        check('단계 클릭 점프 5/5 쿨다운', '쿨다운' in pg.locator('#tCurName').inner_text())
        pg.evaluate("window.KarAtelier._fastFinish()")
        pg.wait_for_timeout(500)
        st3 = pg.evaluate("window.KarAtelier.timer()")
        rinfo = pg.evaluate("JSON.parse(localStorage.getItem('kar.routine.v1')||'null')")
        check('타이머 완료 → 기록 저장', st3['finished'] and rinfo and rinfo['streak'] == 1 and rinfo['total'] == 1, str(rinfo))
        check('완료 문구', '연속 1일' in pg.locator('#tNote').inner_text(), pg.locator('#tNote').inner_text())
        pg.locator('#tReset').click()
        pg.wait_for_timeout(120)
        pg.locator('.timer-card').scroll_into_view_if_needed()
        pg.wait_for_timeout(200)
        pg.screenshot(path=os.path.join(SHOTS, '02_lab_timer.png'))

        # ── 2) 02 톤별 기술 도감 ──
        pg.locator('#tab-dex').click()
        pg.wait_for_timeout(300)
        check('탭 전환: dex', pg.locator('#panel-dex').is_visible() and pg.locator('#panel-lab').is_hidden())
        check('도감 카드 15개', pg.locator('.dex-card').count() == 15, pg.locator('.dex-card').count())
        check('카테고리 칩 6개(북마크만 포함)', pg.locator('#dexCats .chip').count() == 6, pg.locator('#dexCats .chip').count())
        pg.locator('#dexCats .chip[data-cat="공명"]').click()
        pg.wait_for_timeout(150)
        check('공명 필터 4개', pg.locator('.dex-card').count() == 4, pg.locator('.dex-card').count())
        pg.locator('#dexCats .chip[data-cat="전체"]').click()
        pg.fill('#dexSearch', '스타카토')
        pg.wait_for_timeout(200)
        check('검색 스타카토', pg.locator('.dex-card').count() == 1 and '스타카토' in pg.locator('.dex-card .dex-title').inner_text(), pg.locator('.dex-card').count())
        pg.locator('#dexSearchClear').click()
        pg.wait_for_timeout(150)
        check('검색 지우면 15개 복귀', pg.locator('.dex-card').count() == 15 and pg.locator('#dexSearch').input_value() == '')
        pg.screenshot(path=os.path.join(SHOTS, '03_dex.png'))

        first_card = pg.locator('.dex-card').first
        first_id = first_card.get_attribute('data-id')
        first_card.locator('.star').click()
        pg.wait_for_timeout(150)
        check('북마크 저장', pg.locator('.dex-card[data-id="%s"] .star.on' % first_id).count() == 1 and pg.evaluate("JSON.parse(localStorage.getItem('kar.dex.bm.v1'))['%s'] === true" % first_id))
        pg.locator('#dexCats .chip[data-bmonly]').click()
        pg.wait_for_timeout(150)
        check('북마크만 필터 1개', pg.locator('.dex-card').count() == 1, pg.locator('.dex-card').count())
        pg.locator('#dexCats .chip[data-bmonly]').click()
        pg.wait_for_timeout(150)

        first_card = pg.locator('.dex-card').first
        first_card.locator('.dex-title').click()
        pg.wait_for_timeout(250)
        check('도감 상세 모달 열림', pg.locator('#dexModal').is_visible())
        body_txt = pg.locator('#dexMBody').inner_text()
        check('상세 5섹션', all(k in body_txt for k in ['원리', '따라 하는 단계', '잘 될 때 느낌', '주의 신호', '어울리는 곡']))
        check('단계 리스트 존재', pg.locator('#dexMBody ol li').count() >= 3, pg.locator('#dexMBody ol li').count())
        pg.screenshot(path=os.path.join(SHOTS, '04_dex_modal.png'))
        pg.locator('#dexMDone').click()
        pg.wait_for_timeout(150)
        check('모달에서 연습 체크', pg.evaluate("JSON.parse(localStorage.getItem('kar.dex.check.v1'))['%s'] === true" % first_id))
        pg.locator('#dexMClose').click()
        pg.wait_for_timeout(150)
        check('도감 모달 닫힘', not pg.locator('#dexModal').is_visible())
        check('카드에 연습 완료 표시', pg.locator('.dex-card[data-id="%s"]' % first_id).evaluate("el => el.classList.contains('checked')"))

        # ── 3) 03 레퍼런스 곡 ──
        pg.locator('#tab-refs').click()
        pg.wait_for_timeout(300)
        check('레퍼런스 시드 3곡', pg.locator('.ref-card').count() == 3, pg.locator('.ref-card').count())
        titles = pg.locator('.ref-card .ref-title').all_inner_texts()
        check('시드 곡 제목', titles == ['Candy', "I'm Your Girl", '노래팀 러브송 (#간지크루연말행사)'], titles)
        hrefs = pg.evaluate("Array.from(document.querySelectorAll('.ref-card a.btn')).map(a => a.getAttribute('href'))")
        check('제페토 링크 3개', hrefs == ['https://z3p.me/eo7hjS2', 'https://z3p.me/HSv1eA2', 'https://z3p.me/AYtjw53'], hrefs)
        check('Candy 분석에 상큼·청량·살랑살랑', '상큼·청량·살랑살랑' in pg.locator('.ref-card').nth(0).inner_text())
        check("I'm Your Girl 분석에 상큼·청량·살랑살랑", '상큼·청량·살랑살랑' in pg.locator('.ref-card').nth(1).inner_text())
        check('전환 포인트 필드 표시', pg.locator('.ref-box.switch').count() == 3)
        pg.screenshot(path=os.path.join(SHOTS, '05_refs.png'))

        chip_tags = pg.locator('#refTags .chip').all_inner_texts()
        check('태그 칩에 #러브송·#청량·#중저음반전', all(t in chip_tags for t in ['#러브송', '#청량', '#중저음반전']), chip_tags)
        pg.locator('#refTags .chip[data-tag="러브송"]').click()
        pg.wait_for_timeout(150)
        check('러브송 태그 필터 2곡', pg.locator('.ref-card').count() == 2, pg.locator('.ref-card').count())
        pg.locator('#refTags .chip[data-tag="전체"]').click()
        pg.wait_for_timeout(150)

        # 추가
        pg.locator('#refAddBtn').click()
        pg.wait_for_timeout(200)
        check('레퍼런스 추가 모달', pg.locator('#refModal').is_visible())
        pg.fill('#rfTitle', '테스트 러브송')
        pg.fill('#rfArtist', '테스터')
        pg.fill('#rfSrc', '테스트 아바타')
        pg.fill('#rfUrl', 'https://z3p.me/test123')
        pg.fill('#rfTags', '#테스트 #청량 #상큼살랑')
        pg.fill('#rfPoint', '비강 공명으로 살랑살랑')
        pg.fill('#rfSwitch', '벌스에서 입꼬리를 올리고 톤 전환')
        pg.locator('#rfSecs .sec-memo').nth(0).fill('가볍게 톡')
        pg.locator('#rfAddSec').click()
        rows = pg.locator('#rfSecs .sec-edit')
        rows.last.locator('.sec-name').fill('브릿지')
        rows.last.locator('.sec-memo').fill('끝음 띄우기')
        pg.locator('#refMSave').click()
        pg.wait_for_timeout(250)
        check('레퍼런스 추가 → 4곡', pg.locator('.ref-card').count() == 4 and pg.evaluate("JSON.parse(localStorage.getItem('kar.refs.v1')).length") == 4, pg.locator('.ref-card').count())
        new_card = pg.locator('.ref-card').nth(3)
        check('추가한 곡 내용 반영', '테스트 러브송' in new_card.inner_text() and '브릿지' in new_card.inner_text() and 'z3p.me/test123' in new_card.inner_text())

        # 수정
        new_card.locator('button[data-edit]').click()
        pg.wait_for_timeout(200)
        pg.fill('#rfPoint', '비강 공명 + 입꼬리 미소 (수정됨)')
        pg.locator('#refMSave').click()
        pg.wait_for_timeout(200)
        check('레퍼런스 수정 반영', '수정됨' in pg.locator('.ref-card').nth(3).inner_text() and pg.locator('.ref-card').count() == 4)

        # 삭제
        pg.locator('.ref-card').nth(3).locator('button[data-del]').click()
        pg.wait_for_timeout(250)
        check('레퍼런스 삭제 → 3곡', pg.locator('.ref-card').count() == 3 and pg.evaluate("JSON.parse(localStorage.getItem('kar.refs.v1')).length") == 3, pg.locator('.ref-card').count())

        # ── 4) 04 내 노래방 노트 ──
        pg.locator('#tab-notes').click()
        pg.wait_for_timeout(300)
        check('노트 샘플 2개', pg.locator('.note-card').count() == 2, pg.locator('.note-card').count())
        check('요약 카운터 초기', [pg.locator('#stAll').inner_text(), pg.locator('#stPrac').inner_text(), pg.locator('#stPos').inner_text(), pg.locator('#stFav').inner_text()] == ['2', '1', '1', '0'])
        pg.screenshot(path=os.path.join(SHOTS, '06_notes.png'))

        pg.locator('#noteAddBtn').click()
        pg.wait_for_timeout(200)
        check('노트 추가 모달', pg.locator('#noteModal').is_visible())
        pg.fill('#ntTitle', '테스트 노래')
        pg.fill('#ntArtist', '테스터')
        pg.fill('#ntOrig', 'D')
        pg.locator('#ntKeyPlus').click()
        pg.locator('#ntKeyPlus').click()
        pg.wait_for_timeout(120)
        check('키 +2 → 반키 +2 ↑ · 원키 D → 내 키 E', pg.locator('#ntKeyVal').inner_text() == '반키 +2 ↑' and '내 키 E' in pg.locator('#ntKeyHint').inner_text(), pg.locator('#ntKeyHint').inner_text())
        pg.select_option('#ntStatus', '애창곡')
        pg.fill('#ntHigh', '후렴 최고음 — 가성 섞기')
        pg.fill('#ntGood', '후렴 첫 줄')
        pg.fill('#ntWeak', '브릿지 고음')
        pg.fill('#ntRec', '입꼬리 미소 유지')
        pg.fill('#ntCond', '좋음')
        pg.screenshot(path=os.path.join(SHOTS, '07_note_modal.png'))
        pg.locator('#noteMSave').click()
        pg.wait_for_timeout(250)
        check('노트 추가 → 3곡 · 애창곡 1', pg.locator('.note-card').count() == 3 and pg.locator('#stFav').inner_text() == '1' and pg.evaluate("JSON.parse(localStorage.getItem('kar.notes.v1')).length") == 3, pg.locator('.note-card').count())
        new_note = pg.locator('.note-card').first
        check('추가한 노트 카드', '테스트 노래' in new_note.inner_text() and '원키 D → 내 키 E' in new_note.inner_text(), new_note.inner_text()[:120].replace('\n', ' | '))

        # 카드에서 바로 키 조절 · 상태 변경
        new_note.locator('button[data-kd]').click()
        pg.wait_for_timeout(200)
        new_note = pg.locator('.note-card').first
        check('카드 키 -1 → 반키 +1 ↑ · D#', '반키 +1 ↑' in new_note.inner_text() and '내 키 D#' in new_note.inner_text(), new_note.locator('.key-row').inner_text().replace('\n', ' '))
        new_note.locator('select[data-st]').select_option('가능')
        pg.wait_for_timeout(200)
        check('카드 상태 변경 → 가능 (가능 2)', pg.locator('#stPos').inner_text() == '2' and pg.locator('#stFav').inner_text() == '0' and pg.locator('#topFav').inner_text() == '0', [pg.locator('#stPrac').inner_text(), pg.locator('#stPos').inner_text(), pg.locator('#stFav').inner_text()])

        # 검색 · 필터 · 정렬
        pg.fill('#noteSearch', 'Candy')
        pg.wait_for_timeout(200)
        check('노트 검색 Candy → 1개', pg.locator('.note-card').count() == 1 and 'Candy' in pg.locator('.note-card .note-title').inner_text(), pg.locator('.note-card').count())
        pg.locator('#noteSearchClear').click()
        pg.wait_for_timeout(150)
        pg.select_option('#noteStatusFilter', '가능')
        pg.wait_for_timeout(200)
        check('상태 필터 가능 → 2개', pg.locator('.note-card').count() == 2, pg.locator('.note-card').count())
        pg.select_option('#noteStatusFilter', '전체')
        pg.wait_for_timeout(150)
        pg.select_option('#noteSort', 'key')
        pg.wait_for_timeout(200)
        check('정렬: 내 키 높은순 첫 카드 = +1', '반키 +1' in pg.locator('.note-card').first.inner_text(), pg.locator('.note-card').first.locator('.key-row').inner_text().replace('\n', ' '))
        pg.select_option('#noteSort', 'recent')
        pg.wait_for_timeout(150)

        # 새로고침 유지 (localStorage)
        pg.reload()
        pg.wait_for_timeout(600)
        check('새로고침 후 탭 유지(notes)', pg.locator('#panel-notes').is_visible())
        check('새로고침 후 노트 3곡 유지', pg.locator('.note-card').count() == 3 and pg.locator('#stPos').inner_text() == '2', pg.locator('.note-card').count())
        check('새로고침 후 추가 노트 키·상태 유지', '테스트 노래' in pg.locator('.note-card').first.inner_text() and '반키 +1 ↑' in pg.locator('.note-card').first.inner_text())
        pg.locator('#tab-dex').click()
        pg.wait_for_timeout(250)
        check('새로고침 후 북마크·연습 체크 유지', pg.locator('.dex-card[data-id="%s"]' % first_id).evaluate("el => el.classList.contains('checked')") and pg.locator('.dex-card[data-id="%s"] .star.on' % first_id).count() == 1)
        pg.locator('#tab-lab').click()
        pg.wait_for_timeout(250)
        check('새로고침 후 오늘 체크·프리셋 유지', pg.locator('#topCheck').inner_text() == '1' and '상큼·청량·살랑살랑' in pg.locator('#presetName').inner_text() and pg.locator('#tNote').inner_text().find('연속 1일') >= 0)

        # 정리: 테스트 노트 삭제
        pg.locator('#tab-notes').click()
        pg.wait_for_timeout(200)
        pg.locator('.note-card').first.locator('button[data-del]').click()
        pg.wait_for_timeout(250)
        check('노트 삭제 → 2곡', pg.locator('.note-card').count() == 2 and pg.locator('#stAll').inner_text() == '2', pg.locator('.note-card').count())

        # ── 5) 동기화 모달 (게스트) · JSON 백업 ──
        pg.locator('#atelierSyncBtn').click()
        pg.wait_for_timeout(250)
        check('동기화 모달 열림', pg.locator('#atelierSyncModal').is_visible())
        check('게스트: 클라우드 동기화 섹션 보임', pg.locator('#asGuestCode').is_visible() and pg.locator('#asGuestSave').is_visible())
        check('게스트: 운영자 동기화 숨김', pg.locator('#asUpload').is_hidden() and pg.locator('#asPin').is_hidden())
        check('게스트: 마스터 동기화 숨김', pg.locator('#asMasterUp').is_hidden() and pg.locator('#asMasterDown').is_hidden())
        check('게스트: JSON 백업 보임', pg.locator('#asJsonExport').is_visible() and pg.locator('#asJsonImport').is_visible())
        pg.screenshot(path=os.path.join(SHOTS, '08_sync_modal_guest.png'))
        with pg.expect_download() as dl:
            pg.locator('#asJsonExport').click()
        d = dl.value
        fname = d.suggested_filename
        dpath = os.path.join(SHOTS, '_backup_test.json')
        d.save_as(dpath)
        data = json.load(open(dpath, encoding='utf-8'))
        check('JSON 내보내기 파일명', fname.startswith('karaoke-atelier-backup-') and fname.endswith('.json'), fname)
        check('JSON 백업 내용(kar.* 키)', data.get('app') == 'karaoke-atelier' and 'kar.notes.v1' in data.get('keys', {}) and 'kar.lab.preset.v1' in data.get('keys', {}) and all(k.startswith('kar.') for k in data.get('keys', {})), list(data.get('keys', {}).keys())[:6])
        os.remove(dpath)
        pg.wait_for_timeout(200)

        # ── 6) 테마 토글 ──
        check('기본 다크', pg.evaluate("document.documentElement.getAttribute('data-theme')") == 'dark')
        pg.locator('#themeBtn').click()
        pg.wait_for_timeout(200)
        check('라이트 모드 전환', pg.evaluate("document.documentElement.getAttribute('data-theme')") == 'light' and pg.evaluate("localStorage.getItem('kar.theme.v1')") == 'light')
        pg.locator('#tab-lab').click()
        pg.wait_for_timeout(250)
        pg.screenshot(path=os.path.join(SHOTS, '09_light_lab.png'))
        pg.locator('#tab-dex').click()
        pg.wait_for_timeout(200)
        pg.screenshot(path=os.path.join(SHOTS, '10_light_dex.png'))
        pg.locator('#themeBtn').click()
        pg.wait_for_timeout(150)
        check('다크 모드 복귀', pg.evaluate("document.documentElement.getAttribute('data-theme')") == 'dark')

        # 데스크톱 가로 넘침
        check('데스크톱 가로 넘침 없음', pg.evaluate("document.documentElement.scrollWidth <= window.innerWidth + 1"), pg.evaluate("document.documentElement.scrollWidth"))

        errs_desktop = list(errs)
        ctx.close()

        # ── 7) 모바일 390×844 ──
        mctx = b.new_context(viewport={'width': 390, 'height': 844}, device_scale_factor=2, is_mobile=True, has_touch=True)
        mp = mctx.new_page()
        merrs = []
        mp.on('console', lambda m: merrs.append('console:' + m.type + ':' + m.text) if m.type == 'error' else None)
        mp.on('pageerror', lambda e: merrs.append('pageerror:' + str(e)))
        mp.on('dialog', lambda d: d.accept())
        mp.goto(URL)
        mp.wait_for_timeout(500)
        check('모바일 Lab 가로 넘침 없음', mp.evaluate("document.documentElement.scrollWidth <= window.innerWidth + 1"), mp.evaluate("document.documentElement.scrollWidth"))
        mp.screenshot(path=os.path.join(SHOTS, '11_mobile_lab.png'))
        mp.locator('#elGrid').scroll_into_view_if_needed()
        mp.wait_for_timeout(200)
        mp.screenshot(path=os.path.join(SHOTS, '12_mobile_lab_elements.png'))
        mp.locator('#tSteps').scroll_into_view_if_needed()
        mp.wait_for_timeout(200)
        mp.screenshot(path=os.path.join(SHOTS, '13_mobile_lab_timer.png'))
        mp.locator('#tab-dex').click()
        mp.wait_for_timeout(300)
        check('모바일 dex 가로 넘침 없음', mp.evaluate("document.documentElement.scrollWidth <= window.innerWidth + 1"), mp.evaluate("document.documentElement.scrollWidth"))
        mp.screenshot(path=os.path.join(SHOTS, '14_mobile_dex.png'))
        mp.locator('.dex-card').first.locator('.dex-title').click()
        mp.wait_for_timeout(250)
        check('모바일 도감 모달 가로 넘침 없음', mp.evaluate("document.documentElement.scrollWidth <= window.innerWidth + 1"))
        mp.screenshot(path=os.path.join(SHOTS, '15_mobile_dex_modal.png'))
        mp.locator('#dexMClose').click()
        mp.wait_for_timeout(150)
        mp.locator('#tab-refs').click()
        mp.wait_for_timeout(300)
        check('모바일 refs 가로 넘침 없음', mp.evaluate("document.documentElement.scrollWidth <= window.innerWidth + 1"), mp.evaluate("document.documentElement.scrollWidth"))
        mp.screenshot(path=os.path.join(SHOTS, '16_mobile_refs.png'))
        mp.locator('#refAddBtn').click()
        mp.wait_for_timeout(250)
        check('모바일 refs 모달 가로 넘침 없음', mp.evaluate("document.documentElement.scrollWidth <= window.innerWidth + 1"))
        mp.screenshot(path=os.path.join(SHOTS, '17_mobile_ref_modal.png'))
        mp.locator('#refMClose').click()
        mp.wait_for_timeout(150)
        mp.locator('#tab-notes').click()
        mp.wait_for_timeout(300)
        check('모바일 notes 가로 넘침 없음', mp.evaluate("document.documentElement.scrollWidth <= window.innerWidth + 1"), mp.evaluate("document.documentElement.scrollWidth"))
        mp.screenshot(path=os.path.join(SHOTS, '18_mobile_notes.png'))
        mp.locator('#noteAddBtn').click()
        mp.wait_for_timeout(250)
        check('모바일 note 모달 가로 넘침 없음', mp.evaluate("document.documentElement.scrollWidth <= window.innerWidth + 1"))
        mp.screenshot(path=os.path.join(SHOTS, '19_mobile_note_modal.png'))

        # 콘솔 에러 집계
        check('데스크톱 콘솔·페이지 에러 0', len(errs_desktop) == 0, errs_desktop[:5])
        check('모바일 콘솔·페이지 에러 0', len(merrs) == 0, merrs[:5])
        mctx.close()
        b.close()
    httpd.shutdown()

    fails = [r for r in results if not r[1]]
    print('\n==== SUMMARY: %d checks · %d PASS · %d FAIL ====' % (len(results), len(results) - len(fails), len(fails)))
    for n, ok, d in fails:
        print('FAIL:', n, '·', d)


if __name__ == '__main__':
    main()
