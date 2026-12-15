# Supabase 로그인·서버 저장 설정

## 1. 프로젝트 연결 정보

Supabase 프로젝트 화면의 **Connect** 또는 **Settings → API Keys**에서
Project URL과 Publishable key를 확인한다. Legacy anon key도 사용할 수 있다.
조직 목록 주소(`supabase.com/dashboard/organizations`)는 Project URL이 아니다.

`.env.example`을 `.env.local`로 복사한 뒤 다음 값을 입력한다.

```dotenv
NEXT_PUBLIC_SUPABASE_URL=https://YOUR_PROJECT.supabase.co
NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=YOUR_PUBLIC_KEY
```

`.env.local`은 Git에서 제외되어 있다. secret/service_role 키나 DB 비밀번호는
브라우저 설정에 절대 넣지 않는다. 이 앱은 Supabase 공개 키와 사용자 JWT만 사용한다.

## 2. DB 마이그레이션

Supabase SQL Editor에서 다음 파일을 순서대로 각각 새 쿼리로 실행한다.

`supabase/migrations/20261213022717_learning_sync.sql`

`supabase/migrations/20261213032801_scheduled_materials.sql`

또는 Supabase CLI로 대상 프로젝트를 확인한 후 해당 마이그레이션을 적용한다.
기존 테이블을 삭제하지 않는 새 테이블·함수·정책 생성 작업이며 한 트랜잭션으로 실행된다.
이미 같은 이름의 테이블이 있다면 재실행하지 말고 기존 스키마와 먼저 비교한다.

- `learning_states`: 계정마다 임시 답안과 전체 학습 이력을 원자적으로 저장.
- `save_learning_state`: revision 비교 후 저장하는 RPC. 충돌 시 `40001` 반환.
- 모든 접근에 RLS 적용. `auth.uid()`와 `user_id`가 같은 사용자만 읽기·쓰기 가능.
- 익명 접근과 루트 행 삭제 권한 없음. 함수는 `security invoker`로 RLS를 그대로 적용.
- DB 트리거로 문서 형식·점수·시간·중복 세션을 검사하고 제출 원본 변경을 방지.
- 학습 기록 단위 삭제는 앱의 확인 절차 후 문서에서 제거한다. revision은 계속 증가.

기존 데이터 설계는 정규화 초안이다. 이번 동기화는 현재 학습 상태 모델 전체를 한 번에
저장하는 JSONB snapshot 방식으로 구현했다. 여러 테이블을 순차 저장하다가 임시 답안과
제출 이력이 어긋나는 것을 피하고, 계정 단위 트랜잭션·충돌 검사를 일관되게 적용한다.
추가 마이그레이션은 기존 예시·답안을 유지하며 날짜별 자료 목록을 검증한다.
문서 크기는 5 MiB, 세션은 2,000개, 자료는 1,000일로 제한한다.
자료·답안 모두 같은 계정 snapshot과 revision으로 저장한다. 정규화 이전은 별도 작업이다.

## 3. Authentication

- Email provider와 비밀번호 로그인을 활성화한다.
- 이메일 인증은 유지한다. 가입 후 확인 메일을 따라 인증하고 로그인한다.
- Authentication → URL Configuration에서 실제 앱 주소를 Site URL로 지정하고
  `http://localhost:3000/study` 및 배포 주소의 `/study`를 허용된 Redirect URL에 추가한다.
- 프로젝트의 이메일 전송 제한 및 운영용 SMTP를 확인한다.

설정 후 개발 서버를 재시작한다. 배포 환경에는 두 공개 환경변수를 별도로 등록하고
다시 빌드해야 한다. 앱에 로그인하면 이메일과 ‘계정 저장’ 안내가 표시된다.

## 4. 사용과 동기화

