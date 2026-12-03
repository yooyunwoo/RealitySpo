"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

/** 고유 주소(전체 주소 또는 식별자)를 받아 기록 화면으로 이동한다. */
export function OpenRecordForm() {
  const router = useRouter();
  const [address, setAddress] = useState("");
  const [error, setError] = useState<string | null>(null);

  function submit(event: React.FormEvent) {
    event.preventDefault();
    const match = address.trim().match(/(?:\/records\/)?([A-Za-z0-9_-]{16,})\/?$/);
    if (!match) {
      setError("고유 주소를 확인해 주세요.");
      return;
    }
    router.push(`/records/${match[1]}`);
  }

  return (
    <form onSubmit={submit} className="space-y-2">
      <input
        value={address}
        onChange={(event) => {
          setAddress(event.target.value);
          setError(null);
        }}
        placeholder="https://…/records/…"
        aria-label="고유 주소"
        className="w-full rounded-lg border border-line bg-paper px-3 py-2 text-sm"
      />
      {error && <p className="text-sm text-accent">{error}</p>}
      <button
        type="submit"
        className="w-full rounded-lg border border-ink px-3 py-2 text-sm font-medium hover:bg-ink hover:text-paper"
      >
        열기
      </button>
    </form>
  );
}
