# Implementation plan

Ordered. Agents take the top unchecked item, finish it with `./loop/verify.sh` passing, tick it, add a one-line note.
This file may be regenerated from `specs/` when it drifts.

## Risks to handle first
- 블로커: 구글 OAuth 클라이언트(데스크톱)가 없으면 로그인 불가. 주인이 만든다 (`docs/google-setup.md`).
- 테스트 상태 7일 토큰 만료: 주인에게 알리고, 재로그인이 쉬워야 한다.
- macOS 클립보드 접근 허용 알림: 처음 한 번 허용.

## Plan
- [x] 구글 설정 안내 문서 쓰기 (`docs/google-setup.md`). 주인이 OAuth 클라이언트 만들기.
  - 문서는 씀. OAuth 클라이언트 만들기는 주인 몫으로 남음.
- [x] 핵심 로직: OAuth(루프백+PKCE), 드라이브 앱 전용 폴더 저장소, 최근 N개 유지, 무한 루프 방지. 테스트 포함.
  - 테스트 20개 통과. 실제 구글 API는 안 불러 봄(가짜 저장소).
- [x] Electron 셸: 트레이 아이콘, 클립보드 감시, 원격 클립 적용, 최근 클립 창.
  - Electron 45는 클립보드가 비동기(ClipboardItem)라 그에 맞춤. 리눅스 가상 화면에서 트레이·텍스트·이미지 왕복·창 확인. 맥·윈도우 실기 미확인.
- [ ] 맥·윈도우에서 직접 실행해 텍스트·이미지 왕복 확인 (주인).
- [ ] 배포 파일(dmg, exe) 만들기.
