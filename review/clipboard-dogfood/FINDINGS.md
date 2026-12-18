# 잔소리 발견 사항 (제안만, 이 브랜치에서 고치지 않음)

## F1. check_skeleton이 실행 권한 없는 verify.sh를 통과시킴 (중요)
- 무슨 일: 공유 폴더(rclone FUSE)에서 `chmod +x`가 무시돼 `./loop/verify.sh`가 Permission denied. 그런데 check_skeleton은 0 errors.
- 왜: `os.access(path, os.X_OK)`는 root에게 실행 비트와 상관없이 True를 줄 수 있다. 클라우드 에이전트는 대개 root다.
- 같은 문제의 다른 얼굴: 윈도우에서 만든 repo는 git에 실행 비트가 안 실려 맥·리눅스에서 똑같이 깨진다.
- 제안 (기능 그대로):
  1. 검사를 `os.stat(...).st_mode & 0o111`로 바꾼다 (root여도 정확).
  2. AGENTS.md와 verify 스킬의 명령을 `bash loop/verify.sh`로 쓴다. 실행 비트가 없어도 돈다.
  3. git repo면 `git update-index --chmod=+x loop/verify.sh`도 scaffold가 해 둔다.

## F2. 현실 점검이 "지금 기기 = 대상 기기"를 전제함
- 무슨 일: 인터뷰는 에이전트가 도는 기기를 읽는다. 이번엔 리눅스 클라우드였고 대상은 맥·윈도우다. 스킬에 이 경우 안내가 없다.
- 제안: reality-check.md에 한 줄. "Detected 기기가 대상 기기가 아니면(클라우드·원격) 그렇게 적고, 대상 기기 사양은 주인에게 묻거나 TODO(ask)로 남긴다. 실기에서만 확인되는 것(GUI, 권한 알림, 서명)은 plan에 주인 몫으로 넣는다."

## F3. MCP 목록 필터가 "서버 없음"일 때 아무것도 안 찍음
- 무슨 일: `claude mcp list`가 "No MCP servers configured"를 내면 awk 필터 출력은 빈칸. "서버 없음"인지 "형식이 바뀌어 못 읽음"인지 구분이 안 된다.
- 제안: awk에 `END{ if(!c) print "(none)" }`와 매칭 시 `c++`를 넣는다. 비밀값 숨기는 동작은 그대로.

## F4. 실제 트리거는 시험 못 함 (검수 방법 문제)
- 무슨 일: 이 클라우드에서는 중첩 Claude Code가 로그인이 안 돼 플러그인을 실제로 불러 보지 못했다. 스킬 파일을 손으로 따랐다.
- 제안: 다음 검수는 주인 맥에서 `claude --plugin-dir`(또는 마켓플레이스 설치)로 빈 폴더에서 `/jansori:interview`를 실제로 부르고, 질문 수(B7)와 한 번에 질문 하나(B2)를 본다.

## F5. 기본 Node 테스트 명령 (잔소리 문제 아님, 기록용)
- `node --test test/`는 Node 22에서 폴더를 모듈로 읽어 실패. 내가 쓴 명령이었다. 잔소리 템플릿에 JS 예시를 넣게 되면 `node --test`를 쓰는 게 안전하다.
