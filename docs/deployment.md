# 무료 공개 배포

- 주소: https://coding-study-log.vercel.app
- 환경: Vercel Production, Hobby 무료 플랜, 기본 2-core 빌드 머신
- 배포 소스: `feature/initial-study-ui`, `6135bca6b592dde9c768f76a729e656a4c7764b0`
- 배포 ID: `dpl_4EJe3h1dzoLWtQM3jtRcVJ2vc1kH`
- GitHub `main`은 수정하거나 병합하지 않았다.

기본 Vercel 도메인과 기존 무료 Supabase 프로젝트를 사용한다. 유료 플랜, 도메인,
Turbo 빌드, 유료 개발 브랜치는 추가하지 않았다. 무료 플랜의 제공량 한도는 적용된다.

## 배포 방식

이 프로젝트는 현재 Git 자동 배포가 연결되지 않은 수동 배포다. `main` 푸시를
배포 조건으로 삼지 않는다. feature 브랜치의 검증된 소스를 아래와 같이 올린다.

```sh
npx vercel@69.1.0 --scope sunyoungs-projects-c61fca90 deploy --project coding-study-log --prod
```

Supabase 공개 연결 정보는 Vercel 환경변수에 등록했다. `.env.local`, 실제 테스트
자격 증명, 테스트 산출물은 `.vercelignore`로 업로드에서 제외한다. 앱의 로그인 화면은
공개하며 개인 기록 접근은 Supabase Auth 및 RLS로 제한한다.

## 외부 접속 검증

다섯 경로 `/`, `/study`, `/archive`, `/mistakes`, `/growth`에서 HTTP 200을 확인했다.
공개 주소를 모바일 화면으로 열어 실제 비밀번호 로그인, 답안 저장, 두 독립 브라우저의
제출·피드백·재도전 복원, 계정 격리 및 원본 변경 거절을 검증했다.
검증용 계정과 가상 기록은 테스트 후 삭제했다.

```powershell
$env:LIVE_BASE_URL='https://coding-study-log.vercel.app'
$env:LIVE_MOBILE='1'
npm run test:live
```

실제 테스트 계정 파일이 별도로 준비된 경우에만 실행하며, 공개 API 응답을 가로채지 않는다.

## 회원가입 인증 메일 복귀 주소 (설정 완료)

Supabase → Authentication → URL Configuration에서 다음 값을 저장하고 확인했다.

- Site URL: `https://coding-study-log.vercel.app`
- Redirect URL: `https://coding-study-log.vercel.app/study`
- 로컬 개발용 Redirect URL: `http://localhost:3000/study`

대시보드에서 Site URL 저장 완료와 Redirect URL 2개가 등록된 상태를 확인했다.
앱의 회원가입 요청도 `window.location.origin + '/study'`를 전달하므로, 배포 앱에서
새로 요청한 인증 메일은 배포된 학습 화면으로 돌아오도록 구성됐다.
설정 확인을 위해 개인 이메일을 전송하거나 읽지는 않았다. 새 회원의 실제 메일 수신은 별도 확인이 필요하다.
