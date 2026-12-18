# AGENTS.md

이 저장소에서 일하는 AI 코딩 에이전트(Claude Code, Codex 등)용 지침.
진행 상황은 여기가 아니라 `IMPLEMENTATION_PLAN.md`에 적는다.

## Project
맥과 윈도우에서 같은 구글 계정으로 로그인한 PC끼리, 최근 복사한 텍스트·이미지 몇 개를 공유하는 백그라운드 클립보드 앱. GUI는 심플하게.
Users: 주인 본인 (맥 + 윈도우).
Specs: `specs/` (무엇을 만들지의 기준). 묻지 않고 바꾸지 말 것.

## Commands
- Install: `npm install`
- Run: `npm start` (Electron. 처음엔 `config.local.json`에 구글 OAuth 클라이언트가 있어야 로그인 가능)
- Verify (작업 완료 전 반드시 통과): `./loop/verify.sh`

## How to work here
1. `IMPLEMENTATION_PLAN.md`에서 맨 위의 체크 안 된 항목 하나만 잡는다.
2. 코드 바꾸기 전에 관련 `specs/` 파일을 읽는다.
3. 바꾸고 `./loop/verify.sh` 실행. 통과 전엔 끝난 게 아니다.
4. 계획 항목에 체크하고 바뀐 점 한 줄. 새로 알게 된 건 새 항목으로.

## Working with this user
- (공개 사본에서 뺌: 주인의 이전 대화에서 가져온 작업 방식. 원본은 주인 클라우드 폴더에 있음.)
- 실행해 보지 않은 건 "동작한다"고 말하지 않는다. 안 돌린 부분은 안 돌렸다고 쓴다.
Taste: 사용자에게 보이는 걸 바꾸기 전에 `context/taste.md`를 본다.

## Known limits (from the reality check)
- 에이전트가 도는 곳(리눅스 클라우드)은 대상 기기(맥·윈도우)가 아니다. 실제 클립보드·트레이·창은 주인의 기기에서만 확인된다.
- 구글 OAuth 클라이언트(데스크톱 유형)는 주인 계정에서 만들어야 한다. 테스트 상태에선 리프레시 토큰이 7일 뒤 만료된다.
- macOS는 앱이 클립보드를 읽을 때 허용을 물을 수 있다 (NSPasteboard 접근 동작). 시스템 설정에서 "항상 허용".
- 서명 안 된 빌드는 Gatekeeper·SmartScreen 경고가 뜬다.
- Do not start parallel agents or heavy jobs side by side unless this section allows it.

## Rules
- 클립 내용(텍스트·이미지)과 토큰을 로그에 남기지 않는다. (제안, TODO(ask): 주인 확인)
- 비밀번호 관리자가 숨김 표시한 복사 내용은 동기화하지 않는다. (제안, TODO(ask): 주인 확인)
- Never commit secrets (`config.local.json`, 토큰). Never push to the default branch directly.
- Ask before adding a dependency, deleting files, or touching: `.jansori/`
- Before installing a skill, plugin or MCP server, check the "Skills and plugins" table in `context/toolchain.md`. If one already does the job, use it; ask before adding another.

## Project map
- `src/core/` 플랫폼 무관 로직 (OAuth, 드라이브 저장소, 동기화). Node만으로 테스트.
- `src/main.js` Electron 메인 프로세스 (트레이, 클립보드, 창).
- `src/ui/` 창 HTML/JS.
- `test/` `node --test` 테스트.
