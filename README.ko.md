<div align="center">

<img src="assets/logo-stacked.png" alt="Jansori" width="320">

**짧은 대화 먼저. 그다음, 코딩 에이전트가 끝까지 해낼 수 있는 프로젝트.**

**Claude Code**와 **Codex**를 위한 LLM 하네스 셋업 키트예요. 작업 방식, 만들고 싶은 것, 원하는 느낌을 대화로 묻고, 계획을 내 컴퓨터 사양과 맞춰 본 뒤, 두 에이전트가 함께 읽는 시작 골격을 만들어 줍니다.

[![License: MIT](https://img.shields.io/badge/license-MIT-blue.svg)](LICENSE)
[![Version](https://img.shields.io/badge/dynamic/json?url=https%3A%2F%2Fraw.githubusercontent.com%2Fsouluk319%2Fjansori%2Fmain%2Fplugins%2Fjansori%2F.claude-plugin%2Fplugin.json&query=%24.version&label=version&color=orange)](plugins/jansori/.claude-plugin/plugin.json)
[![Claude Code plugin](https://img.shields.io/badge/Claude%20Code-plugin-D97757)](#설치)
[![Codex plugin](https://img.shields.io/badge/Codex-plugin-111111)](#codex에-설치)
[![Stars](https://img.shields.io/github/stars/souluk319/jansori?style=flat)](https://github.com/souluk319/jansori/stargazers)

[English](README.md) · **한국어**

[설치](#설치) · [동작 방식](#동작-방식) · [만들어지는 것](#만들어지는-것) · [명령어](#명령어) · [로드맵](#로드맵)

</div>

---

## 왜 만들었나

코딩 에이전트는 받은 맥락만큼만 잘합니다. 그런데 대부분의 프로젝트는 빈 폴더와 한 줄짜리 프롬프트로 시작하죠. 에이전트는 스택도, 취향도, 어디까지가 "완료"인지도 추측하고, 우리는 그걸 고치느라 시간을 씁니다.

Jansori(잔소리)는 그 셋업 대화를 먼저 해 줍니다.

- **한 번에 하나씩 묻습니다.** 작업 스타일, 목표, 취향. 웹페이지나 게임이면 취향을 더 깊게 묻습니다. 좋아하는 레퍼런스와 싫은 것, 분위기, 룩앤필, 첫 5초.
- **예스맨이 아닙니다.** 컴퓨터 사양을 읽기만 하고, 작업 규모를 가늠해서 로컬로 되는 범위, GPU·클라우드·유료 API가 필요한 지점, 병렬 에이전트를 피해야 하는지, 막힐 만한 것을 솔직하게 말합니다. 그리고 더 작은 첫 버전을 제안합니다.
- **플러그인을 쌓아 두지 않습니다.** 비슷한 스킬과 플러그인이 매일 쏟아집니다. 잔소리는 추천하기 전에 이미 있는 것부터 확인하고, 일 하나에 도구 하나만 남깁니다.
- **쓰기 전에 보여 줍니다.** 폴더 트리와 작업 파이프라인을 먼저 보고 결정합니다.
- **골격 하나, 에이전트 둘.** Codex용 `AGENTS.md`, 그걸 불러오는 Claude Code용 `CLAUDE.md`, 하나의 실제 폴더로 공유하는 프로젝트 스킬.

## 설치

```bash
claude plugin marketplace add souluk319/jansori
claude plugin install jansori@kugnus
```

프로젝트 폴더에서 Claude Code를 열고 실행하세요.

```text
/jansori:interview
```

### Codex에 설치

```bash
codex plugin marketplace add souluk319/jansori
```

ChatGPT 데스크톱 앱을 다시 켜고, Plugins Directory에서 **Kugnus** 마켓플레이스를 골라 **Jansori**를 설치하세요.

### 업데이트

```bash
claude plugin marketplace update kugnus
claude plugin update jansori@kugnus
```

업데이트 후 Claude Code를 다시 시작하세요.

## 동작 방식

```mermaid
flowchart LR
    A["/jansori:interview"] --> B[작업 스타일]
    B --> C[목표 → 주제 1~5개]
    C --> D[취향]
    D --> E[현실 점검<br/>사양 · 규모 · 막힐 점]
    E --> F[프리셋 + 도구]
    F --> S[스킬 리서치<br/>설치된 것 · 필요한 것 · 중복 없이]
    S --> G{미리보기<br/>트리 + 파이프라인}
    G -- 좋아요 --> H["scaffold<br/>골격 작성"]
    G -- 수정 --> F
    H --> I["verify<br/>loop/verify.sh"]
```

1. **살펴보기.** 스택과 기존 파일을 조용히 확인하고, 묻는 대신 한 줄로 확인만 받습니다.
2. **인터뷰.** 짧은 질문 12~18개(창작 작업은 18~25개). 답은 `.jansori/answers.md`에 저장됩니다.
3. **현실 점검.** 계획을 하드웨어와 규모에 맞춰 봅니다. 한계는 `AGENTS.md`에, 위험은 계획 맨 위에, 막히는 문제는 첫 번째 계획 항목이 됩니다.
4. **스킬 리서치.** Claude Code와 Codex에 이미 설치된 스킬, 플러그인, MCP 서버를 먼저 확인하고, 이 프로젝트에 아직 없는 것만 찾아봅니다. 일 하나에 도구 하나: 이미 되는 일에 플러그인을 하나 더 얹지 않고, 겹치는 건 알려 주고, 새로 추가하는 건 최대 3개, 하나하나 동의를 받습니다.
5. **미리보기.** 파일마다 `new` / `extend` / `skip`이 표시된 폴더 트리와, 계획 항목 하나가 검증과 리뷰를 거치는 흐름도를 보여 줍니다. "좋아요" 전에는 아무것도 쓰지 않습니다.
6. **골격 작성.** 사용자의 말로 템플릿을 채웁니다. 모르는 값은 추측 대신 `TODO(ask)`로 남깁니다.
7. **검증.** `loop/verify.sh`를 한 번 돌리고, 새 프로젝트라 실패해도 그대로 알려 줍니다.

항목마다 동의를 받기 전에는 아무것도 설치하지 않고, 끄거나 지우는 건 직접 하지 않습니다. 제안만 하고 명령은 사용자가 실행합니다. 무엇을 쓰고 무엇을 왜 건너뛰었는지는 `context/toolchain.md`에 남겨서, 나중의 에이전트가 같은 도구를 또 추천하지 않게 합니다.

## 만들어지는 것

```text
your-project/
├── AGENTS.md                 모든 에이전트의 규칙과 명령
├── CLAUDE.md                 @AGENTS.md
├── IMPLEMENTATION_PLAN.md    순서대로 할 일, 위험 먼저
├── context/
│   ├── user-profile.md       작업 스타일
│   ├── toolchain.md          도구, 버전, 명령
│   └── taste.md              룩앤필, 레퍼런스
├── specs/
│   └── <topic>.md            주제마다 하나
├── .agents/skills/verify/    공유 프로젝트 스킬
├── .claude/skills/verify  →  같은 스킬, Claude Code용 링크
├── loop/verify.sh            모든 변경이 통과해야 할 검사
├── .jansori/answers.md       인터뷰 기록
└── .jansori/tools/           잔소리 자체 검사 도구
```

`existing-code` 프리셋은 `.claude/rules/` 경로 규칙과 `AGENTS.md`의 프로젝트 지도도 초안으로 만듭니다.

### 잔소리가 검사를 돌리는 방식

플러그인에는 마크다운, JSON, 이미지만 들어 있고 실행 파일은 없습니다. 두 가지 검사 도구(골격 검사, 스킬 연결)는 마크다운 안의 코드로 들어 있습니다. 골격을 만들 때 에이전트가 이 코드를 내 프로젝트의 `.jansori/tools/`에 쓰고, 플러그인에 적힌 SHA-256과 맞는지 확인한 뒤 거기서 실행합니다. 그래서 무엇이 실행되는지 직접 읽어 볼 수 있습니다. Python 3이 필요합니다(macOS, Linux, Windows; `python3`, `python`, `py -3` 중 하나). Python이 없으면 에이전트가 같은 항목을 체크리스트로 직접 확인하고 그렇다고 알려 줍니다. `loop/verify.sh`는 bash 스크립트라서 Windows에서는 Git Bash나 WSL에서 실행하세요.

## 명령어

| 명령 | 하는 일 |
| --- | --- |
| `/jansori:interview` | 대화: 스타일, 목표, 취향, 현실 점검, 프리셋, 도구, 스킬 리서치, 미리보기 |
| `/jansori:scaffold` | `.jansori/answers.md`로 골격을 쓰거나 다시 만듭니다 |
| `/jansori:verify` | `loop/verify.sh` 실행, 통과/실패 보고, 통과하려고 검사를 약하게 만들지 않습니다 |
| `jansori:reviewer` 에이전트 | 읽기 전용: 변경 내용을 스펙과 계획 항목에 비교합니다 |

### 프리셋

| 프리셋 | 이럴 때 |
| --- | --- |
| `solo-fast` | 혼자, 새 프로젝트나 작은 프로젝트를 빨리 시작할 때 |
| `existing-code` | 기존 코드베이스를 에이전트에 맡길 때. 검증이 더 엄격하고 리뷰를 거칩니다 |

## 로드맵

- [x] 인터뷰, 골격 작성, 검증, 리뷰어
- [x] 저장소 하나로 Claude Code와 Codex 마켓플레이스
- [x] 취향 단계와 솔직한 현실 점검
- [x] 쓰기 전 폴더 트리와 파이프라인 미리보기
- [x] 스킬 리서치: 설치된 것부터 확인, 중복 설치 방지
- [ ] `autonomous` 프리셋: 멈춤 조건과 안전장치를 갖춘 랄프식 루프로 계획을 끝까지 실행
- [ ] `multi-agent` 프리셋: 워크트리, 파일 담당, PR 템플릿, 다른 에이전트의 리뷰 등 GitHub 협업 규칙
- [ ] 인터뷰 말투 바꾸기 (지금은 `plugins/jansori/skills/interview/references/persona.md`를 교체)

## 설치 없이 써 보기

```bash
claude --plugin-dir /path/to/jansori/plugins/jansori
```

## 기여

이슈와 PR 환영합니다. 플러그인 본체는 `plugins/jansori/`에 있고, 저장소 루트에는 마켓플레이스 파일 두 개와 README, 로고가 있어요. 릴리스 전에는 `plugins/jansori/.claude-plugin/plugin.json`과 `plugins/jansori/plugin.json`의 `version`을 함께 올리고(값을 같게, 바뀌어야 설치본이 업데이트됩니다) `claude plugin validate plugins/jansori`와 `claude plugin validate .`를 실행하세요. `plugins/jansori/skills/scaffold/tools/`의 도구 코드를 바꾸면 코드 블록 위에 적힌 SHA-256도 새로 고치세요.

## 라이선스

[MIT](LICENSE) © Kugnus
