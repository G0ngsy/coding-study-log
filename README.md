# Coding Study Log

개인 맞춤 코딩 학습 웹앱 (서비스명 미정).

V1: 매일 30분 학습 기록, 아카이브, 오답 노트, 검색, 기본 통계 및 반응형 UI.

- [V1 기획서](docs/v1-plan.md)
- [디자인 가이드](docs/design-guide.md)
- [데이터 설계](docs/database.md)
- [로드맵](docs/roadmap.md)
- [개발 지침](AGENTS.md)

현재 기획 단계입니다. 개인 답안 및 비밀 키는 Git에 저장하지 않습니다.

## 초기 UI 실행

Next.js App Router + TypeScript + Tailwind CSS로 초기 UI를 구성했습니다.
기획 문서의 전체 V1 기능은 후속 구현 대상입니다.

```sh
npm ci
npm run dev
```

Node.js 20.9 이상이 필요합니다. 브라우저에서 http://localhost:3000 을 엽니다.

```sh
npm run lint
npm run build
npm start
```

- `/`: 대시보드, 활동 히트맵, 최근 기록
- `/study`: 개념·문제·답안 입력·임시 답안 이력, 모바일 영역 탭
- `/archive`: 제목·날짜·개념 검색, 언어 필터, 기록 펼치기
- `/mistakes`: 가상 최초 답안과 수정 코드 비교, 복습 상태
- `/growth`: 기록 시간, 개념별 복습, 평가 유형별 점수

모든 초기 데이터는 `src/lib/demo.ts`의 가상 데이터입니다. 실제 개인 답안으로
교체하여 커밋하지 마세요. 입력과 상태 변경은 화면의 메모리에만 남으며 이동하거나
새로고침하면 사라집니다. 브라우저 저장소 및 서버에는 저장하지 않습니다.
로그인, Supabase, 영구 저장, CRUD, 코드 실행 및 AI 자동 채점은 연결하지 않았습니다.
정답 제출·채점을 흉내 내지 않으며, 오답 화면은 이미 피드백된 가상 기록입니다.

폰트는 Pretendard / JetBrains Mono가 설치되어 있으면 사용하고 시스템 폰트로
대체합니다. 외부 폰트 다운로드 없이 빌드할 수 있습니다.
