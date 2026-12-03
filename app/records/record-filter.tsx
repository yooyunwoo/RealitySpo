"use client";

import { useRouter } from "next/navigation";
import type { Category } from "@/lib/experience";

/** 세부 주제와 조건 태그 고르기. 고를 때마다 주소(?topicId=&tag=)를 바꿔 목록을 다시 불러온다. */
export function RecordFilter({
  categories,
  topicId,
  tagValueIds,
}: {
  categories: Category[];
  topicId: string;
  tagValueIds: string[];
}) {
  const router = useRouter();
  const topic = categories.flatMap((category) => category.topics).find((candidate) => candidate.id === topicId);

  function go(nextTopicId: string, nextTags: string[]) {
    const params = new URLSearchParams({ topicId: nextTopicId });
    for (const tag of nextTags) params.append("tag", tag);
    router.push(`/records?${params}`, { scroll: false });
  }

  function chooseTag(groupValueIds: string[], valueId: string | null) {
    const others = tagValueIds.filter((id) => !groupValueIds.includes(id));
    go(topicId, valueId ? [...others, valueId] : others);
  }

  return (
    <div className="space-y-5 rounded-2xl border border-line bg-card p-4 sm:p-6">
      <label className="block">
        <span className="text-sm font-medium">세부 주제</span>
        <select
          value={topicId}
          onChange={(event) => go(event.target.value, [])}
          className="mt-1 w-full rounded-lg border border-line bg-paper px-3 py-2"
        >
          {categories.map((category) => (
            <optgroup key={category.id} label={category.name}>
              {category.topics.map((candidate) => (
                <option key={candidate.id} value={candidate.id}>
                  {candidate.name}
                </option>
              ))}
            </optgroup>
          ))}
        </select>
      </label>

      {topic?.tagGroups.map((group) => {
        const groupValueIds = group.values.map((value) => value.id);
        const selected = tagValueIds.find((id) => groupValueIds.includes(id)) ?? null;
        const chip = (active: boolean) =>
          `rounded-full border px-3 py-1.5 text-sm ${active ? "border-ink bg-ink text-paper" : "border-line hover:border-ink"}`;
        return (
          <fieldset key={group.id}>
            <legend className="text-sm font-medium">{group.name}</legend>
            <div className="mt-2 flex flex-wrap gap-2">
              <button
                type="button"
                aria-pressed={selected === null}
                onClick={() => chooseTag(groupValueIds, null)}
                className={chip(selected === null)}
              >
                상관없음
              </button>
              {group.values.map((value) => (
                <button
                  key={value.id}
                  type="button"
                  aria-pressed={selected === value.id}
                  onClick={() => chooseTag(groupValueIds, value.id)}
                  className={chip(selected === value.id)}
                >
                  {value.name}
                </button>
              ))}
            </div>
          </fieldset>
        );
      })}
    </div>
  );
}
