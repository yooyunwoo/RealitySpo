// 동일 조건 집계를 DB에서 읽어 계산한다. 서버에서만 사용.
import "server-only";
import { aggregateByWritingType, type Aggregate } from "./aggregate";
import { minSampleSize } from "./config";
import type { Topic, WritingType } from "./experience";
import { listPublicRecordValues } from "./records";

export type ConditionAggregate = {
  topicId: string;
  tagValueIds: string[];
  minSampleSize: number;
  byWritingType: Record<WritingType, Aggregate>;
};

/** 세부 주제와 고른 조건 태그(동일 조건)의 공개 기록을 작성 유형별로 집계한다. */
export async function aggregateConditions(topic: Topic, tagValueIds: string[]): Promise<ConditionAggregate> {
  const records = await listPublicRecordValues({ topicId: topic.id, tagValueIds });
  const minimum = minSampleSize();
  return {
    topicId: topic.id,
    tagValueIds,
    minSampleSize: minimum,
    byWritingType: aggregateByWritingType(records, topic.items, minimum),
  };
}
