// 화면과 서버가 함께 쓰는 경험 기록의 기본 용어와 값. (용어는 GLOSSARY.md를 따른다.)

/**
 * 공통 항목. 기본 이름과 단위는 아래와 같고, 카테고리 기록은 카테고리마다 이름·단위를 바꿔 쓴다 (category-guide.ts).
 * count(횟수)는 카테고리 기록에서만 쓴다: 본 집 수, 지원 횟수처럼 세는 값.
 */
export const COMMON_ITEMS = ["duration", "cost", "count", "difficulty"] as const;
export type CommonItem = (typeof COMMON_ITEMS)[number];

export const COMMON_ITEM_INFO: Record<
  CommonItem,
  { label: string; unit: string; min: number; max: number }
> = {
  duration: { label: "기간", unit: "일", min: 0, max: 3650 },
  cost: { label: "비용", unit: "원", min: 0, max: 1_000_000_000 },
  count: { label: "횟수", unit: "회", min: 0, max: 10_000 },
  difficulty: { label: "난이도", unit: "점", min: 1, max: 5 },
};

/** 화면 표시용: 14 → "14일", 22000 → "22,000원", 4 → "4점". unit을 주면 그 단위로 쓴다 (예: "곳"). */
export function formatItemValue(item: CommonItem, value: number, unit = COMMON_ITEM_INFO[item].unit): string {
  return `${value.toLocaleString("ko-KR")}${unit}`;
}

const CHANGE_WORDS: Record<CommonItem, { more: string; less: string }> = {
  duration: { more: "예상보다 길었음", less: "예상보다 짧았음" },
  cost: { more: "예상보다 더 들었음", less: "예상보다 덜 들었음" },
  count: { more: "예상보다 많았음", less: "예상보다 적었음" },
  difficulty: { more: "예상보다 어려웠음", less: "예상보다 쉬웠음" },
};

/** 예상 대비 변화: 현실 − 사전 예상. 예) 기간 3 → 14는 "+11일 · 예상보다 길었음" */
export function describeChange(
  item: CommonItem,
  expected: number,
  actual: number,
  unit?: string,
): { direction: "more" | "same" | "less"; text: string } {
  const diff = actual - expected;
  if (diff === 0) return { direction: "same", text: "예상과 같음" };
  const direction = diff > 0 ? "more" : "less";
  const sign = diff > 0 ? "+" : "−";
  return {
    direction,
    text: `${sign}${formatItemValue(item, Math.abs(diff), unit)} · ${CHANGE_WORDS[item][direction]}`,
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
    label: "경험 전",
    description: "예상부터 기록하고, 나중에 현실 추가",
  },
  retrospective: {
    label: "경험 후",
    description: "겪어 본 현실을 바로 기록",
  },
};

export function isWritingType(value: unknown): value is WritingType {
  return typeof value === "string" && (WRITING_TYPES as readonly string[]).includes(value);
}

/** 공통 항목별 값. 세부 주제가 쓰지 않는 항목은 비어 있다. */
export type ItemValues = Partial<Record<CommonItem, number>>;

export const RETRY_ADVICE_MAX_LENGTH = 2000;
/** `기타` 기록: 경험 이름과 서술형 사전 예상·현실 */
export const OTHER_TITLE_MAX_LENGTH = 60;
export const OTHER_TEXT_MAX_LENGTH = 2000;
/** 카테고리 질문 답 하나의 최대 길이 */
export const ANSWER_MAX_LENGTH = 500;

/**
 * `기타` 기록의 서술형 내용. 세부 주제가 없어 공통 항목·조건 태그가 없고, 집계와 현실 리포트에 들어가지 않는다.
 * 세부 주제가 있는 기록이면 null이다.
 */
export type OtherContent = {
  /** 경험 이름 (작성자가 적은 짧은 설명) */
  title: string;
  expectationText: string;
  /** 그 밖에 남긴 현실 글 (선택). 현실을 추가하기 전에는 null */
  realityText: string | null;
  /** 카테고리 질문과 답 (현실을 추가할 때 함께 남긴다). 없으면 빈 배열 */
  answers: { question: string; answer: string }[];
};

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

