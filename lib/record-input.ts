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
  topic: Topic,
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
    if (typeof body.retryAdvice !== "string") {
      errors.push("다시 한다면?은 글로 입력해 주세요.");
    } else {
      const trimmed = body.retryAdvice.trim();
      if (trimmed.length > RETRY_ADVICE_MAX_LENGTH) {
        errors.push(`다시 한다면?은 ${RETRY_ADVICE_MAX_LENGTH}자 이하로 입력해 주세요.`);
      } else if (trimmed && writingType === "pre-record") {
        errors.push("사전 기록형은 현실을 추가할 때 다시 한다면?을 남깁니다.");
      } else {
        retryAdvice = trimmed || null;
      }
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
