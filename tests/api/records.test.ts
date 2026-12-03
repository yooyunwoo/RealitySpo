import { describe, expect, it } from "vitest";
import {
  createRecord,
  getCatalog,
  openRecord,
  preRecordBody,
  retrospectiveBody,
  FIRST_TOPIC_ID,
  ownerKeyFor,
} from "../support/api";

async function createAndGetId(body: unknown): Promise<string> {
  const response = await createRecord(body);
  expect(response.status).toBe(201);
  const { id } = await response.json();
  return id;
}

async function errorsOf(response: Response): Promise<string[]> {
  return (await response.json()).errors;
}

describe("카탈로그", () => {
  it("첫 세부 주제의 공통 항목과 조건 태그를 돌려준다", async () => {
    const response = await getCatalog();
    expect(response.status).toBe(200);
    const { categories } = await response.json();

    const topic = categories
      .flatMap((category: { topics: unknown[] }) => category.topics)
      .find((candidate: { id: string }) => candidate.id === FIRST_TOPIC_ID);
    expect(topic.name).toBe("첫 바이브 코딩 웹앱 프로젝트");
    expect(topic.items).toEqual(["duration", "cost", "difficulty"]);
    expect(topic.tagGroups.map((group: { name: string }) => group.name)).toEqual([
      "전공",
      "개발 경험",
      "도구 비용",
      "진행 방식",
    ]);
  });
});