/**
 * 누구나 볼 수 있는 공개 기록. 작성자를 알 수 있는 정보는 없고, 시점은 날짜(한국 시간, YYYY-MM-DD)까지만 담는다.
 */
export type PublicRecord = {
  id: string;
  subcategory?: string | null;
  category: { id: string; name: string };
  topic: { id: string; name: string; items: CommonItem[] } | null;
  writingType: WritingType;
  expectation: ItemValues;
  reality: ItemValues;
  retryAdvice: string | null;
  tags: { groupId: string; groupName: string; valueId: string; valueName: string }[];
  other: OtherContent | null;
  createdDate: string;
  /** 사전 기록형만: 사전 예상을 마지막으로 정한 날부터 현실을 추가한 날까지의 일수 */
  daysFromExpectationToReality: number | null;
};

/** ISO 시각 → 한국 시간 기준 날짜 "YYYY-MM-DD" */
export function toKoreanDate(iso: string): string {
  return new Date(iso).toLocaleDateString("en-CA", { timeZone: "Asia/Seoul" });
}

/** 두 ISO 시각 사이의 날짜 차이(한국 시간 기준 달력 일수) */
export function daysBetween(fromIso: string, toIso: string): number {
  const toUtcDay = (iso: string) => Date.parse(`${toKoreanDate(iso)}T00:00:00Z`);
  return Math.round((toUtcDay(toIso) - toUtcDay(fromIso)) / 86_400_000);
}

/** 작성자 본인에게 보여 주는 경험 기록 */
export type OwnerRecord = {
  id: string;
  subcategory?: string | null;
  category: { id: string; name: string };
  topic: { id: string; name: string; items: CommonItem[] } | null;
  writingType: WritingType;
  expectation: ItemValues;
  reality: ItemValues | null;
  retryAdvice: string | null;
  tags: { groupId: string; groupName: string; valueId: string; valueName: string }[];
  other: OtherContent | null;
  isPublic: boolean;
  /** 운영자가 숨긴 기록인지. 숨긴 기록은 공개를 켜 두어도 공개 기록이 아니다. */
  isHidden: boolean;
  createdAt: string;
  expectationUpdatedAt: string;
  realityAddedAt: string | null;
};

/** 신고 사유 */
export const FLAG_REASONS = [
  { id: "personal-info", label: "개인정보가 드러나 있어요" },
  { id: "spam", label: "광고·홍보예요" },
  { id: "abuse", label: "욕설·비방이 있어요" },
  { id: "false-record", label: "장난이거나 거짓으로 보이는 기록이에요" },
  { id: "other", label: "기타" },
] as const;
export type FlagReason = (typeof FLAG_REASONS)[number]["id"];
export const FLAG_DETAIL_MAX_LENGTH = 500;

export function isFlagReason(value: unknown): value is FlagReason {
  return FLAG_REASONS.some((reason) => reason.id === value);
}

/** 제안 종류 */
export const SUGGESTION_KINDS = [
  { id: "category", label: "경험 카테고리" },
  { id: "topic", label: "세부 주제" },
  { id: "tag", label: "조건 태그" },
] as const;
export type SuggestionKind = (typeof SUGGESTION_KINDS)[number]["id"];
export const SUGGESTION_MAX_LENGTH = 1000;

export function isSuggestionKind(value: unknown): value is SuggestionKind {
  return SUGGESTION_KINDS.some((kind) => kind.id === value);
}

/** 기록 제목: 세부 주제 이름, `기타`이면 작성자가 적은 경험 이름 */
export function recordTitle(record: { topic: { name: string } | null; other: OtherContent | null }): string {
  return record.topic?.name ?? record.other?.title ?? "기타";
}

/** 공개 기록 목록의 정렬. 숫자 항목 정렬은 현실 값 기준이고, 값이 없는 기록은 뒤로 간다. */
export const RECORD_SORTS = [
  { id: "latest", label: "최신순" },
  { id: "oldest", label: "오래된순" },
  { id: "cost", label: "비용 많은순" },
  { id: "duration", label: "오래 걸린순" },
  { id: "difficulty", label: "어려운순" },
] as const;
export type RecordSort = (typeof RECORD_SORTS)[number]["id"];

export function isRecordSort(value: unknown): value is RecordSort {
  return RECORD_SORTS.some((sort) => sort.id === value);
}
