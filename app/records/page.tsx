import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { PublicRecordView } from "@/app/components/record-parts";
import { getCatalog } from "@/lib/catalog";
import { isRecordSort } from "@/lib/experience";
import { CategoryReport } from "./category-report";
import { DesktopSort, MobileFilters } from "./mobile-filters";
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
  const search = (first(params.q) ?? "").trim().slice(0, 100);

  const [records, counts] = await Promise.all([
    listPublicOtherRecords(category?.id ?? null, sort, subcategory, search),
    countPublicOtherRecords(),
  ]);
  const total = [...counts.values()].reduce((sum, count) => sum + count, 0);
  /** 카테고리·정렬을 바꾼 주소. 기본값(전체·최신순)은 주소에서 뺀다. */
  const hrefFor = (categoryId: string | null, nextSort: string) => {
    const query = new URLSearchParams();
    if (categoryId) query.set("categoryId", categoryId);
    if (categoryId === category?.id && subcategory) query.set("subcategory", subcategory);
    if (nextSort !== "latest") query.set("sort", nextSort);
    if (search) query.set("q", search);
    const text = query.toString();
    return text ? `/records?${text}` : "/records";
  };

  return (
    <div className="space-y-8">
      <form action="/records" role="search" className="flex gap-2">
        {category && <input type="hidden" name="categoryId" value={category.id} />}
        {subcategory && <input type="hidden" name="subcategory" value={subcategory} />}
        {sort !== "latest" && <input type="hidden" name="sort" value={sort} />}
        <label htmlFor="record-search" className="sr-only">공개 경험 검색</label>
        <input id="record-search" type="search" name="q" defaultValue={search} maxLength={100} placeholder="경험 이름이나 내용으로 검색" className="min-w-0 flex-1 rounded-lg border border-line bg-card px-4 py-2.5 text-sm" />
        <button type="submit" className="rounded-lg bg-accent px-5 py-2.5 text-sm font-medium text-white">검색</button>
      </form>
      <MobileFilters categories={categories.map(({ id, name }) => ({ id, name, count: counts.get(id) ?? 0 }))} categoryId={category?.id ?? null} subcategory={subcategory} sort={sort} total={total} search={search} />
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

      <div className="flex items-center gap-4">
      <DesktopSort categoryId={category?.id ?? null} subcategory={subcategory} sort={sort} search={search} />
      {category && <form action="/records" className="flex min-w-0 items-center gap-2">
        <input type="hidden" name="categoryId" value={category.id} />
        {sort !== "latest" && <input type="hidden" name="sort" value={sort} />}
        {search && <input type="hidden" name="q" value={search} />}
        <label className="flex min-w-0 items-center gap-2 whitespace-nowrap text-sm">세부 카테고리
          <select name="subcategory" defaultValue={subcategory ?? ""} className="min-w-0 max-w-40 rounded-lg border border-line bg-card px-3 py-2 text-sm">
            <option value="">전체</option>
            {subcategoriesFor(category.id).map((item) => <option key={item} value={item}>{item}</option>)}
          </select>
        </label>
        <button type="submit" className="rounded-lg border border-ink px-3 py-2 text-sm">적용</button>
      </form>}
      </div>
      {category && !search && <CategoryReport key={`${category.id}-${subcategory ?? "all"}`} category={category} subcategory={subcategory} count={subcategory ? records.length : counts.get(category.id) ?? 0} />}

      {search && <p className="text-sm text-muted">“{search}” 검색 결과 {records.length === 100 ? "100건 이상 (최대 100건 표시)" : `${records.length}건`} · 카테고리 숫자는 전체 공개 기록 기준입니다.</p>}

      {records.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-line p-8 text-center text-muted">
          <p>{search ? "검색 결과가 없습니다. 다른 검색어를 입력하거나 카테고리를 바꿔 보세요." : "아직 공개된 기록이 없습니다."}</p>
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
