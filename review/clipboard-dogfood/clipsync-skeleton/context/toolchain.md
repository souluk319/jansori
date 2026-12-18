# Toolchain

| Tool | Why | Status |
| --- | --- | --- |
| Node.js 22 + npm | 런타임, 테스트(node:test) | installed (cloud) / TODO(ask): 주인 기기 버전 |
| Electron 45 | 맥·윈도우 트레이 앱, 클립보드 API (44부터 비동기 ClipboardItem, readImage 없음) | dev dependency, `npm install` |
| electron-builder | dmg/exe 만들기 | later |

## Skills and plugins

Decided in the interview's skill research. Before adding another skill, plugin or MCP server, check this table: one tool per job, and skipped items stay skipped unless the reason changed.

| Job | Tool | Agent · scope | Action | Why |
| --- | --- | --- | --- | --- |
| JS 테스트 작성·실행 | node:test (built in) | both · project | keep | 추가 도구 불필요 |
| 실제 데스크톱에서 GUI 확인 | - | - | skip | 주인 맥·윈도우에서만 가능 |
