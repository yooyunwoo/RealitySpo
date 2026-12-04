// 새 경험 기록 요청을 검사한다. DB에 접근하지 않는 순수 함수다.
import { guideFor } from "./category-guide";
import { containsProfanity } from "./content-filter";
import { isSubcategory } from "./subcategories";
import {
  ANSWER_MAX_LENGTH,
  COMMON_ITEM_INFO,
  type CommonItem,
  OTHER_TEXT_MAX_LENGTH,
  OTHER_TITLE_MAX_LENGTH,
  RETRY_ADVICE_MAX_LENGTH,
  isWritingType,
  type ItemValues,
  type OtherContent,
  type Topic,
  type WritingType,
} from "./experience";

/** 검사를 통과한 새 경험 기록 */
export type NewRecord = {
  categoryId: string;
  subcategory: string | null;
  /** `기타` 기록이면 null */
  topic: Topic | null;
  writingType: WritingType;
  expectation: ItemValues;
  reality: ItemValues | null;
  /** `기타` 기록의 서술형 내용. 세부 주제가 있으면 null */
  other: OtherContent | null;
  retryAdvice: string | null;
  tagValueIds: string[];
};

export type ParseResult = { ok: true; record: NewRecord } | { ok: false; errors: string[] };

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function parseItemValues(
  raw: unknown,
  topic: Pick<Topic, "items">,
  partName: string,
  errors: string[],
): ItemValues {
  const values: ItemValues = {};
  if (!isPlainObject(raw)) {
    errors.push(`${partName}을(를) 입력해 주세요.`);
    return values;
  }
  for (const item of topic.items) {
    const info = COMMON_ITEM_INFO[item];
    const value = raw[item];
    if (typeof value !== "number" || !Number.isInteger(value)) {
      errors.push(`${partName}의 ${info.label}은(는) 정수로 입력해 주세요.`);
    } else if (value < info.min || value > info.max) {
      errors.push(
        `${partName}의 ${info.label}은(는) ${info.min}~${info.max.toLocaleString("ko-KR")}${info.unit} 사이여야 합니다.`,
      );
    } else {
      values[item] = value;
    }
  }
  return values;
}

/**
 * 카테고리 기록의 숫자 항목: 그 카테고리가 쓰는 항목만 받고, 항목마다 비워 둘 수 있다 (null이나 빠진 칸은 값 없음).
 * 값이 있으면 공통 항목과 같은 범위의 정수여야 한다.
 */
function parseOptionalItemValues(
  raw: unknown,
  partName: string,
  items: CommonItem[],
  errors: string[],
): ItemValues {
  const values: ItemValues = {};
  if (raw === undefined || raw === null) return values;
  if (!isPlainObject(raw)) {
    errors.push(`${partName}의 숫자 항목 형식이 올바르지 않습니다.`);
    return values;
  }
  for (const [key, value] of Object.entries(raw)) {
    if (value === undefined || value === null) continue;
    const item = key as CommonItem;
    if (!items.includes(item)) {
      errors.push(`이 카테고리에는 ${COMMON_ITEM_INFO[item]?.label ?? key} 항목이 없습니다.`);
      continue;
    }
    const info = COMMON_ITEM_INFO[item];
    if (typeof value !== "number" || !Number.isInteger(value)) {
      errors.push(`${partName}의 ${info.label}은(는) 정수로 입력해 주세요.`);
    } else if (value < info.min || value > info.max) {
      errors.push(
        `${partName}의 ${info.label}은(는) ${info.min}~${info.max.toLocaleString("ko-KR")}${info.unit} 사이여야 합니다.`,
      );
    } else {
      values[item] = value;
    }
  }
  return values;
}

function parseTags(raw: unknown, topic: Topic, errors: string[]): string[] {
  if (!Array.isArray(raw) || !raw.every((id) => typeof id === "string")) {
    errors.push("조건 태그를 골라 주세요.");
    return [];
  }
  const chosen = new Set(raw as string[]);
  const known = new Set(topic.tagGroups.flatMap((group) => group.values.map((value) => value.id)));
  if ([...chosen].some((id) => !known.has(id))) {
    errors.push("이 세부 주제에 없는 조건 태그가 있습니다.");
    return [];
  }
  // 동일 조건 비교를 위해 조건 태그 그룹마다 값을 정확히 하나씩 고른다.
  for (const group of topic.tagGroups) {
    const count = group.values.filter((value) => chosen.has(value.id)).length;
    if (count !== 1) errors.push(`조건 태그 '${group.name}'에서 하나를 골라 주세요.`);
  }
  return [...chosen];
}

/** 카테고리 질문의 답: 질문 수만큼의 글 배열. 질문과 짝지어 돌려준다. */
function parseAnswers(raw: unknown, questions: string[], errors: string[]): { question: string; answer: string }[] {
  if (!Array.isArray(raw) || raw.length !== questions.length) {
    errors.push(`질문 ${questions.length}개에 모두 답해 주세요.`);
    return [];
  }
  return questions.map((question, index) => ({
    question,
    answer: parseText(raw[index], `'${question}'의 답`, ANSWER_MAX_LENGTH, errors),
  }));
}

