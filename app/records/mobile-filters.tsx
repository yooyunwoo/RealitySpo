"use client";

import { useRouter } from "next/navigation";
import { RECORD_SORTS, type RecordSort } from "@/lib/experience";

export function MobileFilters({ categories, categoryId, subcategory, sort, total, search }: {
  categories: { id: string; name: string; count: number }[];
  categoryId: string | null;
  subcategory: string | null;
  sort: RecordSort;
  total: number;
  search: string;
}) {
  const router = useRouter();

  function navigate(nextCategory: string, nextSort: string) {
    const params = new URLSearchParams();
    if (nextCategory) params.set("categoryId", nextCategory);
    if (nextCategory === categoryId && subcategory) params.set("subcategory", subcategory);
    if (nextSort !== "latest") params.set("sort", nextSort);
    if (search) params.set("q", search);
    const query = params.toString();
    router.push(query ? `/records?${query}` : "/records", { scroll: false });
  }

  return (
    <div className="flex gap-2 sm:hidden">
      <label className="min-w-0 flex-1">
        <span className="sr-only">카테고리</span>
        <select aria-label="카테고리" value={categoryId ?? ""} onChange={(event) => navigate(event.target.value, sort)} className="w-full rounded-lg border border-line bg-card px-3 py-2.5 text-sm">
          <option value="">전체 {total}건</option>
          {categories.map((category) => <option key={category.id} value={category.id}>{category.name} {category.count}건</option>)}
        </select>
      </label>
      <label className="min-w-0 flex-1">
        <span className="sr-only">정렬</span>
        <select aria-label="정렬" value={sort} onChange={(event) => navigate(categoryId ?? "", event.target.value)} className="w-full rounded-lg border border-line bg-card px-3 py-2.5 text-sm">
          {RECORD_SORTS.map((option) => <option key={option.id} value={option.id}>{option.label}</option>)}
        </select>
      </label>
    </div>
  );
}

export function DesktopSort({ categoryId, subcategory, sort, search }: { categoryId: string | null; subcategory: string | null; sort: RecordSort; search: string }) {
  const router = useRouter();
  function changeSort(nextSort: string) {
    const params = new URLSearchParams();
    if (categoryId) params.set("categoryId", categoryId);
    if (subcategory) params.set("subcategory", subcategory);
    if (nextSort !== "latest") params.set("sort", nextSort);
    if (search) params.set("q", search);
    const query = params.toString();
    router.push(query ? `/records?${query}` : "/records", { scroll: false });
  }
  return <label className="hidden items-center gap-2 text-sm sm:flex">
    <span className="text-muted">정렬</span>
    <select aria-label="정렬" value={sort} onChange={(event) => changeSort(event.target.value)} className="rounded-lg border border-line bg-card px-3 py-2 text-sm">
      {RECORD_SORTS.map((option) => <option key={option.id} value={option.id}>{option.label}</option>)}
    </select>
  </label>;
}
