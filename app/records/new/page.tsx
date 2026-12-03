import type { Metadata } from "next";
import { Suspense } from "react";
import { connection } from "next/server";
import { getCatalog } from "@/lib/catalog";
import { RecordForm } from "./record-form";

export const metadata: Metadata = { title: "경험 기록 쓰기 · 현실스포" };

async function FormWithCatalog() {
  await connection();
  const categories = await getCatalog();
  return <RecordForm categories={categories} />;
}

export default function NewRecordPage() {
  return (
    <div className="space-y-8">
      <header className="space-y-2">
        <h1 className="text-2xl font-bold">경험 기록 쓰기</h1>
        <p className="text-muted">
          작성한 기록은 기본적으로 비공개이며, 작성한 이 브라우저에서만 열고 고칠 수 있습니다.
        </p>
      </header>
      <Suspense fallback={<p className="text-muted">세부 주제를 불러오는 중…</p>}>
        <FormWithCatalog />
      </Suspense>
    </div>
  );
}
