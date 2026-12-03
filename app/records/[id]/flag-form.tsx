"use client";

import { useState } from "react";
import { FLAG_DETAIL_MAX_LENGTH, FLAG_REASONS, type FlagReason } from "@/lib/experience";

/** 공개 기록 신고. 로그인 없이 접수하며, 접수만으로는 기록이 숨겨지지 않는다. */
export function FlagForm({ recordId }: { recordId: string }) {
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState<FlagReason | null>(null);
  const [detail, setDetail] = useState("");
  const [busy, setBusy] = useState(false);
  const [errors, setErrors] = useState<string[]>([]);
  const [done, setDone] = useState(false);

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    if (!reason) {
      setErrors(["신고 사유를 골라 주세요."]);
      return;
    }
    setBusy(true);
    setErrors([]);
    try {
      const response = await fetch(`/api/records/${encodeURIComponent(recordId)}/flags`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ reason, detail: detail.trim() || null }),
      });
      if (response.ok) {
        setDone(true);
        return;
      }
      const payload = await response.json().catch(() => ({}));
      setErrors(payload.errors ?? ["신고를 접수하지 못했습니다."]);
    } catch {
      setErrors(["네트워크 오류로 신고를 접수하지 못했습니다."]);
    } finally {
      setBusy(false);
    }
  }

  if (done) {
    return (
      <p role="status" className="rounded-lg bg-card px-4 py-3 text-sm text-muted">
        신고가 접수되었습니다. 운영자가 확인한 뒤 숨기거나 삭제합니다. 신고만으로 기록이 바로 숨겨지지는 않습니다.
      </p>
    );
  }

  if (!open) {
    return (
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="text-sm text-muted underline underline-offset-4 hover:text-ink"
      >
        이 기록 신고하기
      </button>
    );
  }

  return (
    <form onSubmit={submit} className="space-y-4 rounded-2xl border border-line bg-card p-4 sm:p-5">
      <div>
        <h2 className="font-bold">이 기록 신고하기</h2>
        <p className="mt-1 text-sm text-muted">
          운영자가 확인한 뒤 숨기거나 삭제합니다. 신고만으로는 기록이 숨겨지지 않습니다.
        </p>
      </div>
      <fieldset className="space-y-2">
        <legend className="mb-2 text-sm font-medium">신고 사유</legend>
        {FLAG_REASONS.map((option) => (
          <label key={option.id} className="flex items-center gap-2 text-sm">
            <input
              type="radio"
              name="flag-reason"
              value={option.id}
              checked={reason === option.id}
              onChange={() => setReason(option.id)}
              className="accent-accent"
            />
            {option.label}
          </label>
        ))}
      </fieldset>
      <label className="block space-y-1">
        <span className="text-sm font-medium">자세한 내용 (선택)</span>
        <textarea
          value={detail}
          onChange={(event) => setDetail(event.target.value)}
          maxLength={FLAG_DETAIL_MAX_LENGTH}
          rows={3}
          placeholder="운영자가 확인할 때 참고할 내용을 적어 주세요. 내 개인정보는 적지 마세요."
          className="w-full rounded-lg border border-line bg-paper px-3 py-2 text-sm"
        />
      </label>
      {errors.length > 0 && (
        <ul role="alert" className="space-y-1 rounded-lg border border-accent bg-accent-soft px-4 py-3 text-sm text-accent">
          {errors.map((error) => (
            <li key={error}>{error}</li>
          ))}
        </ul>
      )}
      <div className="flex gap-2">
        <button
          type="submit"
          disabled={busy}
          className="rounded-full bg-ink px-5 py-2 text-sm font-medium text-paper disabled:opacity-50"
        >
          신고 접수
        </button>
        <button
          type="button"
          onClick={() => setOpen(false)}
          className="rounded-full px-4 py-2 text-sm text-muted hover:bg-paper"
        >
          취소
        </button>
      </div>
    </form>
  );
}
