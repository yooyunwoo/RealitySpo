import type { Metadata } from "next";
import { Suspense } from "react";
import { RecordViewer } from "./record-viewer";

export const metadata: Metadata = { title: "경험 기록 · 현실스포" };

async function Viewer({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <RecordViewer id={id} />;
}

export default function RecordPage({ params }: PageProps<"/records/[id]">) {
  return (
    <Suspense fallback={<p className="text-muted">불러오는 중…</p>}>
      <Viewer params={params} />
    </Suspense>
  );
}
