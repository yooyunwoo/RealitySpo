"use client";

import Link from "next/link";
import { useState } from "react";
import { SUGGESTION_MAX_LENGTH } from "@/lib/experience";

/** 카테고리 제안 접수 */
export function SuggestionForm() {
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
        body: JSON.stringify({ kind: "category", content }),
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
            기록 쓰기
          </Link>
        </div>
      </div>
    );
  }

  return (
    <form onSubmit={submit} className="space-y-5 rounded-2xl border border-line bg-card p-4 sm:p-6">
      <label className="block">
        <span className="text-sm font-medium">어떤 카테고리가 있으면 좋을까요?</span>
        <textarea
          value={content}
          onChange={(event) => setContent(event.target.value)}
          maxLength={SUGGESTION_MAX_LENGTH}
          required
          rows={4}
          placeholder="예: 육아·가족"
          className="mt-1 w-full rounded-lg border border-line bg-paper px-3 py-2"
        />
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
