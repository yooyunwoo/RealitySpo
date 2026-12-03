import { afterEach, describe, expect, it, vi } from "vitest";
import { getDb } from "@/lib/db";
import {
  FIRST_TOPIC_ID,
  createRecord,
  deleteRecord,
  getPublicRecord,
  listPublicRecords,
  openRecord,
  preRecordBody,
  retrospectiveBody,
  updateRecord,
} from "../support/api";

const PASSWORD = "비밀1234";
const REALITY = { duration: 14, cost: 22000, difficulty: 4 };

/** 회고 작성형 기록을 만들고 공개한다. tags로 조건 태그를 바꿀 수 있다. */
async function publishRetrospective(tags?: string[]): Promise<string> {
  const response = await createRecord(retrospectiveBody(tags ? { tagValueIds: tags } : {}));
  const { id } = await response.json();
  expect((await updateRecord(id, { password: PASSWORD, isPublic: true })).status).toBe(200);
  return id;
}

async function listIds(query: Parameters<typeof listPublicRecords>[0] = {}): Promise<string[]> {
  const response = await listPublicRecords(query);
  expect(response.status).toBe(200);
  return (await response.json()).records.map((record: { id: string }) => record.id);
}

afterEach(() => {
  vi.useRealTimers();
});

describe("공개 전환", () => {
  it("기록 비밀번호로 공개하면 비밀번호 없이 고유 주소로 볼 수 있다", async () => {
    const id = await publishRetrospective();

    const response = await getPublicRecord(id);
    expect(response.status).toBe(200);
    const { record } = await response.json();
    expect(record).toMatchObject({
      id,
      writingType: "retrospective",
      expectation: { duration: 3, cost: 0, difficulty: 2 },
      reality: REALITY,
      retryAdvice: "핵심 기능부터 만들겠다.",
    });
    expect((await (await openRecord(id, { password: PASSWORD })).json()).record.isPublic).toBe(true);
  });

  it("비공개 기록은 비밀번호 없이 볼 수 없다", async () => {
    const { id } = await (await createRecord(retrospectiveBody())).json();
    const response = await getPublicRecord(id);
    expect(response.status).toBe(403);
    expect(await response.json()).not.toHaveProperty("record");
  });

  it("현실이 없는 진행 중 기록은 공개할 수 없다", async () => {
    const { id } = await (await createRecord(preRecordBody())).json();
    const response = await updateRecord(id, { password: "pass1234", isPublic: true });
    expect(response.status).toBe(409);
    expect((await getPublicRecord(id)).status).toBe(403);
    expect(await listIds()).not.toContain(id);
  });

  it("사전 기록형은 현실을 추가하는 요청에서 함께 공개할 수 있다", async () => {
    const { id } = await (await createRecord(preRecordBody())).json();
    const response = await updateRecord(id, { password: "pass1234", reality: REALITY, isPublic: true });
    expect(response.status).toBe(200);
    expect((await getPublicRecord(id)).status).toBe(200);
  });

  it("비밀번호가 틀리면 공개할 수 없다", async () => {
    const { id } = await (await createRecord(retrospectiveBody())).json();
    expect((await updateRecord(id, { password: "틀림", isPublic: true })).status).toBe(401);
    expect((await getPublicRecord(id)).status).toBe(403);
  });

  it("비공개로 되돌리면 즉시 목록과 고유 주소 조회에서 빠진다", async () => {
    const id = await publishRetrospective();
    expect(await listIds()).toContain(id);

    await updateRecord(id, { password: PASSWORD, isPublic: false });
    expect(await listIds()).not.toContain(id);
    expect((await getPublicRecord(id)).status).toBe(403);
  });
});

describe("삭제", () => {
  it("기록 비밀번호로 삭제하면 고유 주소로도, 목록에서도 찾을 수 없다", async () => {
    const id = await publishRetrospective();
    const response = await deleteRecord(id, { password: PASSWORD });
    expect(response.status).toBe(204);

    expect(await listIds()).not.toContain(id);
    expect((await getPublicRecord(id)).status).toBe(404);
    expect((await openRecord(id, { password: PASSWORD })).status).toBe(404);
  });

  it("비밀번호가 틀리거나 없으면 삭제되지 않는다", async () => {
    const id = await publishRetrospective();
    expect((await deleteRecord(id, { password: "틀림" })).status).toBe(401);
    expect((await deleteRecord(id, {})).status).toBe(401);
    expect((await getPublicRecord(id)).status).toBe(200);
  });

  it("없는 고유 주소는 찾을 수 없다고 답한다", async () => {
    expect((await deleteRecord("no-such-record-id-000000", { password: PASSWORD })).status).toBe(404);
  });
});

