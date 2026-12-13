# 데이터 설계 초안
PostgreSQL + Supabase Auth. 모든 개인 데이터는 소유자 기준 RLS 적용. 자식 테이블도 부모 소유권 검증.
## 테이블
- study_sessions: id, user_id, study_date, language, topic, concept_notes, planned_minutes, actual_minutes(nullable), status, created_at, updated_at.
- questions: id, session_id, question_type, position, prompt, input_data, requirements, example_code, example_output, expected_output, hints, answer, concepts.
- attempts: id, question_id, attempt_type(initial/retry/review), user_answer, score(nullable), max_score(nullable), feedback, created_at.
- review_notes: id, attempt_id, error_type, error_reason, corrected_code, review_status, created_at.
## 관계
세션 1:N 문제, 문제 1:N 답안, 답안 1:N 오답 기록. 외래키 및 인덱스 적용. 삭제 정책은 구현 전 확정.
## 통계
완료한 날짜의 고유 개수, 실제 기록된 시간, 평가 유형별 점수, 개념별 오답. 시간 미입력은 실제 학습 시간으로 추정하지 않는다.
## 보안
개인 학습 데이터 및 키는 공개 Git에 저장하지 않는다. 서비스 역할 키는 서버 전용. Markdown 렌더링 시 HTML 삽입 방지.

## 현재 계정 동기화 구현

이 문서의 테이블 목록은 정규화 설계 초안으로 보존한다. 현재 예시 학습은
`learning_states`의 사용자별 JSONB snapshot으로 임시 답안과 이력을 원자적으로 저장한다.
RLS, 낙관적 버전 검사, 원본 답안 보존 트리거를 적용하며 상세 스키마와 설정 방법은
[Supabase 설정 안내](supabase-setup.md)를 따른다. 정규화 테이블 이전은 후속 작업이다.
