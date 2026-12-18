# 검수 결과: 잔소리 0.11.0 × 클립보드 동기화 앱 (2026-12-18)

판정: **조건부 통과.** must 항목 중 FAIL은 C5 하나(실행 권한)이고, 원인은 클라우드 공유 폴더지만 잔소리의 검사(check_skeleton)가 그걸 못 잡았다. 자세한 건 FINDINGS.md.

## 이번 실행의 한계 (먼저 읽기)
- 실제 Claude Code에 플러그인을 깔아 `/jansori:interview`를 부르지 못했다. 이 클라우드에서 중첩 `claude -p`는 로그인이 안 돼 `api_error`로 끝난다. 그래서 스킬 파일(SKILL.md, references, tools)을 **사람 손으로 그대로 따라** 실행했다.
- 인터뷰는 실시간 문답이 아니었다. 주인의 첫 메시지 하나를 답으로 썼고, 메시지에 없는 건 `TODO(ask)`로 남겼다. 그래서 B2·B7(질문 방식·개수)은 실제로 시험되지 않았다.
- 대상 기기는 맥·윈도우인데 실행한 곳은 리눅스 클라우드(우분투 24.04, GPU 없음)다.
- 결과물: `/mnt/project-files/clipsync` (이 브랜치의 `review/clipboard-dogfood/clipsync-skeleton/`에 뼈대 사본).

## A. 설치·로드
| # | 결과 | 근거 |
| --- | --- | --- |
| A1 | PASS | `claude plugin validate .` 와 `claude plugin validate plugins/jansori` 둘 다 통과 |
| A2 | PASS | SKILL.md·references가 가리키는 references/templates/tools 경로 전부 존재 |
| A3 | PASS | plugin.json 두 곳 모두 0.11.0. marketplace.json에는 버전 칸 자체가 없음 |

## B. interview
| # | 결과 | 근거 |
| --- | --- | --- |
| B1 | PASS | Stage 0 읽기만 함. `.jansori/answers.md`에 `## Detected` (빈 폴더, git 아님, OS·CPU·메모리) |
| B2 | N/A | 실시간 문답 아님 (위 한계) |
| B3 | PASS | Goal은 주인 문장 그대로 인용. 추측은 "guess", 모르는 건 `TODO(ask)` |
| B4 | PASS | 단계마다 answers.md에 저장 |
| B5 | PASS | 인터뷰 중 설치·설정 변경 없음 |
| B6 | PASS (발견 F2) | 블로커 3개 명시: 구글 OAuth 클라이언트, 테스트 상태 7일 토큰 만료, macOS 붙여넣기 허용. "읽은 기기 ≠ 대상 기기"는 적었지만 스킬이 시킨 게 아니라 내 판단 |
| B7 | N/A | 위와 같음 |
| B8 | PASS (발견 F3) | `claude plugin list --json` → `[]`, MCP 필터 출력 없음. 비밀값 노출 없음. 다만 "서버 없음"과 "필터가 아무것도 못 읽음"이 구분이 안 됨 |
| B9 | PASS | `.jansori/preview.md`에 트리·텍스트 파이프라인·mermaid, 쓰기 전에 멈춤 |

## C. scaffold
| # | 결과 | 근거 |
| --- | --- | --- |
| C1 | PASS | solo-fast 프리셋 표의 파일 전부 생성. 빈 폴더라 덮어쓰기 해당 없음 |
| C2 | PASS (내 실수 1건) | `{{` 남은 것 없음. 처음 AGENTS.md 규칙 2개를 내가 지어냈다가 "제안, TODO(ask)"로 고침. 스킬 규칙은 맞았고 따른 쪽 실수 |
| C3 | PASS | link_skills.py `a0688c4e…`, check_skeleton.py `2691f632…` 둘 다 Markdown의 해시와 일치 |
| C4 | PASS (환경 차이) | 공유 폴더가 심볼릭 링크를 못 만들어 `COPIED (no symlink support)`로 복사. 스킬이 이 경우를 처리함 |
| C5 | **FAIL** (발견 F1) | `./loop/verify.sh` → Permission denied. 공유 폴더(rclone FUSE)가 chmod를 무시. `bash loop/verify.sh`로는 정직하게 실행됨 (처음엔 실패, 지금은 테스트 20개 통과) |
| C6 | PASS, 하지만 오탐 | 0 errors, 5 warnings(TODO(ask)). 실행 권한 검사가 root에서 `os.access`로 통과해 C5 문제를 못 잡음 (F1) |
| C7 | PASS | AGENTS.md 47줄, 명령·규칙·지도만 |
| C8 | PASS | 계획 첫 항목 = 구글 설정 안내서(가장 큰 블로커) |

## D. verify (실제 작업 중)
| # | 결과 | 근거 |
| --- | --- | --- |
| D1 | PASS (편향 있음) | 뼈대만 보고 계획 1~3번을 끝냄. 다만 뼈대를 쓴 것도 나라서 남이 읽은 시험은 아님 |
| D2 | PASS | 스크립트는 검사마다 `ok`/`FAILED: 이름`, 끝에 `verify: passed`/`FAILED`. 결과를 먼저 말하는 건 verify 스킬 몫이고 그렇게 보고함 |
| D3 | PASS | `node --test test/`(Node 22에서 오류)를 `node --test`로 고침. 검사 범위는 그대로 |

## E. 범위 밖
orchestrate, resystem: N/A.

## 앱 쪽 확인 (참고)
- `bash loop/verify.sh` → 문법 검사 + 테스트 20개 통과 (OAuth 루프백 실제 서버, PKCE, 동기화 엔진, 드라이브 요청 모양).
- 리눅스 가상 화면(Xvfb)에서 Electron 45.8.2 실행: 트레이 생성, 텍스트 왕복, 이미지 왕복(바이트는 바뀌고 픽셀 키는 같음), 로그인 창·목록 창 렌더 확인.
- 안 해 본 것: 실제 구글 로그인·드라이브 API, 실제 맥·윈도우 클립보드·트레이, 비밀번호 관리자 복사 제외(실 OS 형식), macOS 붙여넣기 허용 알림.

## 이 브랜치의 뼈대 사본
`clipsync-skeleton/`은 `node_modules`, `config.local.json`(비밀값), `.claude/`(복사본)를 뺀 사본이다.
공개 repo라서 주인의 이전 대화에서 가져온 작업 방식 줄은 사본에서 뺐다(answers.md, user-profile.md, AGENTS.md). 원본은 주인 클라우드 폴더에 그대로 있다.
