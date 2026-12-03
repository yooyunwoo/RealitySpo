import type { Metadata } from "next";
import { SuggestionForm } from "./suggestion-form";

export const metadata: Metadata = { title: "제안하기 · 현실스포" };

export default function SuggestPage() {
  return (
    <div className="space-y-8">
      <header className="space-y-2">
        <h1 className="text-2xl font-bold">목록에 없는 경험 제안하기</h1>
        <p className="text-muted">
          기록하고 싶은 경험 카테고리, 세부 주제, 비교에 필요한 조건 태그가 없다면 알려 주세요. 운영자가 검토해 받아들이면
          목록에 추가됩니다. 그 전에도 카테고리의 기타로 경험을 기록할 수 있습니다.
        </p>
      </header>
      <SuggestionForm />
    </div>
  );
}
