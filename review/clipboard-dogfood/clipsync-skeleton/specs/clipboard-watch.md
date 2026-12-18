# Spec: clipboard-watch

## Goal
로컬 클립보드 변화를 올리고, 다른 기기 클립을 로컬 클립보드에 넣는다.

## Must have
- 텍스트·이미지 감시 (짧은 주기 폴링, 내용 해시 비교).
- 원격 클립을 적용한 직후 그걸 다시 올리지 않는다 (루프 방지).
- 비밀번호 관리자의 숨김 표시(맥 `org.nspasteboard.ConcealedType`, 윈도우 `ExcludeClipboardContentFromMonitorProcessing`) 내용은 건너뛴다.
- 일시정지 스위치.
- 원격 클립 자동 적용 켜기/끄기 (기본: 켬). TODO(ask): 기본값

## Done when (checks)
- 루프 방지, 숨김 건너뛰기, 일시정지 (테스트, 가짜 클립보드).
- 실제 맥·윈도우 왕복 (주인).
