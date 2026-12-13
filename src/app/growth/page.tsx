import { Heading } from "@/components/ui";
import { LearningRecords } from "@/components/learning-records";
export default function Page() {
  return (
    <>
      <Heading eyebrow="YOUR GROWTH STORY" title="숫자 너머의 꾸준함.">
        실제 제출 기록과 직접 입력한 평가를 돌아보세요.
      </Heading>
      <LearningRecords mode="growth" />
    </>
  );
}
