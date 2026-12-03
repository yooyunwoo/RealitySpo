"use client";

import Link from "next/link";
import { useState, useSyncExternalStore } from "react";
import { WRITING_TYPE_INFO, formatDate } from "@/lib/experience";
import {
  forgetRecord,
  readRecentRecords,
  readRecentRecordsOnServer,
  subscribeRecentRecords,
} from "@/lib/recent-records";

/** 이 브라우저에서 작성한 경험 기록 목록 */
export function RecentRecords() {
  const records = useSyncExternalStore(subscribeRecentRecords, readRecentRecords, readRecentRecordsOnServer);
  const [confirming, setConfirming] = useState<string | null>(null);
  if (records.length === 0) {
    return <p className="text-sm text-muted">아직 이 브라우저에서 작성한 기록이 없습니다.</p>;
  }

  return (
    <div className="space-y-2">
      <ul className="divide-y divide-line rounded-lg border border-line">
        {records.map((record) => (
          <li key={record.id} className="flex items-center gap-2 px-3 py-2 text-sm">
            <Link href={`/records/${record.id}`} className="min-w-0 flex-1 hover:underline">
              <span className="block truncate font-medium">{record.topicName}</span>
              <span className="block text-xs text-muted">
                {WRITING_TYPE_INFO[record.writingType]?.label ?? ""} · {formatDate(record.createdAt)}
              </span>
            </Link>
            {confirming === record.id ? (
              <span className="flex shrink-0 items-center gap-1 text-xs">
                <button
                  type="button"
                  onClick={() => {
                    forgetRecord(record.id);
                    setConfirming(null);
                  }}
                  className="rounded px-2 py-1 font-medium text-accent hover:bg-accent-soft"
                >
                  빼기
                </button>
                <button type="button" onClick={() => setConfirming(null)} className="rounded px-2 py-1 text-muted hover:bg-paper">
                  취소
                </button>
              </span>
            ) : (
              <button
                type="button"
                onClick={() => setConfirming(record.id)}
                aria-label={`${record.topicName} 기록을 목록에서 빼기`}
                className="shrink-0 rounded px-2 py-1 text-xs text-muted hover:bg-paper"
              >
                목록에서 빼기
              </button>
            )}
          </li>
        ))}
      </ul>
      {confirming && (
        <p role="alert" className="text-xs text-accent">
          목록에서 빼면 이 브라우저에서도 그 기록을 다시 고치거나 지울 수 없습니다. 기록 자체는 지워지지 않습니다.
        </p>
      )}
      <p className="text-xs text-muted">
        목록은 이 브라우저에만 있습니다. 브라우저 데이터를 지우면 목록과 함께 기록을 고칠 수 있는 권한도 사라집니다.
      </p>
    </div>
  );
}
