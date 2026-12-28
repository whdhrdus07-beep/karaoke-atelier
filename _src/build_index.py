#!/usr/bin/env python3
"""_src/{head.html, body.html, app.js} + _src/blocks/{owner_css.html, footer_widgets.html}
→ work/karaoke-atelier/index.html 를 조립한다.
footer_widgets 는 기프티콘 아틀리에의 공용 아틀리에 위젯(동기화 모달·운영자 모드·피드백)을
노래방 아틀리에용으로 치환한 것.
"""
import os

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SRC = os.path.join(ROOT, '_src')
BLK = os.path.join(SRC, 'blocks')
OUT = os.path.join(ROOT, 'index.html')


def read(p):
    return open(p, encoding='utf-8').read()


def adapt_footer(s):
    reps = [
        ('<b>☁️ 내 기프티콘 아틀리에 가짜 기프티콘·설정 클라우드 동기화</b>',
         '<b>☁️ 내 노래방 아틀리에 연습 기록 클라우드 동기화</b>'),
        ('PC·모바일 어디서든 내 기프티콘 아틀리에 가짜 기프티콘·만들기 설정을 이어 쓸 수 있어요. 진짜 보관함과 알림 설정은 🔐 운영자 동기화로 옮겨요. ',
         'PC·모바일 어디서든 내 노래방 아틀리에 발성 설정·연습 체크·기술 북마크·레퍼런스 곡 메모·내 노래방 노트를 이어 쓸 수 있어요. '),
        ('비밀번호 없이 랜덤 코드로 기프티콘 아틀리에의 가짜 기프티콘·만들기 설정만 구글 클라우드에 저장하고, 다른 기기에서 그대로 불러와요.',
         '비밀번호 없이 랜덤 코드로 노래방 아틀리에의 발성 설정·연습 체크·기술 북마크·레퍼런스 곡 메모·노래방 노트를 구글 클라우드에 저장하고, 다른 기기에서 그대로 불러와요.'),
        ('※ 이름·이메일 등 개인정보는 수집하지 않으며, 랜덤 코드로는 가짜 기프티콘 등 공개 설정만 저장됩니다. 진짜 보관함·알림 설정은 🔐 운영자 동기화에만 포함돼요.',
         '※ 이름·이메일 등 개인정보는 수집하지 않으며, 랜덤 코드로는 노래방 아틀리에의 연습 기록(발성 설정·북마크·노래방 노트)만 저장됩니다.'),
        ('현재 사이트(<b>gifticon-atelier</b>)의 기프티콘 아틀리에 설정·진짜 보관함·알림 규칙을 구글 시트에 저장하거나, 다른 기기에서 저장한 내용을 불러옵니다.',
         '현재 사이트(<b>karaoke-atelier</b>)의 노래방 아틀리에 발성 설정·기술 북마크·레퍼런스 곡·노래방 노트를 구글 시트에 저장하거나, 다른 기기에서 저장한 내용을 불러옵니다.'),
        ('🔐 운영자 시트 동기화 시 진짜 기프티콘·알림 설정까지 함께 저장되어 매일 오전 10시 알림 루틴과 연동됩니다.',
         '🔐 운영자 시트 동기화 시 이 브라우저의 노래방 아틀리에 기록(kar.*)을 그대로 저장합니다.'),
        ('free-hub·빌드잇·컷·AI·뷰티·폰트·일러스트·후기·카페·유튜브·아카이브·기프티콘 아틀리에의 기록과 설정을 <b>한 번에</b> 저장하거나 불러와요.',
         'free-hub·빌드잇·컷·AI·뷰티·폰트·일러스트·후기·카페·유튜브·아카이브·기프티콘·시네마·노래방 아틀리에의 기록과 설정을 <b>한 번에</b> 저장하거나 불러와요.'),
        ('var SITE_KEY = "gifticon-atelier";', 'var SITE_KEY = "karaoke-atelier";'),
        ('var PREFIXES = ["ga."];', 'var PREFIXES = ["kar."];'),
        ('var G_PREFIXES = ["fih.", "builditHub.", "cutatelier.", "cutAtelier.", "aiAtelier.", "ba.", "fa.", "ia.", "ra.", "ca.", "yt.", "aa.", "ga."];',
         'var G_PREFIXES = ["fih.", "builditHub.", "cutatelier.", "cutAtelier.", "aiAtelier.", "ba.", "fa.", "ia.", "ra.", "ca.", "yt.", "aa.", "ga.", "cin.", "kar."];'),
        ('["aa.", "archive-atelier"], ["ga.", "gifticon-atelier"]];',
         '["aa.", "archive-atelier"], ["ga.", "gifticon-atelier"], ["cin.", "cinema-atelier"], ["kar.", "karaoke-atelier"]];'),
        ('var MASTER_PREFIXES = ["fih.", "builditHub.", "cutatelier.", "cutAtelier.", "aiAtelier.", "ba.", "fa.", "ia.", "ra.", "ca.", "yt.", "aa.", "ga."];',
         'var MASTER_PREFIXES = ["fih.", "builditHub.", "cutatelier.", "cutAtelier.", "aiAtelier.", "ba.", "fa.", "ia.", "ra.", "ca.", "yt.", "aa.", "ga.", "cin.", "kar."];'),
        ('/* ── 📄 JSON 파일 백업·불러오기 (기프티콘 아틀리에 데이터) ── */',
         '/* ── 📄 JSON 파일 백업·불러오기 (노래방 아틀리에 데이터) ── */'),
        ('window.gaExportJson', 'window.karExportJson'),
        ('window.gaImportJson', 'window.karImportJson'),
    ]
    for a, b in reps:
        if a not in s:
            raise SystemExit('REPLACE MISS: ' + a[:80])
        s = s.replace(a, b)
    return s


def main():
    head = read(os.path.join(SRC, 'head.html'))
    body = read(os.path.join(SRC, 'body.html'))
    appjs = read(os.path.join(SRC, 'app.js'))
    owner_css = read(os.path.join(BLK, 'owner_css.html'))
    footer = adapt_footer(read(os.path.join(BLK, 'footer_widgets.html')))

    head = head.replace('<!--{{OWNER_CSS}}-->', owner_css)

    out = head + '\n' + body + '\n'
    out += '<script>\n' + appjs + '\n</script>\n'
    out += footer + '\n'
    out += '</body>\n</html>\n'
    with open(OUT, 'w', encoding='utf-8') as f:
        f.write(out)
    print('index.html written:', len(out.encode('utf-8')), 'bytes')


if __name__ == '__main__':
    main()
