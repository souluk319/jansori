# 구글 설정 (주인이 한 번)

ClipSync는 서버가 없다. 각 기기가 같은 구글 계정의 **드라이브 앱 전용 폴더**(appDataFolder)에 최근 클립을 올리고 읽는다.
그러려면 주인 구글 계정에 OAuth 클라이언트가 하나 있어야 한다. 이건 대신 만들어 줄 수 없다.

## 1. 구글 클라우드 프로젝트 만들기
1. https://console.cloud.google.com 에서 새 프로젝트를 만든다 (이름 예: clipsync).
2. "API 및 서비스 → 라이브러리"에서 **Google Drive API**를 사용 설정한다.

## 2. 동의 화면 (Google Auth Platform)
1. 앱 이름, 지원 이메일을 넣는다.
2. 대상(Audience): **외부(External)**, 상태는 **테스트(Testing)** 로 시작.
3. 테스트 사용자에 본인 구글 계정을 추가한다.
4. 범위(Data access): `openid`, `email`, `https://www.googleapis.com/auth/drive.appdata`.
   - drive.appdata는 앱이 만든 숨김 폴더만 보는 범위라 내 드라이브 파일은 못 본다.

> 테스트 상태에서는 갱신 토큰이 **7일 뒤 만료**된다(구글 문서). 일주일마다 다시 로그인해야 한다.
> 이게 귀찮으면 상태를 "프로덕션"으로 바꾼다. 확인 안 된 앱 경고 화면은 뜰 수 있다.

## 3. OAuth 클라이언트 만들기
1. "클라이언트 → 클라이언트 만들기", 유형 **데스크톱 앱**.
2. 나온 클라이언트 ID와 클라이언트 보안 비밀을 복사한다.
   - 데스크톱 앱의 보안 비밀은 구글도 비밀로 취급하지 않는다(앱에 같이 들어감). 그래도 repo에는 올리지 않는다.

## 4. 앱에 넣기
`config.example.json`을 복사해 `config.local.json`으로 만들고 두 값을 넣는다. `.gitignore`에 이미 빠져 있다.

```json
{
  "clientId": "....apps.googleusercontent.com",
  "clientSecret": "...."
}
```

빌드한 앱이면 같은 내용을 사용자 데이터 폴더의 `config.json`에 둔다.
- 맥: `~/Library/Application Support/clipsync/config.json`
- 윈도우: `%APPDATA%\clipsync\config.json`

## 5. 처음 실행
1. `npm install` → `npm start`. 트레이(맥은 메뉴 막대)에 아이콘이 생긴다.
2. 창에서 "구글로 로그인" → 브라우저에서 계정 선택 → 허용.
3. 맥: 다른 앱이 복사한 내용을 읽을 때 macOS가 붙여넣기 허용을 물을 수 있다(macOS 15.4 이후).
   시스템 설정에서 ClipSync를 **항상 허용**으로 두면 다시 안 묻는다.
4. 다른 기기에서도 같은 계정으로 로그인한다.

## 확인할 것 (클라우드에서 못 해 본 것)
- 맥에서 텍스트 복사 → 몇 초 안에 윈도우에서 붙여넣기 되는지, 반대 방향도.
- 스크린샷 같은 이미지도 같은지.
- 비밀번호 관리자가 복사한 값은 안 올라가는지.
- 서명 안 된 빌드라 맥은 "확인되지 않은 개발자", 윈도우는 SmartScreen 경고가 뜬다.
