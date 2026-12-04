import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { PublicRecordView } from "@/app/components/record-parts";
import { getCatalog } from "@/lib/catalog";
import { RECORD_SORTS, isRecordSort } from "@/lib/experience";
import { CategoryReport } from "./category-report";
import { MobileFilters } from "./mobile-filters";
import { countPublicOtherRecords, listPublicOtherRecords } from "@/lib/records";
import { isSubcategory, subcategoriesFor } from "@/lib/subcategories";

export const metadata: Metadata = { title: "다른 사람들의 현실 · 현실스포" };

function chipClass(active: boolean): string {
  return `rounded-full border px-3 py-1.5 text-sm ${active ? "border-ink bg-ink text-paper" : "border-line hover:border-ink"}`;
}

async function CategoryRecords({ searchParams }: { searchParams: PageProps<"/records">["searchParams"] }) {
  const params = await searchParams;
  const first = (value: string | string[] | undefined) => (Array.isArray(value) ? value[0] : value);
  const requested = first(params.categoryId);
  // 없는 정렬이면 최신순.
  const requestedSort = first(params.sort);
  const sort = isRecordSort(requestedSort) ? requestedSort : "latest";
  const categories = await getCatalog();
  // 없는 카테고리면 전체를 보여 준다.
  const category = categories.find((candidate) => candidate.id === requested) ?? null;
  const requestedSubcategory = first(params.subcategory);
  const subcategory = category && isSubcategory(category.id, requestedSubcategory) ? requestedSubcategory : null;

  const [records, counts] = await Promise.all([
    listPublicOtherRecords(category?.id ?? null, sort, subcategory),
    countPublicOtherRecords(),
  ]);
  const total = [...counts.values()].reduce((sum, count) => sum + count, 0);
  /** 카테고리·정렬을 바꾼 주소. 기본값(전체·최신순)은 주소에서 뺀다. */
  const hrefFor = (categoryId: string | null, nextSort: string) => {
    const query = new URLSearchParams();
    if (categoryId) query.set("categoryId", categoryId);
    if (categoryId === category?.id && subcategory) query.set("subcategory", subcategory);
    if (nextSort !== "latest") query.set("sort", nextSort);
    const text = query.toString();
    return text ? `/records?${text}` : "/records";
  };

  return (
    <div className="space-y-8">
      <MobileFilters categories={categories.map(({ id, name }) => ({ id, name, count: counts.get(id) ?? 0 }))} categoryId={category?.id ?? null} subcategory={subcategory} sort={sort} total={total} showSort={records.length > 1} />
      <nav aria-label="경험 카테고리" className="hidden flex-wrap gap-2 sm:flex">
        <Link href={hrefFor(null, sort)} scroll={false} aria-current={category ? undefined : "page"} className={chipClass(!category)}>
          전체 {total}
        </Link>
        {categories.map((candidate) => (
          <Link
            key={candidate.id}
            href={hrefFor(candidate.id, sort)}
            scroll={false}
            aria-current={category?.id === candidate.id ? "page" : undefined}
            className={chipClass(category?.id === candidate.id)}
          >
            {candidate.name} {counts.get(candidate.id) ?? 0}
          </Link>
        ))}
      </nav>

      {category && <form action="/records" className="flex items-center gap-2">
        <input type="hidden" name="categoryId" value={category.id} />
        {sort !== "latest" && <input type="hidden" name="sort" value={sort} />}
        <label className="min-w-0 flex-1 text-sm">세부 카테고리
          <select name="subcategory" defaultValue={subcategory ?? ""} className="ml-2 max-w-[65%] rounded-lg border border-line bg-card px-3 py-2 text-sm">
            <option value="">전체</option>
            {subcategoriesFor(category.id).map((item) => <option key={item} value={item}>{item}</option>)}
          </select>
        </label>
        <button type="submit" className="rounded-lg border border-ink px-3 py-2 text-sm">적용</button>
      </form>}
      {category && <CategoryReport key={`${category.id}-${subcategory ?? "all"}`} category={category} subcategory={subcategory} count={subcategory ? records.length : counts.get(category.id) ?? 0} />}

      {records.length > 1 && (
        <nav aria-label="정렬" className="hidden flex-wrap items-center gap-2 text-sm sm:flex">
          <span className="text-muted">정렬</span>
          {RECORD_SORTS.map((option) => (
            <Link
              key={option.id}
              href={hrefFor(category?.id ?? null, option.id)}
              scroll={false}
              aria-current={sort === option.id ? "page" : undefined}
              className={`rounded-full px-3 py-1 ${sort === option.id ? "bg-accent-soft font-medium text-ink" : "text-muted hover:text-ink"}`}
            >
              {option.label}
            </Link>
          ))}
        </nav>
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