describe("공개 기록 응답에 담기는 것", () => {
  it("작성자를 알 수 있는 정보가 없고, 작성 시점은 날짜까지만 담긴다", async () => {
    const id = await publishRetrospective();
    const text = await (await getPublicRecord(id)).text();
    const { record } = JSON.parse(text);

    expect(record.createdDate).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    for (const hidden of ["createdAt", "expectationUpdatedAt", "realityAddedAt", "isPublic", "password"]) {
      expect(record).not.toHaveProperty(hidden);
    }
    expect(text).not.toContain("scrypt");
    expect(text).not.toMatch(/T\d{2}:\d{2}/);
  });

  it("작성 날짜는 한국 시간 기준이다", async () => {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(new Date("2026-12-01T16:30:00Z")); // 한국 시간 12월 2일 01:30
    const id = await publishRetrospective();
    const { record } = await (await getPublicRecord(id)).json();
    expect(record.createdDate).toBe("2026-12-02");
  });

  it("사전 기록형은 사전 예상을 정한 날부터 현실을 추가한 날까지의 일수가 담긴다", async () => {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(new Date("2026-12-01T03:00:00Z"));
    const { id } = await (await createRecord(preRecordBody())).json();

    vi.setSystemTime(new Date("2026-12-15T03:00:00Z"));
    await updateRecord(id, { password: "pass1234", reality: REALITY, isPublic: true });

    const { record } = await (await getPublicRecord(id)).json();
    expect(record.writingType).toBe("pre-record");
    expect(record.daysFromExpectationToReality).toBe(14);
  });

  it("회고 작성형에는 그 일수가 없다", async () => {
    const id = await publishRetrospective();
    const { record } = await (await getPublicRecord(id)).json();
    expect(record.daysFromExpectationToReality).toBeNull();
  });
});

describe("동일 조건 공개 기록 목록", () => {
  it("고른 조건 태그가 모두 일치하는 기록만 나오고, 고르지 않은 그룹은 상관없다", async () => {
    const soloFree = await publishRetrospective(["major-no", "dev-experience-none", "tool-cost-free", "team-mode-solo"]);
    const teamFree = await publishRetrospective(["major-no", "dev-experience-none", "tool-cost-free", "team-mode-team"]);
    const soloPaid = await publishRetrospective(["major-yes", "dev-experience-class", "tool-cost-paid", "team-mode-solo"]);

    const onlyTopic = await listIds({ topicId: FIRST_TOPIC_ID });
    expect(onlyTopic).toEqual(expect.arrayContaining([soloFree, teamFree, soloPaid]));

    const free = await listIds({ topicId: FIRST_TOPIC_ID, tags: ["tool-cost-free"] });
    expect(free).toEqual(expect.arrayContaining([soloFree, teamFree]));
    expect(free).not.toContain(soloPaid);

    const freeSolo = await listIds({ topicId: FIRST_TOPIC_ID, tags: ["tool-cost-free", "team-mode-solo"] });
    expect(freeSolo).toContain(soloFree);
    expect(freeSolo).not.toContain(teamFree);
    expect(freeSolo).not.toContain(soloPaid);
  });

  it("비공개 기록은 목록에 나오지 않는다", async () => {
    const { id } = await (await createRecord(retrospectiveBody())).json();
    expect(await listIds({ topicId: FIRST_TOPIC_ID })).not.toContain(id);
  });

  it("운영자가 숨긴 기록은 목록과 고유 주소 조회에서 빠진다", async () => {
    const id = await publishRetrospective();
    const db = await getDb();
    await db.execute({ sql: "UPDATE records SET is_hidden = 1 WHERE id = ?", args: [id] });

    expect(await listIds()).not.toContain(id);
    expect((await getPublicRecord(id)).status).toBe(403);
  });

  it("목록의 각 기록에도 작성자 정보 없이 날짜와 조건 태그가 담긴다", async () => {
    const id = await publishRetrospective();
    const { records } = await (await listPublicRecords({ topicId: FIRST_TOPIC_ID })).json();
    const record = records.find((candidate: { id: string }) => candidate.id === id);
    expect(record.tags.map((tag: { valueName: string }) => tag.valueName)).toEqual([
      "비전공자",
      "없음",
      "무료 도구만",
      "개인",
    ]);
    expect(record).not.toHaveProperty("createdAt");
    expect(record.createdDate).toMatch(/^\d{4}-\d{2}-\d{2}$/);
  });

  it("없는 세부 주제, 주제에 없는 태그, 주제 없이 고른 태그는 거부된다", async () => {
    expect((await listPublicRecords({ topicId: "no-such-topic" })).status).toBe(400);
    expect((await listPublicRecords({ topicId: FIRST_TOPIC_ID, tags: ["made-up"] })).status).toBe(400);
    expect((await listPublicRecords({ tags: ["tool-cost-free"] })).status).toBe(400);
  });
});
