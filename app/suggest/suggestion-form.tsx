"use client";

import Link from "next/link";
import { useState } from "react";
import { SUGGESTION_KINDS, SUGGESTION_MAX_LENGTH, type SuggestionKind } from "@/lib/experience";

const PLACEHOLDER: Record<SuggestionKind, string> = {
  category: "예: 육아·가족 — 첫 아이 돌잔치 준비처럼 가족 행사를 기록하고 싶어요.",
  topic: "예: 주거·독립 › 첫 자취방 구하기",
  tag: "예: 첫 바이브 코딩 웹앱 프로젝트에 '주로 쓴 AI 도구' 조건이 있으면 좋겠어요.",
};

/** 제안 접수. 로그인 없이 종류와 내용만 받는다. */
export function SuggestionForm() {
  const [kind, setKind] = useState<SuggestionKind>("topic");
  const [content, setContent] = useState("");
  const [busy, setBusy] = useState(false);
  const [errors, setErrors] = useState<string[]>([]);
  const [done, setDone] = useState(false);

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    setBusy(true);
    setErrors([]);
    try {
      const response = await fetch("/api/suggestions", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ kind, content }),
      });
      if (response.ok) {
        setDone(true);
        return;
      }
      const payload = await response.json().catch(() => ({}));
      setErrors(payload.errors ?? ["제안을 접수하지 못했습니다."]);
    } catch {
      setErrors(["네트워크 오류로 제안을 접수하지 못했습니다."]);
    } finally {
      setBusy(false);
    }
  }

  if (done) {
    return (
      <div role="status" className="space-y-4 rounded-2xl border border-line bg-card p-4 sm:p-6">
        <h2 className="font-bold">제안을 접수했습니다</h2>
        <p className="text-sm text-muted">운영자가 검토해 받아들이면 목록에 추가됩니다. 고맙습니다.</p>
        <div className="flex flex-wrap gap-3">
          <button
            type="button"
            onClick={() => {
              setContent("");
              setDone(false);
            }}
            className="rounded-full border border-ink px-5 py-2 text-sm font-medium hover:bg-ink hover:text-paper"
          >
            하나 더 제안하기
          </button>
          <Link href="/records/new" className="rounded-full bg-accent px-5 py-2 text-sm font-medium text-white">
            기타로 기록 쓰기
          </Link>
        </div>
      </div>
    );
  }

  return (
    <form onSubmit={submit} className="space-y-5 rounded-2xl border border-line bg-card p-4 sm:p-6">
      <fieldset>
        <legend className="text-sm font-medium">무엇을 제안하나요?</legend>
        <div className="mt-2 flex flex-wrap gap-2">
          {SUGGESTION_KINDS.map((option) => {
            const checked = kind === option.id;
            return (
              <label
                key={option.id}
                className={`cursor-pointer rounded-full border px-4 py-1.5 text-sm ${checked ? "border-ink bg-ink text-paper" : "border-line"}`}
              >
                <input
                  type="radio"
                  name="suggestion-kind"
                  checked={checked}
                  onChange={() => setKind(option.id)}
                  className="sr-only"
                />
                {option.label}
              </label>
            );
          })}
        </div>
      </fieldset>
      <label className="block">
        <span className="text-sm font-medium">내용</span>
        <textarea
          value={content}
          onChange={(event) => setContent(event.target.value)}
          maxLength={SUGGESTION_MAX_LENGTH}
          required
          rows={4}
          placeholder={PLACEHOLDER[kind]}
          className="mt-1 w-full rounded-lg border border-line bg-paper px-3 py-2"
        />
        <span className="mt-1 block text-xs text-muted">개인정보는 적지 마세요.</span>
      </label>
      {errors.length > 0 && (
        <ul role="alert" className="space-y-1 rounded-lg border border-accent bg-accent-soft px-4 py-3 text-sm text-accent">
          {errors.map((error) => (
            <li key={error}>{error}</li>
          ))}
        </ul>
      )}
      <button
        type="submit"
        disabled={busy}
        className="rounded-full bg-accent px-5 py-2.5 font-medium text-white hover:opacity-90 disabled:opacity-50"
      >
        {busy ? "보내는 중…" : "제안 보내기"}
      </button>
    </form>
  );
}