/** 선택 글: 비어 있으면 null */
function parseOptionalText(raw: unknown, label: string, max: number, errors: string[]): string | null {
  if (raw === undefined || raw === null || (typeof raw === "string" && !raw.trim())) return null;
  return parseText(raw, label, max, errors);
}

/** 서술형 글을 검사한다. 앞뒤 공백을 지우고, 비어 있거나 너무 길면 errors에 넣는다. */
function parseText(raw: unknown, label: string, max: number, errors: string[]): string {
  if (typeof raw !== "string" || !raw.trim()) {
    errors.push(`${label}을(를) 적어 주세요.`);
    return "";
  }
  const text = raw.trim();
  if (text.length > max) errors.push(`${label}은(는) ${max}자 이하로 적어 주세요.`);
  if (containsProfanity(text)) errors.push(`${label}에 부적절한 표현이 있습니다. 수정해 주세요.`);
  return text;
}

const present = (value: unknown) => value !== undefined && value !== null;

/**
 * 무엇에 대한 기록인지: 요청의 topicId로 찾은 세부 주제, 또는 topicId 없이 categoryId로 찾은 카테고리의 `기타`.
 * 찾지 못했으면 null.
 */
export type RecordTarget = { kind: "topic"; topic: Topic } | { kind: "other"; categoryId: string } | null;

export function parseNewRecord(body: unknown, target: RecordTarget): ParseResult {
  if (!isPlainObject(body)) return { ok: false, errors: ["요청 형식이 올바르지 않습니다."] };
  if (!target) return { ok: false, errors: ["세부 주제를 고르거나, 목록에 없으면 카테고리의 기타를 골라 주세요."] };

  const errors: string[] = [];

  const writingType = body.writingType;
  if (!isWritingType(writingType)) {
    return { ok: false, errors: ["작성 유형(사전 기록형 또는 회고 작성형)을 골라 주세요."] };
  }

  let expectation: ItemValues = {};
  let reality: ItemValues | null = null;
  let other: OtherContent | null = null;
  let tagValueIds: string[] = [];

  if (target.kind === "topic") {
    const { topic } = target;
    if (writingType === "pre-record" || present(body.expectation)) {
      expectation = parseItemValues(body.expectation, topic, "사전 예상", errors);
    }
    if (writingType === "retrospective") {
      reality = parseItemValues(body.reality, topic, "현실", errors);
    } else if (present(body.reality)) {
      errors.push("사전 기록형은 경험을 마친 뒤에 현실을 추가합니다.");
    }
    tagValueIds = parseTags(body.tagValueIds, topic, errors);
  } else {
    // 카테고리 기록: 조건 태그 없이, 경험 이름과 사전 예상 글, 카테고리 숫자 항목(선택),
    // 현실은 숫자 항목(선택)과 카테고리 질문의 답으로 받는다.
    const guide = guideFor(target.categoryId);
    const items = guide.items.map((entry) => entry.item);
    expectation = parseOptionalItemValues(body.expectation, "사전 예상", items, errors);
    if (Array.isArray(body.tagValueIds) ? body.tagValueIds.length > 0 : present(body.tagValueIds)) {
      errors.push("기타 기록에는 조건 태그가 없습니다.");
    }
    const title = parseText(body.title, "어떤 경험인지", OTHER_TITLE_MAX_LENGTH, errors);
    const expectationText = writingType === "retrospective" && !present(body.expectationText)
      ? ""
      : parseText(body.expectationText, "사전 예상", OTHER_TEXT_MAX_LENGTH, errors);
    let realityText: string | null = null;
    let answers: { question: string; answer: string }[] = [];
    if (writingType === "retrospective") {
      reality = parseOptionalItemValues(body.reality, "현실", items, errors);
      answers = parseAnswers(body.answers, guide.questions, errors);
      realityText = parseOptionalText(body.realityText, "현실", OTHER_TEXT_MAX_LENGTH, errors);
    } else if (present(body.realityText) || present(body.reality) || present(body.answers)) {
      errors.push("사전 기록형은 경험을 마친 뒤에 현실을 추가합니다.");
    }
    other = { title, expectationText, realityText, answers };
  }

  let retryAdvice: string | null = null;
  if (body.retryAdvice !== undefined && body.retryAdvice !== null) {
    const parsed = parseRetryAdvice(body.retryAdvice, errors);
    if (parsed && writingType === "pre-record") {
      errors.push("사전 기록형은 현실을 추가할 때 다시 한다면?을 남깁니다.");
    } else {
      retryAdvice = parsed ?? null;
    }
  }

  const categoryId = target.kind === "topic" ? target.topic.categoryId : target.categoryId;
  const subcategory = body.subcategory == null || body.subcategory === "" ? null : body.subcategory;
  if (subcategory !== null && !isSubcategory(categoryId, subcategory)) errors.push("세부 카테고리를 확인해 주세요.");
  if (errors.length > 0) return { ok: false, errors };
  return {
    ok: true,
    record: {
      categoryId,
      subcategory: typeof subcategory === "string" ? subcategory : null,
      topic: target.kind === "topic" ? target.topic : null,
      writingType,
      expectation,
      reality,
      other,
      retryAdvice,
      tagValueIds,
    },
  };
}

