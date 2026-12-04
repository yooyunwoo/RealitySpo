"use client";

import { COMMON_ITEM_INFO, DIFFICULTY_SCALE, type CommonItem, type ItemValues } from "@/lib/experience";
import { useState } from "react";

/** 입력 중인 공통 항목 값 (입력칸의 글자 그대로) */
export type ItemDraft = Partial<Record<CommonItem, string>>;

/** 이미 있는 값을 입력칸 초깃값으로 */
export function toDraft(values: ItemValues | null): ItemDraft {
  const draft: ItemDraft = {};
  for (const [item, value] of Object.entries(values ?? {})) draft[item as CommonItem] = String(value);
  return draft;
}

/** 입력칸 글자를 API에 보낼 숫자로. 빈칸은 null로 보내 서버가 "입력해 주세요"라고 답하게 한다. */
export function toValues(draft: ItemDraft, items: CommonItem[]): Record<string, number | null> {
  const values: Record<string, number | null> = {};
  for (const item of items) {
    const text = draft[item]?.trim() ?? "";
    values[item] = text === "" ? null : Number(text);
  }
  return values;
}

/** 기간·비용 숫자 입력과 난이도 1~5점 선택 */
export function ItemInputs({
  name,
  items,
  draft,
  onChange,
  tone,
  optionalNumbers = false,
  labels,
  showRequiredError = false,
  collapseOptionalNumbers = false,
}: {
  name: string;
  items: CommonItem[];
  draft: ItemDraft;
  onChange: (draft: ItemDraft) => void;
  tone: "expect" | "accent";
  /** 기간·비용을 비워 둘 수 있게 한다 (카테고리 기록) */
  optionalNumbers?: boolean;
  /** 카테고리마다 다른 항목 이름·단위 */
  labels?: Partial<Record<CommonItem, { label: string; unit: string }>>;
  showRequiredError?: boolean;
  collapseOptionalNumbers?: boolean;
}) {
  const selected = tone === "expect" ? "border-expect bg-expect-soft" : "border-accent bg-accent-soft";
  const [expanded, setExpanded] = useState(() => items.some((item) => item !== "difficulty" && !!draft[item]?.trim()));
  const numbers = items
    .filter((item) => item !== "difficulty")
    .map((item) => {
      const info = { ...COMMON_ITEM_INFO[item], ...labels?.[item] };
      return (
        <label key={item} className="block">
          <span className="text-sm font-medium">{info.label}{optionalNumbers && <span className="font-normal text-muted"> (선택)</span>}</span>
          <div className="mt-1 flex items-center gap-2">
            <input type="number" inputMode="numeric" min={info.min} max={info.max} step={1} required={!optionalNumbers}
              value={draft[item] ?? ""} onChange={(event) => onChange({ ...draft, [item]: event.target.value })}
              className="w-40 rounded-lg border border-line bg-paper px-3 py-2" />
            <span className="text-sm text-muted">{info.unit}</span>
          </div>
        </label>
      );
    });
  return (
    <div className="space-y-5">
      {!collapseOptionalNumbers && numbers}
      {items.includes("difficulty") && (
        <fieldset>
          <legend className="text-sm font-medium">난이도</legend>
          {showRequiredError && !draft.difficulty && <p role="alert" className="mt-1 text-sm text-red-700">난이도를 선택해 주세요!</p>}
          <div className="mt-2 grid grid-cols-5 gap-2">
            {DIFFICULTY_SCALE.map(({ score, description }) => {
              const checked = draft.difficulty === String(score);
              return (
                <label
                  key={score}
                  className={`cursor-pointer rounded-lg border px-1 py-3 text-center text-sm focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-ink sm:px-3 sm:py-2 sm:text-left ${checked ? selected : "border-line"}`}
                >
                  <input
                    type="radio"
                    name={`${name}-difficulty`}
                    value={score}
                    checked={checked}
                    required
                    aria-label={`${score}점 ${description}`}
                    onChange={() => onChange({ ...draft, difficulty: String(score) })}
                    className="sr-only"
                  />
                  <span className="block font-bold">{score}점</span>
                  <span className="hidden text-xs text-muted sm:block">{description}</span>
                </label>
              );
            })}
          </div>
          <div className="mt-2 flex justify-between text-xs text-muted sm:hidden" aria-hidden="true">
            <span>쉬워요</span><span>어려워요</span>
          </div>
          <p className="mt-2 min-h-5 text-sm text-muted sm:hidden" aria-live="polite">
            {draft.difficulty
              ? `${draft.difficulty}점 · ${DIFFICULTY_SCALE.find(({ score }) => String(score) === draft.difficulty)?.description ?? ""}`
              : "점수를 선택해 주세요."}
          </p>
        </fieldset>
      )}
      {collapseOptionalNumbers && numbers.length > 0 && <div>
        <button type="button" onClick={() => setExpanded(!expanded)} aria-expanded={expanded} className="rounded-lg border border-line px-3 py-2 text-sm font-medium hover:border-ink">
          {expanded ? "− 기간·비용 접기" : "+ 기간이나 비용도 남길래요"}
        </button>
        <div className="mt-4 space-y-4" hidden={!expanded}>{numbers}</div>
      </div>}
    </div>
  );
}
