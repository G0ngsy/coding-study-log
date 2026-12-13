import { Heading } from "@/components/ui";
import { LearningRecords } from "@/components/learning-records";
export default function Page() {
  return (
    <>
      <Heading eyebrow="LEARNING ARCHIVE" title="배운 것을, 나의 언어로.">
        제출한 답안과 피드백을 날짜와 개념으로 찾아보세요.
      </Heading>
      <LearningRecords mode="archive" />
    </>
  );
}
