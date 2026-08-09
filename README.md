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

> **네이티브 기능 범위:** 현재 Android 소스는 ONEULDO 정적 웹앱을 WebView로 실행하는 셸입니다. JavaScript 브리지를 등록하지 않으므로 `src/app.js`에 정의된 브리지 호출만으로 알람, 앱 차단, 사용 정보 접근, 오버레이 또는 정확한 알람이 구현된 것으로 간주하지 않습니다. 해당 기능은 별도의 Android 권한·서비스 구현과 검증이 필요합니다.

## 주요 기능

- **대시보드**: 오늘의 달성률, 일정, 연속 기록과 빠른 실행 확인
- **목표**: 목표 추가·수정·삭제, 카테고리 필터와 진행률 관리
- **일정**: 날짜·시작/종료 시간 지정, 일정 추가·수정 및 완료 처리
- **습관 체크**: 목표량·증가량을 직접 설정하고 일일 달성량 기록
- **공부 모드**: 프리셋 또는 1~720분 사용자 지정 타이머와 집중 기록
- **앱 차단**: 집중 중 차단할 방해 앱 선택
- **알람**: 시간·이름·반복 요일을 지정하는 다중 알람 관리
- **메모**: 메모 작성·검색·수정·삭제 및 색상 지정
- **설정**: 이름·이메일·시간대·시간 표시·테마·집중 기본값과 JSON 백업/복원 관리

하단 내비게이션은 홈, 목표, 집중, 알람, 설정의 핵심 흐름으로 구성되며 일정, 습관 체크, 앱 차단, 메모는 홈에서 접근할 수 있습니다. 모든 사용자 데이터는 브라우저에 저장되어 다시 방문해도 유지됩니다.

> **Android 앱 차단 안내:** 브라우저 보안 정책상 웹 버전은 차단 대상 목록 설정까지만 제공합니다. 다른 앱 위에 실제 차단 화면을 표시하려면 Android 설치형 앱과 오버레이·사용 정보 접근 권한을 사용하는 네이티브 모듈이 필요합니다.

## 알람 및 앱 제한 실행 범위

- 웹 실행 중에는 알림 권한을 허용하면 활성화된 알람을 브라우저 알림·진동·소리로 받을 수 있습니다. 브라우저가 완전히 종료되면 웹 알람은 동작하지 않습니다.
- 앱별로 하루 사용 가능 시간, 적용 요일, 제한 시작·종료 시간을 저장할 수 있습니다.
- Android WebView는 `window.OneuldoNative` 브리지를 제공하면 알람과 앱 제한 규칙을 네이티브 서비스와 자동 동기화합니다.
- 설정의 **권한 설정 센터**에서 알림, Android 연결, 사용 정보 접근, 오버레이 및 정확한 알람 상태를 확인할 수 있습니다.
