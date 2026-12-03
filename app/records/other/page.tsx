import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { PublicRecordView } from "@/app/components/record-parts";
import { getCatalog } from "@/lib/catalog";
import { PUBLIC_LIST_LIMIT, countPublicOtherRecords, listPublicOtherRecords } from "@/lib/records";

export const metadata: Metadata = { title: "기타 기록 · 현실스포" };

function chipClass(active: boolean): string {
  return `rounded-full border px-3 py-1.5 text-sm ${active ? "border-ink bg-ink text-paper" : "border-line hover:border-ink"}`;
}

async function OtherRecords({ searchParams }: { searchParams: PageProps<"/records/other">["searchParams"] }) {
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
        <Link href="/records/other" scroll={false} aria-current={category ? undefined : "page"} className={chipClass(!category)}>
          전체 {total}
        </Link>
        {categories.map((candidate) => (
          <Link
            key={candidate.id}
            href={`/records/other?categoryId=${encodeURIComponent(candidate.id)}`}
            scroll={false}
            aria-current={category?.id === candidate.id ? "page" : undefined}
            className={chipClass(category?.id === candidate.id)}
          >
            {candidate.name} {counts.get(candidate.id) ?? 0}
          </Link>
        ))}
      </nav>

      <p className="text-sm text-muted">
        {category ? `${category.name}의 ` : ""}공개된 기타 기록 {records.length}건
        {records.length >= PUBLIC_LIST_LIMIT && ` (최근 ${PUBLIC_LIST_LIMIT}건까지 보여 줍니다)`}
      </p>

      {records.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-line p-8 text-center text-muted">
          <p>{category ? "이 카테고리에 공개된 기타 기록이 아직 없습니다." : "공개된 기타 기록이 아직 없습니다."}</p>
          <p className="mt-1 text-sm">목록에 없는 경험을 해 봤다면 기타로 기록해 첫 번째 참고 자료가 되어 주세요.</p>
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

export default function OtherRecordsPage({ searchParams }: PageProps<"/records/other">) {
  return (
    <div className="space-y-8">
      <header className="space-y-2">
        <p className="text-sm">
          <Link href="/records" className="text-muted hover:text-ink hover:underline">
            ← 세부 주제별 공개 기록
          </Link>
        </p>
        <h1 className="text-2xl font-bold">기타 기록</h1>
        <p className="text-muted">
          아직 세부 주제가 없는 경험을 작성자가 직접 이름 붙여 글로 남긴 공개 기록입니다. 조건 태그와 공통 항목이 없어 집계와
          현실 리포트에는 들어가지 않습니다. 한 사람의 현실이 정답은 아닙니다.
        </p>
      </header>
      <Suspense fallback={<p className="text-muted">기타 기록을 불러오는 중…</p>}>
        <OtherRecords searchParams={searchParams} />
      </Suspense>
    </div>
  );
}
