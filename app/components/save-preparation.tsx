"use client";

import Link from "next/link";
import { useState } from "react";
import { readPreparationList, writePreparationList } from "@/lib/preparation-list";

export function SavePreparation({ text, sourceId, sourceTitle }: { text: string; sourceId: string; sourceTitle: string }) {
  const [editing, setEditing] = useState(false);
  const [value, setValue] = useState(text);
  const [message, setMessage] = useState("");

  function save(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const cleaned = value.trim();
    if (!cleaned) return;
    const ok = writePreparationList([{ id: crypto.randomUUID(), text: cleaned, done: false, sourceId, sourceTitle }, ...readPreparationList()]);
    if (ok) { setEditing(false); setMessage("준비 목록에 담았어요."); }
    else setMessage("저장하지 못했어요. 브라우저 저장 공간과 설정을 확인해 주세요.");
  }

  return <div className="mt-2 text-sm">
    {editing ? <form onSubmit={save} className="space-y-2 rounded-xl border border-line bg-paper p-3">
      <label className="block font-medium">준비할 내용
        <textarea value={value} onChange={(event) => setValue(event.target.value)} maxLength={2000} rows={3} className="mt-2 w-full rounded-lg border border-line bg-card px-3 py-2 font-normal" />
      </label>
      <p className="text-xs text-muted">필요한 행동으로 자유롭게 고쳐 담아 보세요.</p>
      <div className="flex gap-2"><button type="submit" disabled={!value.trim()} className="rounded-lg bg-accent px-3 py-2 font-medium text-white disabled:opacity-50">담기</button><button type="button" onClick={() => setEditing(false)} className="rounded-lg px-3 py-2 text-muted">취소</button></div>
    </form> : <button type="button" onClick={() => { setValue(text); setMessage(""); setEditing(true); }} className="font-medium text-accent underline underline-offset-4">+ 준비 목록에 담기</button>}
    {message && <p role="status" className="mt-2 text-xs text-muted">{message} {message.startsWith("준비 목록에 담았") && <Link href="/#preparation" className="underline underline-offset-2">목록 보기</Link>}</p>}
  </div>;
}
