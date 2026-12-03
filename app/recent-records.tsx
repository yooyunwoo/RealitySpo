"use client";

import Link from "next/link";
import { useSyncExternalStore } from "react";
import { WRITING_TYPE_INFO, formatDate } from "@/lib/experience";
import {
  forgetRecord,
  readRecentRecords,
  readRecentRecordsOnServer,
  subscribeRecentRecords,
} from "@/lib/recent-records";

/** 이 브라우저에서 작성하거나 연 경험 기록 목록 */
export function RecentRecords() {
  const records = useSyncExternalStore(subscribeRecentRecords, readRecentRecords, readRecentRecordsOnServer);
  if (records.length === 0) return null;

  return (
    <div className="space-y-2">
      <p className="text-sm font-medium">이 브라우저의 최근 내 기록</p>
      <ul className="divide-y divide-line rounded-lg border border-line">
        {records.map((record) => (
          <li key={record.id} className="flex items-center gap-2 px-3 py-2 text-sm">
            <Link href={`/records/${record.id}`} className="min-w-0 flex-1 hover:underline">
              <span className="block truncate font-medium">{record.topicName}</span>
              <span className="block text-xs text-muted">
                {WRITING_TYPE_INFO[record.writingType]?.label ?? ""} · {formatDate(record.createdAt)}
              </span>
            </Link>
            <button
              type="button"
              onClick={() => forgetRecord(record.id)}
              aria-label={`${record.topicName} 기록을 목록에서 빼기`}
              className="rounded px-2 py-1 text-xs text-muted hover:bg-paper"
            >
              목록에서 빼기
            </button>
          </li>
        ))}
      </ul>
      <p className="text-xs text-muted">목록은 이 브라우저에만 있습니다. 다른 기기에서는 고유 주소로 여세요.</p>
    </div>
  );
}
