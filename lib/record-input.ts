// 새 경험 기록 요청을 검사한다. DB에 접근하지 않는 순수 함수다.
import {
  COMMON_ITEM_INFO,
  PASSWORD_MAX_LENGTH,
  PASSWORD_MIN_LENGTH,
  RETRY_ADVICE_MAX_LENGTH,
  isWritingType,
  type ItemValues,
  type Topic,
  type WritingType,
} from "./experience";

/** 검사를 통과한 새 경험 기록 */
export type NewRecord = {
  topic: Topic;
  writingType: WritingType;
  expectation: ItemValues;
  reality: ItemValues | null;
  retryAdvice: string | null;
  tagValueIds: string[];
  password: string;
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

/** topic은 요청의 topicId로 찾은 세부 주제다 (없으면 null). */
export function parseNewRecord(body: unknown, topic: Topic | null): ParseResult {
  if (!isPlainObject(body)) return { ok: false, errors: ["요청 형식이 올바르지 않습니다."] };
  if (!topic) return { ok: false, errors: ["세부 주제를 골라 주세요."] };

  const errors: string[] = [];

  const writingType = body.writingType;
  if (!isWritingType(writingType)) {
    return { ok: false, errors: ["작성 유형(사전 기록형 또는 회고 작성형)을 골라 주세요."] };
  }

  const expectation = parseItemValues(body.expectation, topic, "사전 예상", errors);

  let reality: ItemValues | null = null;
  const hasReality = body.reality !== undefined && body.reality !== null;
  if (writingType === "retrospective") {
    reality = parseItemValues(body.reality, topic, "현실", errors);
  } else if (hasReality) {
    errors.push("사전 기록형은 경험을 마친 뒤에 현실을 추가합니다.");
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

  const tagValueIds = parseTags(body.tagValueIds, topic, errors);

  const password = body.password;
  if (typeof password !== "string" || password.length < PASSWORD_MIN_LENGTH) {
    errors.push(`기록 비밀번호는 ${PASSWORD_MIN_LENGTH}자 이상이어야 합니다.`);
  } else if (password.length > PASSWORD_MAX_LENGTH) {
    errors.push(`기록 비밀번호는 ${PASSWORD_MAX_LENGTH}자 이하여야 합니다.`);
  }

  if (errors.length > 0) return { ok: false, errors };
  return {
    ok: true,
    record: {
      topic,
      writingType,
      expectation,
      reality,
      retryAdvice,
      tagValueIds,
      password: password as string,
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
  /** null이면 지운다 */
  retryAdvice?: string | null;
  /** 공개 여부. 공개는 현실이 있을 때만 할 수 있다. */
  isPublic?: boolean;
};

export type PatchParseResult = { ok: true; patch: RecordPatch } | { ok: false; errors: string[] };

const UNCHANGEABLE_FIELDS = ["writingType", "topicId", "tagValueIds"] as const;

/** items는 그 경험 기록의 세부 주제가 쓰는 공통 항목이다. 잠금 규칙은 기록 상태를 아는 쪽에서 따진다. */
export function parseRecordPatch(body: unknown, topic: Pick<Topic, "items">): PatchParseResult {
  if (!isPlainObject(body)) return { ok: false, errors: ["요청 형식이 올바르지 않습니다."] };

  if (UNCHANGEABLE_FIELDS.some((field) => body[field] !== undefined)) {
    return { ok: false, errors: ["작성 유형, 세부 주제, 조건 태그는 작성한 뒤 바꿀 수 없습니다."] };
  }

  const errors: string[] = [];
  const patch: RecordPatch = {};
  if (body.expectation !== undefined) {
    patch.expectation = parseItemValues(body.expectation, topic, "사전 예상", errors);
  }
  if (body.reality !== undefined) {
    patch.reality = parseItemValues(body.reality, topic, "현실", errors);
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
