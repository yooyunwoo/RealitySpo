import type { Metadata } from "next";
import { SuggestionForm } from "./suggestion-form";

export const metadata: Metadata = { title: "제안하기 · 현실스포" };

export default function SuggestPage() {
  return (
    <div className="space-y-8">
      <h1 className="text-2xl font-bold">카테고리 제안하기</h1>
      <SuggestionForm />
    </div>
  );
}
