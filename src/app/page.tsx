import { Heading } from "@/components/ui";
import { LearningRecords } from "@/components/learning-records";
export default function Page() {
  return (
    <>
      <Heading eyebrow="YOUR DAILY PROGRESS" title="오늘도, 한 걸음씩.">
        하루 30분의 집중을 학습 기록으로 남겨보세요.
      </Heading>
      <LearningRecords mode="home" />
    </>
  );
}