/** 다시 한다면? 글을 검사한다. 빈 글은 null(지움), 잘못되면 errors에 넣고 undefined. */
function parseRetryAdvice(raw: unknown, errors: string[]): string | null | undefined {
  if (raw === null) return null;
  if (typeof raw !== "string") {
    errors.push("다시 한다면?은 글로 입력해 주세요.");
    return undefined;
  }
  const trimmed = raw.trim();
  if (containsProfanity(trimmed)) errors.push("다시 한다면?에 부적절한 표현이 있습니다. 수정해 주세요.");
  if (trimmed.length > RETRY_ADVICE_MAX_LENGTH) {
    errors.push(`다시 한다면?은 ${RETRY_ADVICE_MAX_LENGTH}자 이하로 입력해 주세요.`);
    return undefined;
  }
  return trimmed || null;
}

/** 이미 있는 경험 기록에 대한 변경. 없는 칸은 바꾸지 않는다. */
export type RecordPatch = {
  expectation?: ItemValues;
  reality?: ItemValues;
  /** 카테고리 기록의 서술형 사전 예상, 그 밖의 현실 글(null이면 지움), 카테고리 질문의 답 */
  expectationText?: string;
  realityText?: string | null;
  answers?: { question: string; answer: string }[];
  /** null이면 지운다 */
  retryAdvice?: string | null;
  /** 공개 여부. 공개는 현실이 있을 때만 할 수 있다. */
  isPublic?: boolean;
};

export type PatchParseResult = { ok: true; patch: RecordPatch } | { ok: false; errors: string[] };

const UNCHANGEABLE_FIELDS = ["writingType", "categoryId", "topicId", "tagValueIds", "title"] as const;

/**
 * shape.items는 그 경험 기록의 세부 주제가 쓰는 공통 항목, shape.isOther는 `기타` 기록인지다.
 * 잠금 규칙은 기록 상태를 아는 쪽에서 따진다.
 */
export function parseRecordPatch(
  body: unknown,
  shape: { items: Topic["items"]; isOther: boolean; questions: string[] },
): PatchParseResult {
  if (!isPlainObject(body)) return { ok: false, errors: ["요청 형식이 올바르지 않습니다."] };

  if (UNCHANGEABLE_FIELDS.some((field) => body[field] !== undefined)) {
    return { ok: false, errors: ["작성 유형, 세부 주제, 조건 태그, 경험 이름은 작성한 뒤 바꿀 수 없습니다."] };
  }

  const errors: string[] = [];
  const patch: RecordPatch = {};
  if (shape.isOther) {
    if (body.expectation !== undefined) {
      patch.expectation = parseOptionalItemValues(body.expectation, "사전 예상", shape.items, errors);
    }
    if (body.reality !== undefined) {
      patch.reality = parseOptionalItemValues(body.reality, "현실", shape.items, errors);
    }
    if (body.expectationText !== undefined) {
      patch.expectationText = parseText(body.expectationText, "사전 예상", OTHER_TEXT_MAX_LENGTH, errors);
    }
    if (body.realityText !== undefined) {
      patch.realityText = parseOptionalText(body.realityText, "현실", OTHER_TEXT_MAX_LENGTH, errors);
    }
    if (body.answers !== undefined) {
      patch.answers = parseAnswers(body.answers, shape.questions, errors);
    }
  } else {
    if (body.expectationText !== undefined || body.realityText !== undefined || body.answers !== undefined) {
      return { ok: false, errors: ["세부 주제가 있는 기록은 사전 예상과 현실을 공통 항목 값으로 적습니다."] };
    }
    if (body.expectation !== undefined) {
      patch.expectation = parseItemValues(body.expectation, shape, "사전 예상", errors);
    }
    if (body.reality !== undefined) {
      patch.reality = parseItemValues(body.reality, shape, "현실", errors);
    }
  }
  if (body.retryAdvice !== undefined) {
    const advice = parseRetryAdvice(body.retryAdvice, errors);
    if (advice !== undefined) patch.retryAdvice = advice;
  }

  if (body.isPublic !== undefined) {
    if (typeof body.isPublic !== "boolean") errors.push("공개 여부가 올바르지 않습니다.");
    else patch.isPublic = body.isPublic;
  }

  if (errors.length > 0) return { ok: false, errors };
  if (Object.keys(patch).length === 0) return { ok: false, errors: ["바꿀 내용이 없습니다."] };
  return { ok: true, patch };
}