- 임시 저장·전체 제출·평가·오답 상태·기록 수정/삭제는 서버 성공 응답 후 확정된다.
- 작성만 하고 저장하지 않은 내용은 다른 기기로 전송되지 않는다.
- 다른 기기에서 같은 계정으로 로그인하면 서버의 임시 답안과 제출 이력을 불러온다.
- 화면 진입, 창 포커스, 15초 간격 확인 또는 ‘최신 기록 확인’으로 갱신한다.
- 다른 기기의 버전이 더 최신이면 저장을 거절한다. 입력은 남겨두므로 복사한 뒤
  새로고침하고 최신 기록을 확인한다. 자동 병합이나 마지막 저장 덮어쓰기는 하지 않는다.
- 네트워크 오류 때 로컬 저장으로 몰래 전환하지 않는다. 실패를 표시하고 재시도한다.
- 로그아웃·계정 전환 시 이전 계정 기록은 화면에서 제거된다. 서버 기록은 보존한다.
- 기존 익명 로컬 기록은 서버에 아직 저장한 적 없는 계정에서만 확인 후 가져온다.
  로컬 원본은 자동 삭제하지 않으며 다른 계정과 자동 병합하지 않는다.

## 5. 검증 범위

```sh
npm run lint
npm run test:db
npm run test:e2e
npm run test:cloud
npm run build
```

- `test:db`: PGlite의 PostgreSQL 엔진에서 실제 마이그레이션과 역할·RLS·트리거·RPC 실행.
  Supabase Auth 서비스 자체는 포함하지 않고 `auth.uid()`와 사용자 테이블을 테스트용으로 구성.
- `test:e2e`: 연결 정보 없는 로컬 모드의 기존 학습 흐름, 데스크톱·모바일 10개 테스트.
- `test:cloud`: Supabase JS SDK를 사용하되 Auth/PostgREST 응답은 가상 서버 응답으로 대체.
  두 독립 브라우저의 복원, 로그인·로그아웃·계정 분리, 실패·충돌, 로컬 이전 및 제출 이력 검증.

실제 프로젝트에서는 마이그레이션 적용 후 별도 테스트 계정 2개로 접근 격리와
실제 이메일 인증·로그인·두 기기 복원을 추가 검증해야 한다. 가상 응답 테스트를
실서비스 연결 성공으로 간주하지 않는다. 개인 답안이나 실제 키는 테스트에 커밋하지 않는다.

## 실제 연결 검증 (2026-12-13)

별도 무료 프로젝트의 서울 리전에 마이그레이션을 적용하고 로컬 `.env.local`을 연결했다.
서버에 적용된 버전과 저장소의 마이그레이션 파일명은 일치한다. 보안 검사에서 경고가 없었다.

`npm run test:live`는 가상 API 없이 실제 Auth·PostgREST·DB를 사용한다. 별도로 준비한
임시 테스트 계정 2개의 `{id, email, password}` 객체 배열을 Git에서 제외된
`.env.live-fixtures.local` JSON 파일에서 읽는다. 파일이 없으면 테스트를 건너뛴다.
Node.js 20의 SDK 테스트 실행에는 내장 WebSocket 옵션을 npm 스크립트에서 활성화한다.
테스트 계정을 생성하거나 실제 사용자의 비밀번호를 변경하는 코드는 이 테스트에 없다.

실제 비밀번호 로그인, 두 독립 브라우저의 임시 답안·제출·피드백·재도전 복원,
익명 접근 차단, 타 계정 읽기 차단, 충돌 거절, 원본 변경 거절, 로그아웃 후 기록 숨김을 검증했다.
검증 후 임시 계정 2개와 연결된 가상 기록, 로컬 테스트 자격 증명 파일은 삭제했다.
개인 회원가입과 인증 이메일의 실제 수신은 사용자가 자신의 이메일로 확인해야 한다.

무료 공개 앱 https://coding-study-log.vercel.app 에도 공개 환경변수를 등록하고 실제 모바일
화면의 로그인·저장·복원을 검증했다. Auth Site URL과 Redirect URL 설정도 완료했고,
신규 회원의 실제 메일 수신은 개인 이메일로 별도 확인한다. 자세한 내용은 [배포 현황](deployment.md)을 참고한다.
유료 프로젝트나 유료 개발 브랜치는 생성하지 않았다.
