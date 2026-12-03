import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { PublicRecordView } from "@/app/components/record-parts";
import { getCatalog } from "@/lib/catalog";
import { CategoryReport, CategoryReportLoading } from "./category-report";
import { countPublicOtherRecords, listPublicOtherRecords } from "@/lib/records";

export const metadata: Metadata = { title: "다른 사람들의 현실 · 현실스포" };

function chipClass(active: boolean): string {
  return `rounded-full border px-3 py-1.5 text-sm ${active ? "border-ink bg-ink text-paper" : "border-line hover:border-ink"}`;
}

async function CategoryRecords({ searchParams }: { searchParams: PageProps<"/records">["searchParams"] }) {
  const params = await searchParams;
  const requested = Array.isArray(params.categoryId) ? params.categoryId[0] : params.categoryId;
  const categories = await getCatalog();
  // 없는 카테고리면 전체를 보여 준다.
  const category = categories.find((candidate) => candidate.id === requested) ?? null;

  const [records, counts] = await Promise.all([
    listPublicOtherRecords(category?.id ?? null),
    countPublicOtherRecords(),
  ]);
  const total = [...counts.values()].reduce((sum, count) => sum + count, 0);

  return (
    <div className="space-y-8">
      <nav aria-label="경험 카테고리" className="flex flex-wrap gap-2">
        <Link href="/records" scroll={false} aria-current={category ? undefined : "page"} className={chipClass(!category)}>
          전체 {total}
        </Link>
        {categories.map((candidate) => (
          <Link
            key={candidate.id}
            href={`/records?categoryId=${encodeURIComponent(candidate.id)}`}
            scroll={false}
            aria-current={category?.id === candidate.id ? "page" : undefined}
            className={chipClass(category?.id === candidate.id)}
          >
            {candidate.name} {counts.get(candidate.id) ?? 0}
          </Link>
        ))}
      </nav>

      {category && (
        <Suspense key={category.id} fallback={<CategoryReportLoading />}>
          <CategoryReport category={category} />
        </Suspense>
      )}

      {records.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-line p-8 text-center text-muted">
          <p>아직 공개된 기록이 없습니다.</p>
          <Link href="/records/new" className="mt-4 inline-block rounded-full bg-accent px-5 py-2 text-sm font-medium text-white">
            경험 기록 쓰기
          </Link>
        </div>
      ) : (
        <ul className="space-y-6">
          {records.map((record) => (
            <li key={record.id} className="rounded-2xl border border-line bg-paper p-4 sm:p-5">
              <PublicRecordView record={record} compact />
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

export default function PublicRecordsPage({ searchParams }: PageProps<"/records">) {
  return (
    <div className="space-y-8">
      <h1 className="text-2xl font-bold">다른 사람들의 현실</h1>
      <Suspense fallback={<p className="text-muted">불러오는 중…</p>}>
        <CategoryRecords searchParams={searchParams} />
      </Suspense>
    </div>
  );
}
