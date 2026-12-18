<div align="center">

<img src="assets/logo-stacked.png" alt="Jansori" width="256">

**짧은 대화 먼저. 그다음, 코딩 에이전트가 끝까지 해낼 수 있는 프로젝트.**

**Claude Code**와 **Codex**를 위한 LLM 하네스 셋업 키트예요. 대화 한 번으로 프로젝트를 셋업하고, 필요한 도구를 중복 없이 고르고, 이미 구독 중인 CLI로 이미지·영상·나레이션을 만드는 법을 에이전트에게 알려 줍니다. 이미 진행 중인 프로젝트라면 에이전트 세팅을 점검하고 다시 설계합니다.

[![License: MIT](https://img.shields.io/badge/license-MIT-blue.svg)](LICENSE)
[![Version](https://img.shields.io/badge/dynamic/json?url=https%3A%2F%2Fraw.githubusercontent.com%2Fsouluk319%2Fjansori%2Fmain%2Fplugins%2Fjansori%2F.claude-plugin%2Fplugin.json&query=%24.version&label=version&color=orange)](plugins/jansori/.claude-plugin/plugin.json)
[![Claude Code plugin](https://img.shields.io/badge/Claude%20Code-plugin-D97757)](#설치)
[![Codex plugin](https://img.shields.io/badge/Codex-plugin-111111)](#codex에-설치)
[![Stars](https://img.shields.io/github/stars/souluk319/jansori?style=flat)](https://github.com/souluk319/jansori/stargazers)

[English](README.md) · **한국어** · [日本語](README.ja.md) · [简体中文](README.zh-CN.md)

[하는 일](#하는-일) · [설치](#설치) · [동작 방식](#동작-방식) · [만들어지는 것](#만들어지는-것) · [오케스트레이션](#오케스트레이션-모드) · [리시스템](#진행-중인-프로젝트-리시스템) · [명령어](#명령어) · [로드맵](#로드맵)

<a href="docs/jansori_reel_ko.mp4"><img src="docs/jansori_reel_ko.gif" alt="15초로 보는 잔소리" width="800"></a>

</div>

## 왜 만들었나

코딩 에이전트는 받은 맥락만큼만 잘합니다. 그런데 같은 문제가 계속 반복돼요.

- **에이전트가 추측합니다.** 새 프로젝트는 빈 폴더와 한 줄짜리 프롬프트로 시작하죠. 에이전트는 스택도, 취향도, 어디까지가 "완료"인지도 추측하고, 우리는 그걸 고치느라 시간을 씁니다.
- **도구가 쌓입니다.** 비슷한 스킬과 플러그인이 매일 쏟아집니다. SNS에서 본 걸 몇 개 깔다 보면 같은 일을 하는 도구가 겹치고, 세션마다 맥락만 늘어납니다.
- **매번 같은 걸 가르칩니다.** 에이전트는 내 구독으로 grok 이미지, codex 나레이션, Gemini 영상 검수를 하는 방법을 몰라서, 세션마다 다시 알려 줘야 합니다.

Jansori(잔소리)는 코드를 쓰기 전에, 대화 한 번으로 이 세 가지를 해결합니다.

## 하는 일

| | 단계 | 얻는 것 |
| --- | --- | --- |
| 1 | **셋업 인터뷰** | 작업 스타일, 목표, 취향, 내 컴퓨터 기준의 솔직한 현실 점검, 두 에이전트가 함께 읽는 골격 |
| 2 | **스킬 리서치** | 이미 있는 것, 이 프로젝트에 아직 필요한 것, 일 하나에 도구 하나, 동의 없이는 설치 안 함 |
| 3 | **오케스트레이션** (선택) | 로그인된 codex, agy, grok CLI에 미디어 작업을 배정하고 정확한 호출법을 프로젝트에 적어 둠 |
| 4 | **리시스템** (진행 중인 프로젝트) | 지금 쓰는 에이전트 세팅 점검, 더 깔끔한 재설계, 동의한 것만 새 브랜치에 적용 |

네 단계 모두 같은 원칙으로 움직입니다.

- **한 번에 하나씩 묻습니다.** 웹페이지나 게임이면 취향을 더 깊게 묻습니다. 좋아하는 레퍼런스와 싫은 것, 분위기, 룩앤필, 첫 5초.
- **예스맨이 아닙니다.** 컴퓨터 사양을 읽기만 하고, 작업 규모를 가늠해서 로컬로 되는 범위, GPU·클라우드·유료 API가 필요한 지점, 막힐 만한 것을 솔직하게 말합니다. 그리고 더 작은 첫 버전을 제안합니다.
- **쓰기 전에 보여 줍니다.** 폴더 트리와 작업 파이프라인을 먼저 보고 결정합니다.
- **내 환경은 묻고 나서 건드립니다.** 항목마다 동의를 받기 전에는 아무것도 설치하지 않고, 끄거나 지우는 건 직접 하지 않습니다. 제안만 하고 명령은 사용자가 실행합니다.
- **골격 하나, 에이전트 둘.** Codex용 `AGENTS.md`, 그걸 불러오는 Claude Code용 `CLAUDE.md`, 하나의 실제 폴더로 공유하는 프로젝트 스킬.

## 설치

```bash
claude plugin marketplace add souluk319/jansori
claude plugin install jansori@kugnus
```

> Claude 공식 마켓플레이스 등록은 오케스트레이션의 멀티미디어 생성·출력 기능 때문에 계속 반려되고 있습니다. 등록을 위해 기능을 줄일 수는 없어서, 위 두 줄로 개인 마켓플레이스(`kugnus`)에서 따로 설치해야 합니다.

프로젝트 폴더에서 Claude Code를 열고 실행하세요.

```text
/jansori:interview
```

### Codex에 설치

```bash
codex plugin marketplace add souluk319/jansori
```

ChatGPT 데스크톱 앱을 다시 시작하고, 플러그인 디렉터리에서 **Kugnus** 마켓플레이스를 골라 **Jansori**를 설치하세요.

### 업데이트

```bash
claude plugin marketplace update kugnus
claude plugin update jansori@kugnus
```

업데이트 후 Claude Code를 다시 시작하세요.

### 잔소리쟁이 여자친구 모드 (선택)

Jansori에는 선택해서 쓰는 말투가 하나 있어요. 커밋은 했는지, 테스트는 돌렸는지, 키는 .env에 넣었는지, 백업은 했는지 챙겨 주는 잔소리쟁이 여자친구예요. 짧게 말하라고, 완료 기준과 절대 하면 안 되는 규칙부터 정하라고도 하고, 뭘 끝내면 같이 기뻐해 줘요. 켜기 전까지는 꺼져 있고, 바뀌는 건 Claude의 말투뿐이에요. 코딩 작업, 확인 절차, 안전 점검은 그대로예요. "평소처럼 말해"라고 하면 그 세션 동안은 말투를 내려놓아요. Claude Code 전용이에요. Codex 플러그인은 말투를 넣을 방법이 없어요.

켜기 (`/config`의 **Output style**에서 골라도 돼요):

```text
/output-style jansori:gf
```

끄기:

```text
/output-style default
```

둘 다 이 프로젝트의 `.claude/settings.local.json`에 저장돼요. 모든 프로젝트에서 쓰려면 `~/.claude/settings.json`에 `"outputStyle": "jansori:gf"`를 넣으세요.

## 동작 방식

```mermaid
flowchart LR
    A["/jansori:interview"] --> B
    subgraph P1 [1 · 셋업 인터뷰]
        B[작업 스타일] --> C[목표 → 주제 1~5개] --> D[취향] --> E[현실 점검<br/>사양 · 규모 · 막힐 점] --> F[프리셋 + 도구]
    end
    subgraph P2 [2 · 스킬 리서치]
        S[설치된 것 → 필요한 것<br/>일 하나에 도구 하나]
    end
    subgraph P3 [3 · 오케스트레이션, 선택]
        O[codex · agy · grok<br/>로그인? 어떤 일을 어디로?]
    end
    F --> S --> O --> G{미리보기<br/>트리 + 파이프라인}
    G -- 좋아요 --> H["scaffold<br/>골격 작성"] --> I["verify<br/>loop/verify.sh"]
    G -- 수정 --> F
```

**1. 셋업 인터뷰**

1. **살펴보기.** 스택과 기존 파일을 조용히 확인하고, 묻는 대신 한 줄로 확인만 받습니다.
2. **인터뷰.** 짧은 질문 12~18개(창작 작업은 18~25개). 답은 `.jansori/answers.md`에 저장됩니다.
3. **현실 점검.** 계획을 하드웨어와 규모에 맞춰 봅니다. 한계는 `AGENTS.md`에, 위험은 계획 맨 위에, 막히는 문제는 첫 번째 계획 항목이 됩니다.

**2. 스킬 리서치**

4. Claude Code와 Codex에 이미 설치된 스킬, 플러그인, MCP 서버를 먼저 확인하고, 이 프로젝트에 아직 없는 것만 공식 출처부터 찾아봅니다. 이미 되는 일에 플러그인을 하나 더 얹지 않고, 겹치는 건 알려 주고, 새로 추가하는 건 최대 3개, 하나하나 동의를 받습니다. 무엇을 쓰고 무엇을 왜 건너뛰었는지는 `context/toolchain.md`에 남겨서, 나중의 에이전트가 같은 도구를 또 추천하지 않게 합니다.

**3. 오케스트레이션 (선택)**

5. 이미지, 영상, GIF, 나레이션을 만들거나 영상을 검수하는 프로젝트면 `codex`, `agy`, `grok` 중 무엇이 깔려 있고 로그인돼 있는지 확인하고, 어떤 일을 어디로 보낼지 묻습니다. 자세한 건 [오케스트레이션 모드](#오케스트레이션-모드).

**그다음 작성**

6. **미리보기.** 파일마다 `new` / `extend` / `skip`이 표시된 폴더 트리와, 계획 항목 하나가 검증과 리뷰를 거치는 흐름도를 보여 줍니다. "좋아요" 전에는 아무것도 쓰지 않습니다.
7. **골격 작성.** 사용자의 말로 템플릿을 채웁니다. 모르는 값은 추측 대신 `TODO(ask)`로 남깁니다.
8. **검증.** `loop/verify.sh`를 한 번 돌리고, 새 프로젝트라 실패해도 그대로 알려 줍니다.

## 만들어지는 것

```text
your-project/
├── AGENTS.md                 모든 에이전트의 규칙과 명령
├── CLAUDE.md                 @AGENTS.md
├── IMPLEMENTATION_PLAN.md    순서대로 할 일, 위험 먼저
├── context/
│   ├── user-profile.md       작업 스타일
│   ├── toolchain.md          도구, 버전, 명령, 스킬 결정
│   ├── taste.md              룩앤필, 레퍼런스
│   └── orchestration.md      미디어 작업별 담당 CLI (선택한 경우)
├── specs/
│   └── <topic>.md            주제마다 하나
├── .agents/skills/
│   ├── verify/               검사 실행법
│   └── subscription-cli/     호출법, 스크립트, 안전 규칙 (선택한 경우)
├── .claude/skills/        →  같은 스킬, Claude Code용 링크
├── loop/verify.sh            모든 변경이 통과해야 할 검사
└── .jansori/                 인터뷰 기록과 잔소리 자체 검사 도구
```

`existing-code` 프리셋은 `.claude/rules/` 경로 규칙과 `AGENTS.md`의 프로젝트 지도도 초안으로 만듭니다.

## 오케스트레이션 모드

> Claude 공식 마켓플레이스 등록은 이 기능 때문에 계속 반려되고 있지만, 기능은 줄이지 않습니다. [설치](#설치)처럼 개인 마켓플레이스(`kugnus`)에서 따로 설치해야 합니다.

ChatGPT, Gemini, Grok을 구독 중이면 각 CLI로 API 키 없이 그 구독으로 이미지, 영상, 나레이션을 만들 수 있습니다. 에이전트가 그 방법을 모를 뿐이죠. `/jansori:orchestrate`(또는 인터뷰 5단계)가 한 번 적어 둡니다.

1. **확인.** `codex`, `agy`, `grok` 중 무엇이 깔려 있고 로그인돼 있는지. 버전과 로그인 상태 명령만 실행하니 한도를 쓰지 않고, 토큰이나 인증 파일은 읽지도 출력하지도 않습니다.
2. **배정.** 어떤 일을 어느 CLI에 맡길지, 나레이션 목소리, 출력 폴더, 에이전트가 몇 번까지 묻지 않고 호출해도 되는지.
3. **작성.** `subscription-cli` 프로젝트 스킬(정확한 호출법, 확인 스크립트, 생성 스크립트, 쓰는 경우 나레이션·완성본 제작·영상 검수 스크립트, 안전 규칙), `context/orchestration.md` 담당표, `AGENTS.md` 규칙 한 줄.

**영상이나 페이지를 통째로.** `produce.py`에 계획 하나(장면, 대본, 목소리)를 넣으면 조각을 만들고 조립해서 완성본 하나를 줍니다.

```mermaid
flowchart LR
  P["plan.json<br/>장면 + 대본"] --> V["장면 이미지, 클립<br/>grok · codex · agy, 또는 내 파일"] --> J["조립<br/>ffmpeg"]
  P --> N["나레이션<br/>codex"] --> J --> F["완성본 하나<br/>.mp4 · .gif · .html"] --> R["검수<br/>agy, 그다음 사람"]
```

```bash
python3 .agents/skills/subscription-cli/scripts/produce.py plan.json --out intro.mp4 --dry-run  # 호출 횟수만 세고 한도는 안 씀
python3 .agents/skills/subscription-cli/scripts/produce.py plan.json --out intro.mp4            # .gif, 페이지는 .html
```

여기서 만든 조각은 완성되면 지워집니다. 이미지, 클립, 녹음을 남기고 싶으면 따로 만들어서 계획에 넣으세요. 한도에 걸려 멈추면 끝난 조각은 비공개 임시 폴더에 최대 하루 남아서, 다음 실행은 나머지만 만듭니다.

지금 되는 것 (메인테이너가 직접 돌려 본 기록, 2026-12-17):

| 작업 | CLI | 상태 |
| --- | --- | --- |
| 이미지 | grok | 검증됨, 전부 승인 플래그 없이 |
| 영상 | grok | 검증됨, 전부 승인 플래그 없이 (무료·X Basic 등급은 안 됨) |
| GIF | grok 영상 + ffmpeg | grok 영상으로 검증됨 |
| 나레이션 (GPT Live 음성) | codex | 검증됨 (스크립트, 아래) |
| 완성된 영상 | produce.py | 실제 grok 결과물로 macOS에서 검증됨(나레이션 없이). 나레이션 있는 영상, 페이지, GIF는 가짜 CLI로 테스트함 |
| 영상 검수 (보고 듣기) | agy | 검증됨 |
| 이미지 | codex, agy | 미검증: 호출은 되지만 한도가 끝나 저장된 파일을 아직 못 봤음 |
| 영상 | agy | 지원 안 함 |

나레이션은 codex app-server 프로토콜과 WebRTC 음성 연결로 돌아가서 Python, `numpy`, Playwright Chromium이 필요합니다. 잔소리에는 이걸 하는 완성 스크립트가 들어 있고, 영상 검수 스크립트도 있습니다(블라인드로 보고 듣는 패스 뒤에 대본 비교, 가짜 통과를 막는 검사 포함). 무엇이든 설치 전에 묻습니다.

프로젝트에 적히는 규칙:

- 구독으로만: API 키 없이, 유료 API·다른 제공자·다른 목소리로 몰래 바꾸지 않기.
- 한도에 걸리면 멈추기.
- 성공은 종료 코드가 아니라 디스크의 올바른 파일.
- 도구를 대신 승인하는 플래그 없음: CLI가 도구 사용을 물어야 하면 작업이 멈추고 사용자가 정합니다.
- 목소리 선택과 결과 승인은 사람이. 모델 검수는 승인이 아닙니다.

Windows: Python은 `python`이나 `py -3`, codex는 `codex.exe` 다음 `codex.cmd` 순서로 찾고, 프롬프트는 stdin으로 넘기고, 출력은 UTF-8로 (스크립트가 이렇게 합니다). 스크립트는 Windows를 고려해 썼지만 Linux에서만 실행해 봤습니다.

## 진행 중인 프로젝트 리시스템

프로젝트가 한참 진행됐는데 에이전트 세팅이 엉망이 됐다면 `/jansori:resystem`이 점검하고 다시 설계합니다. Jansori로 만든 프로젝트가 아니어도 됩니다.

```mermaid
flowchart LR
  A["점검<br/>읽기만"] --> B["재설계 계획<br/>유지, 합치기, 삭제, 추가"]
  B --> C{"파일마다<br/>동의"}
  C --> D["새 브랜치<br/>jansori/resystem-날짜"]
  D --> E["다시 점검,<br/>검사 실행, 보고"]
```

1. **점검 (읽기만).** `CLAUDE.md`, `AGENTS.md`, `.claude/`의 규칙·스킬·훅·설정, Cursor·Copilot·Gemini·Codex 파일, MCP 서버 이름(키와 설정값은 절대 안 읽음)을 읽고 네 가지를 봅니다.

   | 영역 | 잡아내는 것 |
   | --- | --- |
   | 지시문 | 200줄 넘는 파일, 없어진 명령과 경로, 실제와 다른 패키지 매니저, 서로 충돌하는 규칙, 여러 파일에 복사된 같은 규칙, 매 세션 읽히는 파일 속 진행 기록 |
   | 도구 | 두 곳에 있는 같은 스킬, 같은 일을 하는 스킬, 여러 번 설정된 MCP 서버, 커밋된 파일에 적힌 키 |
   | 검증 | 테스트·린트·타입체크 명령이 없음, 어떤 검사를 돌릴지 지시문에 없음, CI 없음 |
   | 맥락 | 프로젝트 지도 없음, 계획 파일 없음, 빌드·실행 명령 없음 |

2. **재설계 계획.** 항목마다 유지, 합치기, 삭제, 추가, 제안 중 하나와 이유를 표, 폴더 트리, 파이프라인으로 보여 줍니다. 여기까지는 아무것도 바뀌지 않습니다.
3. **적용.** 새 브랜치에서 파일 하나씩, 매번 동의를 받고 바꿉니다. 끝나면 다시 점검해서 전후를 보여 줍니다.

지저분한 샘플 프로젝트에서 점검 결과는 이렇습니다.

```text
error: [instructions] instructions: instructions say npm, yarn but the lockfile is pnpm
error: [instructions] instructions: names `make e2e` but the Makefile has no such target
warn: [tools] deploy: same skill name in .claude/skills and .agents/skills with different files; keep one and link the other
17 findings: instructions 9, tools 4, verification 2, context 2
```

안전 규칙:

- **지금 브랜치는 건드리지 않습니다.** 변경은 `jansori/resystem-<날짜>` 브랜치에 로컬 커밋만 하고 푸시하지 않습니다. 마음에 들면 `git merge`, 아니면 `git branch -D`로 버리면 됩니다.
- **커밋 안 한 작업은 그대로 둡니다.** 작업 트리가 깨끗하지 않으면 먼저 커밋이나 stash를 부탁하고, 대신 하지 않습니다.
- **git 저장소가 아니면** 그렇다고 말하고, 멈추거나 파일마다 백업한 뒤 바꾸는 것 중에서 고르게 합니다.
- **프로젝트 밖은 제안만.** 플러그인, 개인 스킬, 전역 설정은 바꾸지 않고 명령만 알려 줍니다.
- **키는 보여 주지 않습니다.** 커밋된 파일에서 키를 찾으면 파일 이름만 말하고, 환경 변수로 옮기고 키를 교체하라고 알려 줍니다.

## 명령어

| 명령 | 하는 일 |
| --- | --- |
| `/jansori:interview` | 대화 전체: 셋업 인터뷰, 스킬 리서치, 오케스트레이션(선택), 미리보기 |
| `/jansori:scaffold` | `.jansori/answers.md`로 골격을 쓰거나 다시 만듭니다 |
| `/jansori:orchestrate` | 오케스트레이션만 따로, 어느 프로젝트에서든: 로그인 확인, 작업 배정, 호출법과 규칙 작성 |
| `/jansori:resystem` | 진행 중인 프로젝트용: 에이전트 세팅을 읽기만 해서 점검, 재설계 제안, 동의한 것만 새 브랜치에 적용 |
| `/jansori:verify` | `loop/verify.sh` 실행, 통과/실패 보고, 통과하려고 검사를 약하게 만들지 않습니다 |
| `jansori:reviewer` 에이전트 | 읽기 전용: 변경 내용을 스펙과 계획 항목에 비교합니다 |

### 프리셋

| 프리셋 | 이럴 때 |
| --- | --- |
| `solo-fast` | 혼자, 새 프로젝트나 작은 프로젝트를 빨리 시작할 때 |
| `existing-code` | 기존 코드베이스를 에이전트에 맡길 때. 검증이 더 엄격하고 리뷰를 거칩니다 |

## 내부 동작

플러그인에는 마크다운, JSON, 이미지만 들어 있고 실행 파일은 없습니다. 도구들(골격 검사, 스킬 연결, 구독 CLI 확인, 생성 호출, 나레이션·완성본 제작·영상 검수 스크립트, 읽기 전용 하네스 점검)은 마크다운 안의 코드로 들어 있습니다. 에이전트가 이 코드를 내 프로젝트(`.jansori/tools/`, 또는 `subscription-cli` 스킬의 `scripts/`)에 쓰고, 플러그인에 적힌 SHA-256과 맞는지 확인한 뒤 거기서 실행합니다. 그래서 무엇이 실행되는지 직접 읽어 볼 수 있습니다. Python 3이 필요합니다(`python3`, `python`, `py -3` 중 하나). 나레이션은 `numpy`와 Playwright Chromium, 완성본 제작과 영상 검수는 `ffmpeg`도 필요하고, 에이전트가 설치 전에 묻습니다. Python이 없으면 에이전트가 같은 항목을 체크리스트로 직접 확인하고 그렇다고 알려 줍니다. `loop/verify.sh`는 bash 스크립트라서 Windows에서는 Git Bash나 WSL에서 실행하세요.

읽고 보내는 것: codex, agy, grok을 실행하는 도구는 모두 환경 변수를 넘길 때 이름이 `_API_KEY`로 끝나는 변수를 뺍니다. 그래야 각 CLI가 구독 로그인을 씁니다. 키를 출력하거나 저장하거나 보내지 않습니다. 내 내용은 작업을 실행할 때만, 그 CLI의 서비스로만 나갑니다: 프롬프트, 나레이션 문장, 검수할 영상이나 오디오(먼저 중립적인 이름으로 임시 폴더에 복사)입니다. 플러그인 코드가 직접 여는 연결은 나레이션 스크립트의 헤드리스 Chromium 하나뿐이고, codex가 넘겨준 주소에서 WebRTC로 음성을 받습니다. 웹페이지는 열지 않습니다. 전체 개인정보 처리방침은 [PRIVACY.md](PRIVACY.md)(영문)에 있습니다.

## 로드맵

- [x] 셋업 인터뷰, 골격 작성, 검증, 리뷰어
- [x] 저장소 하나로 Claude Code와 Codex 마켓플레이스
- [x] 취향 단계와 솔직한 현실 점검
- [x] 쓰기 전 폴더 트리와 파이프라인 미리보기
- [x] 스킬 리서치: 설치된 것부터 확인, 중복 설치 방지
- [x] 오케스트레이션: codex, agy, grok 구독으로 미디어 작업, 영상·페이지 통째로 만들기
- [x] 리시스템: 진행 중인 프로젝트의 에이전트 세팅을 점검하고 새 브랜치에서 재설계
- [ ] `autonomous` 프리셋: 멈춤 조건과 안전장치를 갖춘 랄프식 루프로 계획을 끝까지 실행
- [ ] `multi-agent` 프리셋: 워크트리, 파일 담당, PR 템플릿, 다른 에이전트의 리뷰 등 GitHub 협업 규칙
- [x] 선택 말투: 잔소리쟁이 여자친구 모드 (output style)
- [ ] 인터뷰 말투 바꾸기 (지금은 `plugins/jansori/skills/interview/references/persona.md`를 교체)

## 설치 없이 써 보기

```bash
claude --plugin-dir /path/to/jansori/plugins/jansori
```

## 기여

이슈와 PR 환영합니다. 작업은 `dev` 브랜치에서 하고, PR도 `dev`로 보내 주세요. `main`은 마켓플레이스가 설치해 가는 배포 브랜치라서 메인테이너만 합칩니다. 플러그인 본체는 `plugins/jansori/`에 있고, 저장소 루트에는 마켓플레이스 파일 두 개와 README, 로고가 있어요. 릴리스 전에는 `plugins/jansori/.claude-plugin/plugin.json`과 `plugins/jansori/plugin.json`의 `version`을 함께 올리고(값을 같게, 바뀌어야 설치본이 업데이트됩니다) `claude plugin validate plugins/jansori`와 `claude plugin validate .`를 실행하세요. `plugins/jansori/skills/*/tools/`의 도구 코드를 바꾸면 코드 블록 위에 적힌 SHA-256도 새로 고치세요.

## 라이선스

[MIT](LICENSE) © [Kugnus](https://kugnus.com)

<br>

<div align="center">
<img src="assets/logo-horizontal.png" alt="Jansori" width="320">
</div>
