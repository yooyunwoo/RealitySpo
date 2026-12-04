"use client";

import { useRouter } from "next/navigation";
import { RECORD_SORTS, type RecordSort } from "@/lib/experience";

export function MobileFilters({ categories, categoryId, subcategory, sort, total, showSort }: {
  categories: { id: string; name: string; count: number }[];
  categoryId: string | null;
  subcategory: string | null;
  sort: RecordSort;
  total: number;
  showSort: boolean;
}) {
  const router = useRouter();

  function navigate(nextCategory: string, nextSort: string) {
    const params = new URLSearchParams();
    if (nextCategory) params.set("categoryId", nextCategory);
    if (nextCategory === categoryId && subcategory) params.set("subcategory", subcategory);
    if (nextSort !== "latest") params.set("sort", nextSort);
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
      {showSort && <label className="min-w-0 flex-1">
        <span className="sr-only">정렬</span>
        <select aria-label="정렬" value={sort} onChange={(event) => navigate(categoryId ?? "", event.target.value)} className="w-full rounded-lg border border-line bg-card px-3 py-2.5 text-sm">
          {RECORD_SORTS.map((option) => <option key={option.id} value={option.id}>{option.label}</option>)}
        </select>
      </label>}
    </div>
  );
}
