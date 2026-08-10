# 오늘도 (ONEULDO)

목표와 일정을 정리하고, 집중 습관을 만드는 모바일 자기관리 웹앱 프로토타입입니다. 오늘의 진행 상황을 한눈에 확인하고 공부 모드, 앱 차단, 알람과 메모를 한곳에서 관리할 수 있습니다.

## 웹 실행 방법

별도 패키지 설치 없이 Node.js 18 이상에서 실행할 수 있습니다.

```bash
npm run dev
```

브라우저에서 `http://localhost:5173`을 엽니다.

터미널에 `ONEULDO self-management app running`이 표시되는지 확인하세요. 이전 화면이 보이면 실행 중인 기존 서버를 종료한 후 이 프로젝트 루트에서 다시 실행하고 브라우저를 새로고침하세요. 개발 서버는 캐시를 비활성화하므로 제거된 이전 프로토타입이 다시 표시되지 않습니다.

## 빌드 및 점검

```bash
npm run build
npm test
```

빌드 결과물은 `dist/`에 생성됩니다.

## Android 앱 빌드

`android/`는 Android Studio에서 바로 열 수 있는 실제 앱 프로젝트입니다. 앱의 WebView는 웹 서버가 아닌 APK의 `file:///android_asset/index.html`을 엽니다. Android의 `preBuild` 단계는 먼저 저장소 루트에서 `npm run build`를 실행한 뒤 `dist/index.html`, `dist/src/app.js`, `dist/src/styles.css`를 생성된 Android assets 디렉터리에 복사합니다. 따라서 assets나 웹 빌드 결과물을 직접 커밋하지 않습니다.

Google 로그인을 활성화하려면 Google Cloud Console에서 웹 OAuth 클라이언트를 만들고 빌드할 때 client ID를 주입합니다. OAuth client ID 외의 비밀키는 저장소에 넣지 않습니다.

```bash
ONEULDO_GOOGLE_CLIENT_ID="your-client-id.apps.googleusercontent.com" npm run build
```

로그인하면 이름과 이메일을 프로필에 연결하고 이 기기의 데이터를 Google 계정 ID별 저장 공간으로 분리합니다. 현재 버전은 서버나 Google Drive에 데이터를 업로드하지 않으므로 여러 기기 간 클라우드 동기화는 제공하지 않습니다.

Android 네이티브 로그인은 Google Cloud Console에 Android OAuth 클라이언트를 만들고 패키지 이름 `com.oneuldo.app`과 실제 서명 인증서의 SHA-1을 등록해야 합니다. 서명 키나 SHA 인증 설정 파일은 커밋하지 않습니다.

### debug APK 만들기

Node.js 18 이상, JDK 17, Android SDK Platform 35가 필요합니다. 이 저장소는 바이너리 파일을 포함하지 않기 위해 `gradle-wrapper.jar`를 커밋하지 않습니다. Android Studio에서 `android/`를 열고 IDE에 포함된 Gradle을 사용해 **Build > Build APK(s)**를 실행하는 방법을 권장합니다. 명령줄에서는 Gradle 8.9를 설치한 뒤 저장소 루트에서 다음 명령을 실행합니다.

```bash
cd android
gradle assembleDebug
```

완성된 APK는 `android/app/build/outputs/apk/debug/app-debug.apk`에 생성됩니다. `local.properties`, 서명 키, API 키, APK/AAB 및 `build/` 결과물은 저장소에 커밋하지 마세요. 배포용 빌드의 서명 정보도 버전 관리 밖에서 관리해야 합니다.

### 실기기에 설치하기

휴대전화에서 개발자 옵션과 USB 디버깅을 켜고 USB로 연결한 다음, Android SDK의 `adb`가 인식하는지 확인하고 debug APK를 설치합니다.

```bash
adb devices
adb install -r android/app/build/outputs/apk/debug/app-debug.apk
```

Android Studio의 기기 선택 메뉴에서 연결한 휴대전화를 고른 뒤 **Run**을 눌러도 됩니다.

### Android 권한과 네이티브 기능

