// 공개 기록 목록·집계 요청의 세부 주제와 조건 태그를 검사한다. 서버에서만 사용.
import "server-only";
import { findTopic } from "./catalog";
import type { Topic } from "./experience";

export type ConditionResult =
  | { ok: true; topic: Topic | null; tagValueIds: string[] }
  | { ok: false; errors: string[] };

/** ?topicId=...&tag=...&tag=... 를 읽는다. 조건 태그는 그 세부 주제에 있는 값만 받는다. */
export async function readConditions(params: URLSearchParams): Promise<ConditionResult> {
  const topicId = params.get("topicId") || null;
  const tagValueIds = [...new Set(params.getAll("tag").filter(Boolean))];

  if (!topicId) {
    if (tagValueIds.length > 0) return { ok: false, errors: ["조건 태그로 거르려면 세부 주제를 골라 주세요."] };
    return { ok: true, topic: null, tagValueIds };
  }
  const topic = await findTopic(topicId);
  if (!topic) return { ok: false, errors: ["없는 세부 주제입니다."] };
  const known = new Set(topic.tagGroups.flatMap((group) => group.values.map((value) => value.id)));
  if (tagValueIds.some((id) => !known.has(id))) {
    return { ok: false, errors: ["이 세부 주제에 없는 조건 태그가 있습니다."] };
  }
  return { ok: true, topic, tagValueIds };
}
