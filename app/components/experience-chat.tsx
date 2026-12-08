"use client";

import { useState } from "react";
import Link from "next/link";

type Answer = { mode: "search" | "answer"; matches: { id: string; title: string; category: string; subcategory: string | null; preview: string | null }[]; points: { text: string; count: number }[]; sampleCount: number; exampleCount: number; context?: { categoryId: string; subcategories: string[] }[] };
type Exchange = { question: string; answer: Answer };
const suggestions = ["취업 경험 찾아줘", "팀플에서 어떤 점이 어려웠나요?", "자격증 공부에 도움이 된 방법은?"];

export function ExperienceChat() {
  const [open, setOpen] = useState(false);
  const [question, setQuestion] = useState("");
  const [messages, setMessages] = useState<Exchange[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  async function ask(value: string) {
    const text = value.trim();
    if (!text || loading) return;
    setLoading(true);
    setError("");
    try {
      const response = await fetch("/api/experience-chat", {
        method: "POST", headers: { "content-type": "application/json" },
        body: JSON.stringify({
          question: text,
          previousTurns: messages.slice(-3).map((message) => ({
            question: message.question,
            answer: message.answer.mode === "search"
              ? message.answer.matches.slice(0, 3).map((match) => match.title).join(" / ")
              : message.answer.points.slice(0, 3).map((point) => point.text).join(" / "),
          })),
          previousContext: messages.at(-1)?.answer.context,
        }),
      });
      if (!response.ok) throw new Error("질문 실패");
      const answer: Answer = await response.json();
      setMessages((previous) => [...previous, { question: text, answer }]);
      setQuestion("");
    } catch {
      setError("답변을 불러오지 못했어요. 잠시 후 다시 시도해 주세요.");
    } finally { setLoading(false); }
  }

  return <div className="fixed bottom-4 right-4 z-50 sm:bottom-6 sm:right-6">
    {open ? <section aria-label="경험에 질문하기" className="flex h-[min(38rem,75dvh)] w-[min(23rem,calc(100vw-2rem))] flex-col overflow-hidden rounded-2xl border border-line bg-card shadow-xl">
      <header className="flex items-center justify-between border-b border-line px-4 py-3">
        <div><h2 className="font-bold">경험에 질문하기</h2><p className="text-xs text-muted">공개된 경험 기록을 바탕으로 답해요</p></div>
        <div className="flex shrink-0 items-center gap-1">
          <button type="button" onClick={() => { setMessages([]); setQuestion(""); setError(""); }} disabled={loading || (messages.length === 0 && !question && !error)} className="rounded-lg px-2 py-2 text-xs text-muted hover:bg-paper hover:text-ink disabled:opacity-40">대화 지우기</button>
          <button type="button" onClick={() => setOpen(false)} aria-label="질문창 닫기" className="rounded-full px-3 py-2 text-xl leading-none hover:bg-paper">×</button>
        </div>
      </header>
      <div className="flex-1 space-y-4 overflow-y-auto p-4" aria-live="polite">
        <p className="text-sm leading-relaxed">궁금한 경험을 물어보세요. 기록에서 도움이 될 만한 이야기를 찾아드릴게요.</p>
        <p className="text-xs text-muted">최근 공개 기록 100건 중 관련 기록 최대 20건을 살펴봐요. 오래된 기록이나 일부 내용은 빠질 수 있어요.</p>
        {messages.length === 0 && <div className="flex flex-wrap gap-2">{suggestions.map((item) => <button key={item} type="button" onClick={() => ask(item)} disabled={loading} className="rounded-full border border-line px-3 py-2 text-left text-xs hover:border-ink disabled:opacity-50">{item}</button>)}</div>}
        {messages.map(({ question: asked, answer }, index) => <div key={`${index}-${asked}`} className="space-y-3">
          <p className="ml-8 rounded-2xl rounded-br-sm bg-ink px-4 py-3 text-sm text-paper">{asked}</p>
          <div className="mr-4 space-y-3 rounded-2xl rounded-bl-sm bg-paper p-4 text-sm leading-relaxed">
            {answer.mode === "search" && answer.matches.length > 0 ? <><p>관련 공개 경험 {answer.matches.length}건을 찾았어요.</p><ul className="space-y-2">{answer.matches.map((record) => <li key={record.id}><Link href={`/records/${record.id}`} onClick={() => setOpen(false)} className="block rounded-lg border border-line bg-card px-3 py-2 hover:border-ink"><span className="block font-semibold underline underline-offset-2">{record.title}</span><span className="text-xs text-muted">{record.category}{record.subcategory && ` · ${record.subcategory}`}</span>{record.preview && <span className="mt-1 block line-clamp-2 text-xs leading-relaxed text-muted">{record.preview}</span>}</Link></li>)}</ul>{answer.exampleCount > 0 && <p className="text-xs text-muted">가상 예시 {answer.exampleCount}건이 포함되어 있어요.</p>}</> : answer.points.length ? <><p>관련 공개 기록 {answer.sampleCount}건에서 이런 이야기를 찾았어요.</p><ul className="space-y-2">{answer.points.map((point, i) => <li key={i}><span className="font-semibold">{point.count}건</span> · {point.text}</li>)}</ul>{answer.sampleCount < 3 && <p className="text-xs text-muted">관련 기록이 적어 다른 경험과 차이가 있을 수 있어요.</p>}{answer.exampleCount > 0 && <p className="text-xs text-muted">가상 예시 {answer.exampleCount}건이 포함되어 있어요.</p>}</> : <p>질문과 관련된 공개 경험을 찾지 못했어요. 다른 말로 질문하거나 나중에 다시 확인해 주세요.</p>}
          </div>
        </div>)}
        {loading && <p className="text-sm text-muted" role="status">관련 경험을 살펴보고 있어요…</p>}
        {error && <p className="text-sm text-accent" role="alert">{error}</p>}
      </div>
      <form onSubmit={(event) => { event.preventDefault(); void ask(question); }} className="flex gap-2 border-t border-line p-3">
        <label className="sr-only" htmlFor="experience-question">경험에 대해 질문하기</label>
        <input id="experience-question" value={question} onChange={(event) => setQuestion(event.target.value)} maxLength={300} placeholder="궁금한 경험을 물어보세요" className="min-w-0 flex-1 rounded-xl border border-line bg-paper px-3 py-2 text-sm" />
        <button type="submit" disabled={loading || !question.trim()} className="rounded-xl bg-accent px-4 py-2 text-sm font-medium text-white disabled:opacity-50">질문</button>
      </form>
    </section> : <button type="button" onClick={() => setOpen(true)} className="experience-chat-float rounded-full bg-accent px-5 py-3 text-sm font-bold text-white shadow-lg hover:opacity-90 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-accent">경험에 질문하기 ✦</button>}
  </div>;
}
