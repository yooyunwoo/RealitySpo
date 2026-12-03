"use client";

import { useState } from "react";
import {
  COMMON_ITEM_INFO,
  DIFFICULTY_SCALE,
  WRITING_TYPE_INFO,
  formatDate,
  formatItemValue,
  type ItemValues,
  type OwnerRecord,
} from "@/lib/experience";

/** 기록 비밀번호를 받아 경험 기록을 연다. 비밀번호는 서버에 본문으로 보내고 브라우저에 저장하지 않는다. */
export function RecordViewer({ id }: { id: string }) {
  const [password, setPassword] = useState("");
  const [record, setRecord] = useState<OwnerRecord | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function open(event: React.FormEvent) {
    event.preventDefault();
    setLoading(true);
    setError(null);
    try {
      const response = await fetch(`/api/records/${encodeURIComponent(id)}/open`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ password }),
      });
      const payload = await response.json().catch(() => ({}));
      if (response.ok) setRecord(payload.record);
      else setError(payload.errors?.[0] ?? "기록을 열지 못했습니다.");
    } catch {
      setError("네트워크 오류로 기록을 열지 못했습니다.");
    } finally {
      setLoading(false);
    }
  }

  if (record) return <RecordDetail record={record} />;

  return (
    <form onSubmit={open} className="mx-auto max-w-sm space-y-4 rounded-2xl border border-line bg-card p-6">
      <div>
        <h1 className="text-xl font-bold">비공개 경험 기록</h1>
        <p className="mt-1 text-sm text-muted">작성할 때 정한 기록 비밀번호를 입력해 주세요.</p>
      </div>
      <input
        type="password"
        value={password}
        required
        autoFocus
        autoComplete="current-password"
        aria-label="기록 비밀번호"
        onChange={(event) => setPassword(event.target.value)}
        className="w-full rounded-lg border border-line bg-paper px-3 py-2"
      />
      {error && (
        <p role="alert" className="text-sm text-accent">
          {error}
        </p>
      )}
      <button
        type="submit"
        disabled={loading}
        className="w-full rounded-full bg-ink px-5 py-2.5 font-medium text-paper disabled:opacity-50"
      >
        {loading ? "여는 중…" : "열기"}
      </button>
    </form>
  );
}

function valueText(values: ItemValues | null, item: keyof ItemValues): string {
  const value = values?.[item];
  if (value === undefined) return "—";
  const text = formatItemValue(item, value);
  if (item !== "difficulty") return text;
  const description = DIFFICULTY_SCALE.find((step) => step.score === value)?.description;
  return description ? `${text} · ${description}` : text;
}

function RecordDetail({ record }: { record: OwnerRecord }) {
  const items = record.topic?.items ?? [];
  return (
    <article className="space-y-6">
      <header className="space-y-3">
        <p className="text-sm text-muted">{record.category.name}</p>
        <h1 className="text-2xl font-bold">{record.topic?.name ?? "기타"}</h1>
        <div className="flex flex-wrap gap-2 text-sm">
          <span className="rounded-full bg-ink px-3 py-1 text-paper">{WRITING_TYPE_INFO[record.writingType].label}</span>
          <span className="rounded-full border border-line px-3 py-1">{record.isPublic ? "공개" : "비공개"}</span>
          {record.tags.map((tag) => (
            <span key={tag.valueId} className="rounded-full border border-line px-3 py-1 text-muted">
              {tag.groupName}: {tag.valueName}
            </span>
          ))}
        </div>
        <p className="text-xs text-muted">작성일 {formatDate(record.createdAt)}</p>
      </header>

      <div className="overflow-hidden rounded-2xl border border-line bg-card">
        <table className="w-full text-left text-sm">
          <thead className="border-b border-line">
            <tr>
              <th className="px-4 py-3 font-medium text-muted">항목</th>
              <th className="px-4 py-3 font-medium text-expect">사전 예상</th>
              <th className="px-4 py-3 font-medium text-accent">현실</th>
            </tr>
          </thead>
          <tbody>
            {items.map((item) => (
              <tr key={item} className="border-b border-line last:border-0">
                <th className="px-4 py-3 font-medium">{COMMON_ITEM_INFO[item].label}</th>
                <td className="px-4 py-3">{valueText(record.expectation, item)}</td>
                <td className="px-4 py-3">{record.reality ? valueText(record.reality, item) : "—"}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {!record.reality && (
        <p className="rounded-lg bg-expect-soft px-4 py-3 text-sm text-expect">
          아직 현실을 추가하지 않은 진행 중 기록입니다. 본인만 볼 수 있습니다.
        </p>
      )}

      {record.retryAdvice && (
        <section className="rounded-2xl border border-line bg-card p-6">
          <h2 className="mb-2 font-bold">다시 한다면?</h2>
          <p className="whitespace-pre-wrap">{record.retryAdvice}</p>
        </section>
      )}
    </article>
  );
}
