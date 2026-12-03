import { beforeEach, describe, expect, it } from "vitest";
import { clearRecords, listFlags, setHidden } from "../support/db";
import {
  FIRST_TOPIC_ID,
  createRecord,
  deleteRecord,
  flagRecord,
  getAggregates,
  getPublicRecord,
  listPublicRecords,
  openRecord,
  preRecordBody,
  retrospectiveBody,
  updateRecord,
} from "../support/api";

const PASSWORD = "비밀1234";

async function publishRetro(duration = 14): Promise<string> {
  const response = await createRecord(retrospectiveBody({ reality: { duration, cost: 0, difficulty: 3 } }));
  const { id } = await response.json();
  expect((await updateRecord(id, { password: PASSWORD, isPublic: true })).status).toBe(200);
  return id;
}

async function listedIds(): Promise<string[]> {
  const response = await listPublicRecords({ topicId: FIRST_TOPIC_ID });
  return (await response.json()).records.map((record: { id: string }) => record.id);
}

async function retroCount(): Promise<number> {
  const response = await getAggregates({ topicId: FIRST_TOPIC_ID });
  return (await response.json()).byWritingType.retrospective.count;
}

beforeEach(async () => {
  await clearRecords();
});

describe("신고 접수", () => {
  it("공개 기록에 사유와 함께 로그인 없이 신고할 수 있다", async () => {
    const id = await publishRetro();

    const response = await flagRecord(id, { reason: "personal-info", detail: "  실명과 학번이 적혀 있어요  " });
    expect(response.status).toBe(201);
    expect(await listFlags(id)).toEqual([
      { record_id: id, reason: "personal-info", detail: "실명과 학번이 적혀 있어요", status: "pending" },
    ]);
  });

  it("자세한 내용 없이 사유만으로도 신고할 수 있다", async () => {
    const id = await publishRetro();
    expect((await flagRecord(id, { reason: "spam" })).status).toBe(201);
    expect(await listFlags(id)).toMatchObject([{ reason: "spam", detail: null }]);
  });

  it("사유가 없거나 모르는 사유, 너무 긴 내용은 거부된다", async () => {
    const id = await publishRetro();
    expect((await flagRecord(id, {})).status).toBe(400);
    expect((await flagRecord(id, { reason: "boring" })).status).toBe(400);
    expect((await flagRecord(id, { reason: "other", detail: "가".repeat(501) })).status).toBe(400);
    expect((await flagRecord(id, "not json")).status).toBe(400);
    expect(await listFlags(id)).toEqual([]);
  });

  it("공개 기록이 아닌 기록에는 신고가 접수되지 않는다", async () => {
    const privateRecord = (await (await createRecord(retrospectiveBody())).json()).id;
    const inProgress = (await (await createRecord(preRecordBody())).json()).id;
    const hidden = await publishRetro();
    await setHidden(hidden, true);

    expect((await flagRecord(privateRecord, { reason: "spam" })).status).toBe(403);
    expect((await flagRecord(inProgress, { reason: "spam" })).status).toBe(403);
    expect((await flagRecord(hidden, { reason: "spam" })).status).toBe(403);
    expect((await flagRecord("no-such-record", { reason: "spam" })).status).toBe(404);
    for (const id of [privateRecord, inProgress, hidden]) expect(await listFlags(id)).toEqual([]);
  });
});

describe("신고된 기록", () => {
  it("신고가 여러 건 접수되어도 기록은 계속 공개되고 목록과 집계에 남는다", async () => {
    const ids = [await publishRetro(7), await publishRetro(10), await publishRetro(14)];
    for (const reason of ["spam", "abuse", "false-record", "other"]) {
      expect((await flagRecord(ids[0], { reason })).status).toBe(201);
    }

    expect(await listFlags(ids[0])).toHaveLength(4);
    expect((await getPublicRecord(ids[0])).status).toBe(200);
    expect(await listedIds()).toContain(ids[0]);
    expect(await retroCount()).toBe(3);
  });

  it("신고된 기록을 작성자가 삭제하면 신고도 함께 지워진다", async () => {
    const id = await publishRetro();
    await flagRecord(id, { reason: "spam" });

    expect((await deleteRecord(id, { password: PASSWORD })).status).toBe(204);
    expect(await listFlags(id)).toEqual([]);
  });
});

describe("숨긴 기록", () => {
  it("운영자가 숨기면 즉시 공개 목록, 고유 주소 조회, 집계에서 빠진다", async () => {
    const ids = [await publishRetro(7), await publishRetro(10), await publishRetro(14)];
    await flagRecord(ids[0], { reason: "personal-info" });
    expect(await retroCount()).toBe(3);

    await setHidden(ids[0], true);

    expect((await getPublicRecord(ids[0])).status).toBe(403);
    expect(await listedIds()).not.toContain(ids[0]);
    expect(await retroCount()).toBe(2);
  });

  it("작성자는 숨긴 기록을 열어 숨겨진 것을 알 수 있고, 공개를 켜도 공개 기록이 되지 않는다", async () => {
    const id = await publishRetro();
    await setHidden(id, true);

    const opened = await openRecord(id, { password: PASSWORD });
    expect((await opened.json()).record).toMatchObject({ isPublic: true, isHidden: true });

    await updateRecord(id, { password: PASSWORD, isPublic: false });
    await updateRecord(id, { password: PASSWORD, isPublic: true });
    expect((await getPublicRecord(id)).status).toBe(403);
    expect(await listedIds()).not.toContain(id);
  });

  it("운영자가 숨김을 풀면 다시 공개 기록이 된다", async () => {
    const id = await publishRetro();
    await setHidden(id, true);
    await setHidden(id, false);
    expect((await getPublicRecord(id)).status).toBe(200);
    expect(await listedIds()).toContain(id);
  });
});
