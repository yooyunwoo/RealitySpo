"use client";

import Link from "next/link";
import { useState, useSyncExternalStore } from "react";
import { readPreparationList, readPreparationListOnServer, subscribePreparationList, writePreparationList } from "@/lib/preparation-list";

export function PreparationList() {
  const items = useSyncExternalStore(subscribePreparationList, readPreparationList, readPreparationListOnServer);
  const [text, setText] = useState("");
  const [error, setError] = useState("");

  function save(next: typeof items) {
    const ok = writePreparationList(next);
    setError(ok ? "" : "저장하지 못했어요. 브라우저 저장 공간과 설정을 확인해 주세요.");
    return ok;
  }

  return <div className="space-y-4">
    <p className="text-sm text-muted">도움이 된 경험을 담고, 준비한 일을 체크해 보세요.</p>
    <form onSubmit={(event) => { event.preventDefault(); const value = text.trim(); if (value && save([{ id: crypto.randomUUID(), text: value, done: false }, ...items])) setText(""); }} className="flex gap-2">
      <label htmlFor="new-preparation" className="sr-only">준비할 일 직접 추가</label>
      <input id="new-preparation" value={text} onChange={(event) => setText(event.target.value)} maxLength={2000} placeholder="준비할 일을 직접 적어 보세요" className="min-w-0 flex-1 rounded-lg border border-line bg-paper px-3 py-2 text-sm" />
      <button type="submit" disabled={!text.trim()} className="rounded-lg bg-ink px-4 py-2 text-sm font-medium text-paper disabled:opacity-40">추가</button>
    </form>
    {items.length === 0 ? <p className="rounded-lg border border-dashed border-line p-4 text-sm text-muted">아직 준비할 일이 없어요. <Link href="/records" className="underline underline-offset-2">공개 경험</Link>에서 도움이 된 내용을 담아 보세요.</p> :
      <ul className="divide-y divide-line rounded-lg border border-line">{items.map((item) => <li key={item.id} className="flex items-start gap-3 p-3 text-sm">
        <input type="checkbox" checked={item.done} onChange={(event) => save(items.map((entry) => entry.id === item.id ? { ...entry, done: event.target.checked } : entry))} aria-label={`${item.text} 완료`} className="mt-1" />
        <div className="min-w-0 flex-1"><p className={`whitespace-pre-wrap break-words ${item.done ? "text-muted line-through" : ""}`}>{item.text}</p>{item.sourceId && item.sourceTitle && <Link href={`/records/${encodeURIComponent(item.sourceId)}`} className="mt-1 inline-block text-xs text-muted underline underline-offset-2">출처: {item.sourceTitle}</Link>}{item.sourceLabel && <p className="mt-1 text-xs text-muted">출처: {item.sourceLabel}</p>}</div>
        <button type="button" onClick={() => save(items.filter((entry) => entry.id !== item.id))} aria-label={`${item.text} 삭제`} className="shrink-0 text-xs text-muted underline underline-offset-2">삭제</button>
      </li>)}</ul>}
    {error && <p role="alert" className="text-sm text-accent">{error}</p>}
    <p className="text-xs text-muted">준비 목록은 이 브라우저에만 저장돼요. 브라우저 데이터를 지우면 목록도 사라집니다.</p>
  </div>;
}
