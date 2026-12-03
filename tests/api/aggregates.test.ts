import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { clearRecords } from "../support/db";
import {
  FIRST_TOPIC_ID,
  FIRST_TOPIC_TAGS,
  createRecord,
  deleteRecord,
  getAggregates,
  preRecordBody,
  retrospectiveBody,
  updateRecord,
} from "../support/api";

type Values = { duration: number; cost: number; difficulty: number };

const RETRO_PASSWORD = "비밀1234";
const PRE_PASSWORD = "pass1234";

/** 회고 작성형 공개 기록 */
async function publishRetro(reality: Values, options: { tags?: string[]; expectation?: Values } = {}) {
  const body = retrospectiveBody({
    reality,
    ...(options.expectation ? { expectation: options.expectation } : {}),
    ...(options.tags ? { tagValueIds: options.tags } : {}),
  });
  const { id } = await (await createRecord(body)).json();
  expect((await updateRecord(id, { password: RETRO_PASSWORD, isPublic: true })).status).toBe(200);
  return id as string;
}

/** 사전 기록형: 사전 예상을 남기고, 현실을 추가하며 공개한다 */
async function publishPre(expectation: Values, reality: Values, tags?: string[]) {
  const body = preRecordBody({ expectation, ...(tags ? { tagValueIds: tags } : {}) });
  const { id } = await (await createRecord(body)).json();
  expect((await updateRecord(id, { password: PRE_PASSWORD, reality, isPublic: true })).status).toBe(200);
  return id as string;
}

async function aggregates(tags: string[] = []) {
  const response = await getAggregates({ topicId: FIRST_TOPIC_ID, tags });
  expect(response.status).toBe(200);
  return response.json();
}

beforeEach(async () => {
  await clearRecords();
});

afterEach(() => {
  vi.unstubAllEnvs();
});

describe("최소 표본 수", () => {
  it("응답 수가 2건이면 표본 부족으로 수치를 담지 않는다", async () => {
    await publishRetro({ duration: 7, cost: 0, difficulty: 3 });
    await publishRetro({ duration: 10, cost: 0, difficulty: 3 });

    const { byWritingType, minSampleSize } = await aggregates();
    expect(minSampleSize).toBe(3);
    expect(byWritingType.retrospective).toEqual({
      writingType: "retrospective",
      count: 2,
      sufficient: false,
      stats: null,
      changes: null,
    });
  });

  it("응답 수가 3건이 되면 수치가 나온다", async () => {
    await publishRetro({ duration: 7, cost: 0, difficulty: 3 });
    await publishRetro({ duration: 10, cost: 0, difficulty: 3 });
    await publishRetro({ duration: 14, cost: 0, difficulty: 3 });

    const { byWritingType } = await aggregates();
    expect(byWritingType.retrospective.sufficient).toBe(true);
    expect(byWritingType.retrospective.stats.duration.median).toBe(10);
  });

  it("최소 표본 수는 설정값으로 바꿀 수 있다", async () => {
    vi.stubEnv("MIN_SAMPLE_SIZE", "5");
    for (const duration of [1, 2, 3]) await publishRetro({ duration, cost: 0, difficulty: 1 });

    const { byWritingType, minSampleSize } = await aggregates();
    expect(minSampleSize).toBe(5);
    expect(byWritingType.retrospective.sufficient).toBe(false);
  });
});

describe("수치", () => {
  it("기간과 비용은 현실 값의 중앙값, 범위, 분포를 보여 준다 (홀수 건)", async () => {
    // 기획서의 가상 리포트 예시: 7·10·14·18·21일 → 중앙값 14일, 범위 7~21일
    const realities = [21, 7, 14, 10, 18].map((duration, index) => ({
      duration,
      cost: index * 10000,
      difficulty: 3,
    }));
    for (const reality of realities) await publishRetro(reality);

    const { stats, count } = (await aggregates()).byWritingType.retrospective;
    expect(count).toBe(5);
    expect(stats.duration).toEqual({ median: 14, min: 7, max: 21, values: [7, 10, 14, 18, 21] });
    expect(stats.cost).toEqual({
      median: 20000,
      min: 0,
      max: 40000,
      values: [0, 10000, 20000, 30000, 40000],
    });
  });

  it("짝수 건이면 가운데 두 값의 평균이 중앙값이다", async () => {
    for (const duration of [3, 5, 8, 20]) await publishRetro({ duration, cost: 0, difficulty: 2 });
    const { stats } = (await aggregates()).byWritingType.retrospective;
    expect(stats.duration.median).toBe(6.5);
  });

  it("난이도는 현실 값의 1~5점별 건수를 센다", async () => {
    for (const difficulty of [4, 4, 5, 2]) await publishRetro({ duration: 10, cost: 0, difficulty });
    const { stats } = (await aggregates()).byWritingType.retrospective;
    expect(stats.difficulty.counts).toEqual({ 1: 0, 2: 1, 3: 0, 4: 2, 5: 1 });
  });
});

