# wishnote-web

선물 받고 싶은 물건을 친구에게 공유하는 위시리스트 앱 모른척의 웹 페이지입니다. `hint.dotzip.app`에서 열립니다.

친구가 공유 링크를 열면 앱을 설치하지 않아도 위시리스트를 보고 선물을 찜할 수 있고, 앱이 설치된 iPhone에서는 같은 링크가 앱으로 열립니다.

## 파일 구성

| 경로 | 내용 |
| --- | --- |
| `index.html` | 공유받은 위시리스트를 보는 페이지. 찜하기와 익명 질문을 여기서 보냅니다 |
| `functions/index.js` | Cloudflare Pages Functions. 공유 링크로 들어오면 카카오톡 등에 뜨는 미리보기(`og:` 태그)를 그 위시리스트 내용으로 바꿉니다. 지금처럼 GitHub Pages로 올리면 실행되지 않고 `index.html`의 기본 미리보기가 나갑니다 |
| `.well-known/apple-app-site-association` | 공유 링크를 앱에서 바로 열기 위한 유니버설 링크 설정 |
| `support.html`, `privacy.html`, `terms.html` | 고객 지원, 개인정보 처리방침, 이용약관 |
| `admin.html` | 운영자용 신고·문의 관리 화면 (관리자 계정 전용) |
| `.github/workflows/server-check.yml` | 서버와 웹 페이지가 살아 있는지 하루 여섯 번 확인. 실패하면 GitHub가 메일을 보냄 |
| `assets/` | 예시 목록 이미지와 링크 미리보기 기본 이미지(`moreuncheok-og.png`, 이전 링크용 `hint-og.jpg`) |

데이터는 Supabase에서 읽어 옵니다. 코드에 있는 Supabase 키는 브라우저에서 쓰는 publishable 키입니다.

빌드 과정은 없고 HTML 파일을 그대로 올립니다.