describe("경험 기록 작성", () => {
  it("회고 작성형은 사전 예상과 현실을 함께 저장하고, 기본은 비공개다", async () => {
    const id = await createAndGetId(retrospectiveBody());

    const response = await openRecord(id, {});
    expect(response.status).toBe(200);
    const { record } = await response.json();
    expect(record).toMatchObject({
      id,
      category: { id: "dev-digital", name: "개발·디지털 만들기" },
      topic: { id: FIRST_TOPIC_ID, name: "첫 바이브 코딩 웹앱 프로젝트" },
      writingType: "retrospective",
      expectation: { duration: 3, cost: 0, difficulty: 2 },
      reality: { duration: 14, cost: 22000, difficulty: 4 },
      retryAdvice: "핵심 기능부터 만들겠다.",
      isPublic: false,
    });
    expect(record.realityAddedAt).toBe(record.createdAt);
    expect(record.tags.map((tag: { valueName: string }) => tag.valueName)).toEqual([
      "비전공자",
      "없음",
      "무료 도구만",
      "개인",
    ]);
  });

  it("사전 기록형은 사전 예상만으로 작성할 수 있다 (진행 중 기록)", async () => {
    const id = await createAndGetId(preRecordBody());

    const { record } = await (await openRecord(id, {})).json();
    expect(record.writingType).toBe("pre-record");
    expect(record.expectation).toEqual({ duration: 3, cost: 0, difficulty: 2 });
    expect(record.reality).toBeNull();
    expect(record.realityAddedAt).toBeNull();
    expect(record.isPublic).toBe(false);
  });

  it("고유 주소 식별자는 추측할 수 없는 무작위 값이고 기록마다 다르다", async () => {
    const first = await createAndGetId(preRecordBody());
    const second = await createAndGetId(preRecordBody());
    expect(first).not.toBe(second);
    expect(first).toMatch(/^[A-Za-z0-9_-]{22,}$/);
  });

  it("회고 작성형은 현실이 없으면 거부된다", async () => {
    const response = await createRecord(retrospectiveBody({ reality: undefined }));
    expect(response.status).toBe(400);
    expect((await errorsOf(response)).join()).toContain("현실");
  });

  it("회고 작성형은 사전 예상이 없으면 거부된다", async () => {
    const response = await createRecord(retrospectiveBody({ expectation: undefined }));
    expect(response.status).toBe(400);
    expect((await errorsOf(response)).join()).toContain("사전 예상");
  });

  it("사전 기록형은 작성할 때 현실을 넣을 수 없다", async () => {
    const response = await createRecord(
      preRecordBody({ reality: { duration: 1, cost: 0, difficulty: 1 } }),
    );
    expect(response.status).toBe(400);
  });

  it.each([
    ["기간이 음수", { duration: -1, cost: 0, difficulty: 2 }],
    ["기간이 소수", { duration: 1.5, cost: 0, difficulty: 2 }],
    ["비용이 문자열", { duration: 1, cost: "1000", difficulty: 2 }],
    ["난이도가 0", { duration: 1, cost: 0, difficulty: 0 }],
    ["난이도가 6", { duration: 1, cost: 0, difficulty: 6 }],
    ["난이도가 없음", { duration: 1, cost: 0 }],
  ])("공통 항목 값이 잘못되면 거부된다: %s", async (_name, expectation) => {
    const response = await createRecord(preRecordBody({ expectation }));
    expect(response.status).toBe(400);
  });

  it("기간 0일, 비용 0원, 난이도 1점과 5점은 받는다", async () => {
    await createAndGetId(preRecordBody({ expectation: { duration: 0, cost: 0, difficulty: 1 } }));
    await createAndGetId(preRecordBody({ expectation: { duration: 0, cost: 0, difficulty: 5 } }));
  });

  it("세부 주제에 없는 조건 태그 값은 거부된다", async () => {
    const response = await createRecord(
      preRecordBody({
        tagValueIds: ["major-no", "dev-experience-none", "tool-cost-free", "made-up-tag"],
      }),
    );
    expect(response.status).toBe(400);
  });

  it("조건 태그 그룹마다 하나씩 고르지 않으면 거부된다", async () => {
    const missingGroup = await createRecord(
      preRecordBody({ tagValueIds: ["major-no", "dev-experience-none", "tool-cost-free"] }),
    );
    expect(missingGroup.status).toBe(400);

    const twoInOneGroup = await createRecord(
      preRecordBody({
        tagValueIds: [
          "major-no",
          "major-yes",
          "dev-experience-none",
          "tool-cost-free",
          "team-mode-solo",
        ],
      }),
    );
    expect(twoInOneGroup.status).toBe(400);
  });

  it("없는 세부 주제와 없는 작성 유형은 거부된다", async () => {
    expect((await createRecord(preRecordBody({ topicId: "no-such-topic" }))).status).toBe(400);
    expect((await createRecord(preRecordBody({ writingType: "diary" }))).status).toBe(400);
  });

  it("비밀번호 없이 저장하고, 작성한 브라우저만 쓰는 소유 키를 한 번 돌려준다", async () => {
    const first = await (await createRecord(preRecordBody())).json();
    const second = await (await createRecord(preRecordBody())).json();
    expect(typeof first.ownerKey).toBe("string");
    expect(first.ownerKey.length).toBeGreaterThanOrEqual(40);
    expect(first.ownerKey).not.toBe(second.ownerKey);
    // 소유 키는 기록마다 다르다: 다른 기록의 소유 키로는 열 수 없다.
    expect((await openRecord(first.id, { ownerKey: second.ownerKey })).status).toBe(401);
    expect((await openRecord(first.id, { ownerKey: first.ownerKey })).status).toBe(200);
  });

  it("JSON이 아닌 요청은 거부된다", async () => {
    expect((await createRecord("not json")).status).toBe(400);
  });
});

describe("경험 기록 열기", () => {
  it("비공개 기록은 소유 키가 틀리거나 없으면 내용을 하나도 돌려주지 않는다", async () => {
    const id = await createAndGetId(retrospectiveBody());

    for (const body of [{ ownerKey: "틀린키" }, { ownerKey: undefined }, { ownerKey: "" }, { ownerKey: 123 }]) {
      const response = await openRecord(id, body);
      expect(response.status).toBe(401);
      const payload = await response.json();
      expect(payload).not.toHaveProperty("record");
      expect(JSON.stringify(payload)).not.toContain("핵심 기능부터");
    }
  });

  it("없는 고유 주소는 찾을 수 없다고 답한다", async () => {
    const response = await openRecord("no-such-record-id-000000", {});
    expect(response.status).toBe(404);
  });

  it("열기 응답에 소유 키나 그 해시가 들어 있지 않다", async () => {
    const id = await createAndGetId(retrospectiveBody());
    const text = await (await openRecord(id)).text();
    expect(text).not.toContain(ownerKeyFor(id));
    expect(text).not.toMatch(/owner_?key|password/i);
  });
});