describe("작성 유형과 예상 대비 변화", () => {
  it("사전 기록형과 회고 작성형은 따로 집계된다", async () => {
    const expectation = { duration: 3, cost: 0, difficulty: 2 };
    for (const duration of [10, 12, 14]) await publishPre(expectation, { duration, cost: 0, difficulty: 3 });
    for (const duration of [1, 2]) await publishRetro({ duration, cost: 0, difficulty: 1 });

    const { byWritingType } = await aggregates();
    expect(byWritingType["pre-record"].count).toBe(3);
    expect(byWritingType["pre-record"].stats.duration.values).toEqual([10, 12, 14]);
    expect(byWritingType.retrospective.count).toBe(2);
    expect(byWritingType.retrospective.sufficient).toBe(false);
  });

  it("사전 기록형은 공통 항목마다 늘어남·같음·줄어듦 건수를 센다", async () => {
    const expectation = { duration: 10, cost: 10000, difficulty: 3 };
    await publishPre(expectation, { duration: 14, cost: 10000, difficulty: 4 }); // 길었음, 같음, 어려웠음
    await publishPre(expectation, { duration: 10, cost: 0, difficulty: 4 }); // 같음, 덜 들었음, 어려웠음
    await publishPre(expectation, { duration: 7, cost: 20000, difficulty: 2 }); // 짧았음, 더 들었음, 쉬웠음

    const { changes } = (await aggregates()).byWritingType["pre-record"];
    expect(changes).toEqual({
      duration: { more: 1, same: 1, less: 1 },
      cost: { more: 1, same: 1, less: 1 },
      difficulty: { more: 2, same: 0, less: 1 },
    });
  });

  it("회고 작성형에는 예상 대비 변화가 없다", async () => {
    const expectation = { duration: 1, cost: 0, difficulty: 1 };
    for (const duration of [10, 12, 14]) {
      await publishRetro({ duration, cost: 0, difficulty: 3 }, { expectation });
    }
    const { retrospective } = (await aggregates()).byWritingType;
    expect(retrospective.sufficient).toBe(true);
    expect(retrospective.changes).toBeNull();
  });

  it("응답 수는 사람이 아니라 경험 기록 수로 센다", async () => {
    // 같은 비밀번호로 쓴 기록도 각각 한 건이다 (계정이 없으므로 사람을 구별하지 않는다).
    for (let i = 0; i < 3; i += 1) await publishRetro({ duration: 5, cost: 0, difficulty: 2 });
    expect((await aggregates()).byWritingType.retrospective.count).toBe(3);
  });
});

describe("집계 대상", () => {
  it("동일 조건(고른 조건 태그가 모두 일치하는) 공개 기록만 집계한다", async () => {
    const team = [...FIRST_TOPIC_TAGS.slice(0, 3), "team-mode-team"];
    for (const duration of [1, 2, 3]) await publishRetro({ duration, cost: 0, difficulty: 1 });
    for (const duration of [30, 40]) await publishRetro({ duration, cost: 0, difficulty: 5 }, { tags: team });

    expect((await aggregates()).byWritingType.retrospective.count).toBe(5);

    const solo = (await aggregates(["team-mode-solo"])).byWritingType.retrospective;
    expect(solo.count).toBe(3);
    expect(solo.stats.duration.values).toEqual([1, 2, 3]);

    const teamOnly = (await aggregates(["team-mode-team"])).byWritingType.retrospective;
    expect(teamOnly).toMatchObject({ count: 2, sufficient: false });
  });

  it("비공개 기록과 진행 중 기록은 집계에서 빠진다", async () => {
    await createRecord(retrospectiveBody()); // 비공개
    await createRecord(preRecordBody()); // 진행 중
    const { byWritingType } = await aggregates();
    expect(byWritingType.retrospective.count).toBe(0);
    expect(byWritingType["pre-record"].count).toBe(0);
  });

  it("비공개로 되돌리거나 삭제하면 즉시 집계에서 빠진다", async () => {
    const ids = [];
    for (const duration of [5, 6, 7]) ids.push(await publishRetro({ duration, cost: 0, difficulty: 2 }));
    expect((await aggregates()).byWritingType.retrospective).toMatchObject({ count: 3, sufficient: true });

    await updateRecord(ids[0], { password: RETRO_PASSWORD, isPublic: false });
    expect((await aggregates()).byWritingType.retrospective).toMatchObject({ count: 2, sufficient: false });

    await deleteRecord(ids[1], { password: RETRO_PASSWORD });
    expect((await aggregates()).byWritingType.retrospective.count).toBe(1);
  });

  it("세부 주제가 없거나 잘못된 요청은 거부된다", async () => {
    expect((await getAggregates()).status).toBe(400);
    expect((await getAggregates({ topicId: "no-such-topic" })).status).toBe(400);
    expect((await getAggregates({ topicId: FIRST_TOPIC_ID, tags: ["made-up"] })).status).toBe(400);
  });
});
