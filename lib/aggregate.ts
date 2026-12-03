// 집계: 같은 세부 주제·동일 조건·작성 유형의 공개 기록을 모아 응답 수, 분포, 중앙값, 범위, 예상 대비 변화를 구한다.
// DB에 접근하지 않는 순수 계산이다. 화면에서 타입을 함께 쓰므로 server-only를 붙이지 않는다.
import {
  WRITING_TYPES,
  type CommonItem,
  type ItemValues,
  type WritingType,
} from "./experience";

/** 기간·비용처럼 단위가 있는 수치의 요약. values는 오름차순으로 정렬한 현실 값(분포)이다. */
export type NumericStats = { median: number; min: number; max: number; values: number[] };

/** 난이도 1~5점별 건수 */
export type DifficultyStats = { counts: Record<1 | 2 | 3 | 4 | 5, number> };

/** 예상 대비 변화: 현실이 사전 예상보다 늘어남 / 같음 / 줄어듦 건수 */
export type ChangeCounts = { more: number; same: number; less: number };

export type ItemStats = {
  duration?: NumericStats;
  cost?: NumericStats;
  difficulty?: DifficultyStats;
};

export type Aggregate = {
  writingType: WritingType;
  /** 응답 수: 사람 수가 아니라 경험 기록 수 */
  count: number;
  /** 응답 수가 최소 표본 수 이상인지. 아니면 stats와 changes는 null이다 (표본 부족). */
  sufficient: boolean;
  stats: ItemStats | null;
  /** 사전 기록형만. 회고 작성형은 결과를 아는 상태에서 떠올린 예상이라 계산하지 않는다. */
  changes: Partial<Record<CommonItem, ChangeCounts>> | null;
};

export type AggregateInput = { writingType: WritingType; expectation: ItemValues; reality: ItemValues };

export function median(sorted: number[]): number {
  const middle = Math.floor(sorted.length / 2);
  return sorted.length % 2 === 1 ? sorted[middle] : (sorted[middle - 1] + sorted[middle]) / 2;
}

function numericStats(values: number[]): NumericStats | undefined {
  if (values.length === 0) return undefined;
  const sorted = [...values].sort((a, b) => a - b);
  return { median: median(sorted), min: sorted[0], max: sorted[sorted.length - 1], values: sorted };
}

function difficultyStats(values: number[]): DifficultyStats | undefined {
  if (values.length === 0) return undefined;
  const counts = { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 };
  for (const value of values) {
    if (value in counts) counts[value as keyof typeof counts] += 1;
  }
  return { counts };
}

function changeCounts(records: AggregateInput[], item: CommonItem): ChangeCounts | undefined {
  const counts: ChangeCounts = { more: 0, same: 0, less: 0 };
  let seen = 0;
  for (const record of records) {
    const expected = record.expectation[item];
    const actual = record.reality[item];
    if (expected === undefined || actual === undefined) continue;
    seen += 1;
    if (actual > expected) counts.more += 1;
    else if (actual < expected) counts.less += 1;
    else counts.same += 1;
  }
  return seen > 0 ? counts : undefined;
}

/** 한 작성 유형의 공개 기록들을 집계한다. */
export function aggregate(
  writingType: WritingType,
  records: AggregateInput[],
  items: CommonItem[],
  minSampleSize: number,
): Aggregate {
  const own = records.filter((record) => record.writingType === writingType);
  const count = own.length;
  if (count < minSampleSize) return { writingType, count, sufficient: false, stats: null, changes: null };

  const realityOf = (item: CommonItem) =>
    own.map((record) => record.reality[item]).filter((value): value is number => value !== undefined);

  const stats: ItemStats = {};
  if (items.includes("duration")) stats.duration = numericStats(realityOf("duration"));
  if (items.includes("cost")) stats.cost = numericStats(realityOf("cost"));
  if (items.includes("difficulty")) stats.difficulty = difficultyStats(realityOf("difficulty"));

  let changes: Aggregate["changes"] = null;
  if (writingType === "pre-record") {
    changes = {};
    for (const item of items) {
      const counted = changeCounts(own, item);
      if (counted) changes[item] = counted;
    }
  }
  return { writingType, count, sufficient: true, stats, changes };
}

/** 작성 유형별로 나눠 집계한다. 사전 기록형과 회고 작성형은 섞지 않는다. */
export function aggregateByWritingType(
  records: AggregateInput[],
  items: CommonItem[],
  minSampleSize: number,
): Record<WritingType, Aggregate> {
  return Object.fromEntries(
    WRITING_TYPES.map((type) => [type, aggregate(type, records, items, minSampleSize)]),
  ) as Record<WritingType, Aggregate>;
}