Android 앱은 `OneuldoNative` JavaScript 브리지를 통해 웹에서 저장한 알람과 앱 제한을 기기에 동기화합니다. 권한 설정 센터의 버튼은 사용 정보 접근, 다른 앱 위에 표시, 정확한 알람의 Android 시스템 설정 화면을 엽니다.

- 알람은 `AlarmManager`로 예약되며 재부팅 또는 앱 업데이트 뒤 다시 등록됩니다. Android 12 이상에서 정확한 알람 권한을 허용하지 않으면 시스템이 허용하는 비정확 알람으로 예약됩니다.
- 앱 제한 서비스는 포그라운드 서비스로 실행되며, 사용 정보 접근과 오버레이 권한을 모두 허용해야 제한 시간을 초과한 앱 위에 차단 화면을 표시합니다.
- Instagram, YouTube, Google, Chrome, 브롤스타즈, Google Messages를 기본 제공하며 Android 패키지 이름을 입력해 다른 앱도 제한할 수 있습니다.
- Android 13 이상에서는 알람과 포그라운드 서비스 알림을 표시하기 위한 알림 권한도 요청합니다.
- 알람 음악은 Android의 `USAGE_ALARM` 오디오 속성으로 재생하므로 미디어 음량이 꺼져 있어도 알람 음량 설정을 따릅니다.
- 설정의 **앱 업데이트** 버튼은 Google Play에서 배포된 설치본에서 Play 인앱 업데이트 화면을 시작합니다. 직접 설치한 debug APK는 Play 업데이트 대상이 아닙니다.

웹 브라우저에서 실행할 때는 Android 브리지가 존재하지 않으므로 위 네이티브 기능이 동작하지 않습니다.

## 주요 기능

- **대시보드**: 오늘의 달성률, 일정, 연속 기록과 빠른 실행 확인
- **목표**: 목표 추가·수정·삭제, 기간·일일 집중량 설정, 일정·집중·알람·앱 제한 연결
- **일정**: 홈의 오늘 일정 추가 버튼, 날짜·초 단위 시간 지정, 종료일까지 매일 반복, 반복 날짜별 완료 처리
- **습관 체크**: 목표량·증가량을 직접 설정하고 일일 달성량 기록
- **공부 모드**: 목표별 프리셋 또는 1~720분 타이머, 중도 종료·완료 기록, 누적·최근 7일·목표별 분석
- **앱 차단**: Google Chrome·브롤스타즈 기본 제공 및 패키지 이름으로 앱 추가, 평소/공부 모드 제한 분리, Android 사용·잔여 시간 확인 및 0분 완전 금지
- **알람**: 목표 연결, 시간·반복 요일 지정, 기본음·활기찬 벨·무음 또는 3MB 이하 사용자 음악 선택
- **메모**: 메모 작성·검색·수정·삭제 및 색상 지정
- **설정**: 이름·이메일·시간대·시간 표시·테마·집중 기본값과 JSON 백업/복원 관리

하단 내비게이션은 홈, 목표, 집중, 알람, 설정의 핵심 흐름으로 구성되며 일정, 습관 체크, 앱 차단, 메모는 홈에서 접근할 수 있습니다. 모든 사용자 데이터는 브라우저에 저장되어 다시 방문해도 유지됩니다.

> **Android 앱 차단 안내:** 브라우저 보안 정책상 웹 버전은 차단 대상 목록 설정까지만 제공합니다. 다른 앱 위에 실제 차단 화면을 표시하려면 Android 설치형 앱과 오버레이·사용 정보 접근 권한을 사용하는 네이티브 모듈이 필요합니다.

## 알람 및 앱 제한 실행 범위

- 웹 실행 중에는 알림 권한을 허용하면 활성화된 알람을 브라우저 알림·진동·소리로 받을 수 있습니다. 브라우저가 완전히 종료되면 웹 알람은 동작하지 않습니다.
- 앱별로 하루 사용 가능 시간, 적용 요일, 제한 시작·종료 시간을 저장할 수 있습니다.
- Android WebView는 `window.OneuldoNative` 브리지를 통해 알람과 지원되는 앱 제한 규칙을 네이티브 서비스와 자동 동기화합니다.
- 설정의 **권한 설정 센터**에서 알림, Android 연결, 사용 정보 접근, 오버레이 및 정확한 알람 상태를 확인할 수 있습니다.
