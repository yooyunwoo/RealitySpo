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
      <h1 className="text-2xl font-bold">경험 기록 쓰기</h1>
      <Suspense fallback={<p className="text-muted">불러오는 중…</p>}>
        <FormWithCatalog />
      </Suspense>
    </div>
  );
}
