// 화면과 서버가 함께 쓰는 경험 기록의 기본 용어와 값. (용어는 GLOSSARY.md를 따른다.)

/** 공통 항목. 단위는 모든 세부 주제에서 고정이다. */
export const COMMON_ITEMS = ["duration", "cost", "difficulty"] as const;
export type CommonItem = (typeof COMMON_ITEMS)[number];

export const COMMON_ITEM_INFO: Record<
  CommonItem,
  { label: string; unit: string; min: number; max: number }
> = {
  duration: { label: "기간", unit: "일", min: 0, max: 3650 },
  cost: { label: "비용", unit: "원", min: 0, max: 1_000_000_000 },
  difficulty: { label: "난이도", unit: "점", min: 1, max: 5 },
};

/** 화면 표시용: 14 → "14일", 22000 → "22,000원", 4 → "4점" */
export function formatItemValue(item: CommonItem, value: number): string {
  return `${value.toLocaleString("ko-KR")}${COMMON_ITEM_INFO[item].unit}`;
}

const CHANGE_WORDS: Record<CommonItem, { more: string; less: string }> = {
  duration: { more: "예상보다 길었음", less: "예상보다 짧았음" },
  cost: { more: "예상보다 더 들었음", less: "예상보다 덜 들었음" },
  difficulty: { more: "예상보다 어려웠음", less: "예상보다 쉬웠음" },
};

/** 예상 대비 변화: 현실 − 사전 예상. 예) 기간 3 → 14는 "+11일 · 예상보다 길었음" */
export function describeChange(
  item: CommonItem,
  expected: number,
  actual: number,
): { direction: "more" | "same" | "less"; text: string } {
  const diff = actual - expected;
  if (diff === 0) return { direction: "same", text: "예상과 같음" };
  const direction = diff > 0 ? "more" : "less";
  const sign = diff > 0 ? "+" : "−";
  return {
    direction,
    text: `${sign}${formatItemValue(item, Math.abs(diff))} · ${CHANGE_WORDS[item][direction]}`,
  };
}

/** ISO 시각 → "2026. 12. 3." (한국 시간 기준 날짜) */
export function formatDate(iso: string): string {
  return new Date(iso).toLocaleDateString("ko-KR", { timeZone: "Asia/Seoul" });
}

export function isCommonItem(value: unknown): value is CommonItem {
  return typeof value === "string" && (COMMON_ITEMS as readonly string[]).includes(value);
}

/** 난이도 척도. 모든 세부 주제에서 같다. */
export const DIFFICULTY_SCALE: { score: number; description: string }[] = [
  { score: 1, description: "별다른 어려움 없음" },
  { score: 2, description: "약간의 노력" },
  { score: 3, description: "시간과 노력 필요" },
  { score: 4, description: "여러 어려움과 시행착오" },
  { score: 5, description: "혼자 해결하기 매우 어려움" },
];

/** 작성 유형: 사전 기록형 / 회고 작성형 */
export const WRITING_TYPES = ["pre-record", "retrospective"] as const;
export type WritingType = (typeof WRITING_TYPES)[number];

export const WRITING_TYPE_INFO: Record<WritingType, { label: string; description: string }> = {
  "pre-record": {
    label: "사전 기록형",
    description: "경험 전에 사전 예상을 먼저 남기고, 경험을 마친 뒤 돌아와 현실을 추가합니다.",
  },
  retrospective: {
    label: "회고 작성형",
    description: "경험을 마친 뒤 사전 예상과 현실을 한 번에 작성합니다.",
  },
};

export function isWritingType(value: unknown): value is WritingType {
  return typeof value === "string" && (WRITING_TYPES as readonly string[]).includes(value);
}

/** 공통 항목별 값. 세부 주제가 쓰지 않는 항목은 비어 있다. */
export type ItemValues = Partial<Record<CommonItem, number>>;

export const PASSWORD_MIN_LENGTH = 4;
export const PASSWORD_MAX_LENGTH = 100;
export const RETRY_ADVICE_MAX_LENGTH = 2000;

/** 카탈로그: 경험 카테고리 > 세부 주제 > 공통 항목과 조건 태그 */
export type TagValue = { id: string; name: string };
export type TagGroup = { id: string; name: string; values: TagValue[] };
export type Topic = {
  id: string;
  name: string;
  categoryId: string;
  items: CommonItem[];
  tagGroups: TagGroup[];
};
export type Category = { id: string; name: string; topics: Topic[] };

/** 작성자 본인에게 보여 주는 경험 기록 */
export type OwnerRecord = {
  id: string;
  category: { id: string; name: string };
  topic: { id: string; name: string; items: CommonItem[] } | null;
  writingType: WritingType;
  expectation: ItemValues;
  reality: ItemValues | null;
  retryAdvice: string | null;
  tags: { groupId: string; groupName: string; valueId: string; valueName: string }[];
  isPublic: boolean;
  createdAt: string;
  expectationUpdatedAt: string;
  realityAddedAt: string | null;
};
