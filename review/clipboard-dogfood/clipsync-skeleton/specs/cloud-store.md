# Spec: cloud-store

## Goal
최근 클립을 사용자 자신의 구글 드라이브 "앱 전용 폴더"(appDataFolder)에 둔다. 별도 서버 없음.

## Must have
- 클립 하나 = 파일 하나. 텍스트는 text/plain, 이미지는 image/png. appProperties에 기기 ID, 종류, 해시.
- 최신 N개만 유지(기본 5, 설정 1~10), 오래된 건 삭제.
- 다른 기기의 새 클립을 몇 초 안에 받는다 (폴링).
- 이미지 크기 상한 (기본 10 MB).

## Later
- 종단간 암호화(드라이브에도 못 읽게).

## Done when (checks)
- 가짜 드라이브로: 업로드, N개 유지, 새 원격 클립 감지, 자기 클립 무시 (테스트).

## Constraints
- 앱 전용 폴더는 그 앱(같은 OAuth 클라이언트)만 보고 드라이브 화면엔 안 보인다.
