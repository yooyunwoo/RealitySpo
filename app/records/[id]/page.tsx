import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { connection } from "next/server";
import { getPublicRecord } from "@/lib/records";
import { RecordViewer } from "./record-viewer";

export const metadata: Metadata = { title: "경험 기록 · 현실스포" };

async function Viewer({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  await connection();
  // 공개 기록이면 서버에서 바로 그린다. 작성한 브라우저라면 RecordViewer가 소유 키로 다시 열어 관리 화면을 보여 준다.
  const result = await getPublicRecord(id);
  if (result.kind === "not-found") {
    return (
      <div className="mx-auto max-w-sm space-y-3 rounded-2xl border border-line bg-card p-4 sm:p-6 text-center">
        <h1 className="text-xl font-bold">경험 기록을 찾을 수 없습니다</h1>
        <p className="text-sm text-muted">고유 주소를 확인해 주세요. 작성자가 삭제한 기록일 수도 있습니다.</p>
        <Link href="/" className="inline-block rounded-full bg-ink px-5 py-2.5 font-medium text-paper">
          처음으로
        </Link>
      </div>
    );
  }
  return <RecordViewer id={id} publicRecord={result.kind === "found" ? result.record : null} />;
}

export default function RecordPage({ params }: PageProps<"/records/[id]">) {
  return (
    <Suspense fallback={<p className="text-muted">불러오는 중…</p>}>
      <Viewer params={params} />
    </Suspense>
  );
}
