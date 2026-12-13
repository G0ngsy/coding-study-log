import { Heading } from "@/components/ui";
import { LearningRecords } from "@/components/learning-records";
export default function Page() {
  return (
    <>
      <Heading eyebrow="A CHANCE TO GROW" title="틀린 만큼, 더 단단하게.">
        수동 평가에서 남긴 오답과 수정 내용을 복습하세요.
      </Heading>
      <LearningRecords mode="mistakes" />
    </>
  );
}
