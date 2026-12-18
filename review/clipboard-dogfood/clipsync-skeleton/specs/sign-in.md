# Spec: sign-in

## Goal
구글 계정으로 로그인. 같은 계정의 기기끼리 클립을 공유한다.

## Must have
- 시스템 브라우저로 구글 로그인 (루프백 리디렉트 + PKCE, 구글 데스크톱 앱 권장 방식).
- 권한: `openid email https://www.googleapis.com/auth/drive.appdata` 만.
- 리프레시 토큰은 OS 보안 저장소(Electron safeStorage: 키체인 / DPAPI)에 암호화 저장.
- 로그아웃.

## Later
- 다른 로그인 제공자.

## Done when (checks)
- 인증 URL에 PKCE S256, 루프백 redirect_uri, 위 scope만 들어간다 (테스트).
- 코드 교환 요청에 code_verifier가 들어간다 (테스트).
- 실제 로그인: 주인 기기에서 확인.

## Constraints
- 클라이언트 ID/시크릿은 `config.local.json` (커밋 금지). 데스크톱 클라이언트 시크릿은 비밀로 취급되지 않음(구글 문서).
