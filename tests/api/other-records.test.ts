import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { setReportGenerator, type ReportInput } from "@/lib/report";
import { getDb } from "@/lib/db";
import { clearRecords } from "../support/db";
import {
  FIRST_TOPIC_ID,
  OTHER_CATEGORY_ID,
  createRecord,
  createSuggestion,
  flagRecord,
  getAggregates,
  getCatalog,
  getPublicRecord,
  getReports,
  listOtherRecords,
  listPublicRecords,
  openRecord,
  otherBody,
  retrospectiveBody,
  updateRecord,
} from "../support/api";


async function createOther(overrides: Record<string, unknown> = {}): Promise<string> {
  const response = await createRecord(otherBody(overrides));
  expect(response.status).toBe(201);
  return (await response.json()).id;
}

async function open(id: string) {
  const response = await openRecord(id, {});
  expect(response.status).toBe(200);
  return (await response.json()).record;
}

beforeEach(async () => {
  await clearRecords();
});

afterEach(() => {
  setReportGenerator(null);
});

describe("경험 카테고리", () => {
  it("기획서의 경험 카테고리가 모두 있고, 세부 주제가 없는 카테고리도 카탈로그에 나온다", async () => {
    const { categories } = await (await getCatalog()).json();
    expect(categories.map((category: { name: string }) => category.name)).toEqual([
      "학업·진로·직장",
      "개발·디지털",
      "주거·독립",
      "여행·이동",
      "취미·문화",
      "생활·소비·재정",
      "관계·커뮤니티",
      "건강·운동·웰빙",
      "행정·서비스 이용",
      "기타",
    ]);
    const housing = categories.find((category: { id: string }) => category.id === OTHER_CATEGORY_ID);
    expect(housing.topics).toEqual([]);
  });
});

describe("기타 기록 작성", () => {
  it("욕설이 포함된 새 기록과 수정은 저장하지 않는다", async () => {
    expect((await createRecord(otherBody({ title: "씨 발" }))).status).toBe(400);
    expect((await createRecord(otherBody({ answers: ["좋았어요", "개 새끼"] }))).status).toBe(400);
    expect((await createRecord(otherBody({ retryAdvice: "병신" }))).status).toBe(400);
    const id = await createOther();
    expect((await updateRecord(id, { answers: ["정상적인 내용", "씨발"] })).status).toBe(400);
    expect((await updateRecord(id, { retryAdvice: "지랄" })).status).toBe(400);
  });
  it("세부 주제 없이 카테고리의 기타로 사전 예상과 현실을 글로 남긴다", async () => {
    const id = await createOther();
    const record = await open(id);
    expect(record).toMatchObject({
      category: { id: OTHER_CATEGORY_ID, name: "주거·독립" },
      topic: null,
      writingType: "retrospective",
      expectation: {},
      reality: {},
      tags: [],
      retryAdvice: "부동산 앱 알림부터 켜 두겠다.",
      other: {
        title: "첫 자취방 구하기",
        expectationText: "2주면 마음에 드는 방을 찾을 줄 알았다.",
        realityText: "6주 동안 방 12곳을 보고 나서야 계약했다.",
      },
      isPublic: false,
    });
  });

  it("세부 주제가 있는 카테고리에서도 기타를 고를 수 있다", async () => {
    const id = await createOther({ categoryId: "dev-digital", title: "첫 크롬 확장 프로그램 만들기" });
    expect(await open(id)).toMatchObject({ category: { id: "dev-digital" }, topic: null });
  });

  it("세부 주제가 있는 기록은 other가 null이다", async () => {
    const { id } = await (await createRecord(retrospectiveBody())).json();
    expect((await open(id)).other).toBeNull();
  });

  it("경험 이름, 사전 예상 글, (회고 작성형의) 카테고리 질문 답이 없으면 거부된다", async () => {
    for (const missing of ["title", "expectationText"]) {
      const response = await createRecord(otherBody({ [missing]: "   " }));
      expect(response.status).toBe(400);
    }
    for (const answers of [undefined, [], ["하나만"], ["  ", "역까지의 거리"], ["가".repeat(501), "나"]]) {
      expect((await createRecord(otherBody({ answers }))).status).toBe(400);
    }
    // 그 밖의 현실 글은 선택이다
    expect((await createRecord(otherBody({ realityText: undefined }))).status).toBe(201);
    expect((await createRecord(otherBody({ title: "가".repeat(61) }))).status).toBe(400);
    expect((await createRecord(otherBody({ expectationText: "가".repeat(2001) }))).status).toBe(400);
  });

  it("카테고리 기록은 글과 함께 기간·비용·난이도를 숫자로 남길 수 있고, 항목마다 비워 둘 수 있다", async () => {
    const id = await createOther({
      expectation: { duration: 14, cost: null, difficulty: 2 },
      reality: { duration: 42, difficulty: 4 },
    });
    const record = await open(id);
    expect(record.expectation).toEqual({ duration: 14, difficulty: 2 });
    expect(record.reality).toEqual({ duration: 42, difficulty: 4 });
    expect(record.other.realityText).toBe("6주 동안 방 12곳을 보고 나서야 계약했다.");
  });

  it("모든 카테고리에서 같은 숫자 항목(기간·비용·난이도)만 받는다", async () => {
    const admin = { categoryId: "admin-services", answers: ["서류 준비", "온라인 발급"] };
    const id = await createOther({ ...admin, expectation: { duration: 1, cost: 1000 }, reality: { duration: 7, cost: 3000 } });
    expect(await open(id)).toMatchObject({ expectation: { duration: 1, cost: 1000 }, reality: { duration: 7, cost: 3000 } });
    expect((await createRecord(otherBody({ expectation: { count: 3 } }))).status).toBe(400);
  });

  it("카테고리 기록의 숫자도 범위를 벗어나면 거부되고, 조건 태그는 넣을 수 없다", async () => {
    expect((await createRecord(otherBody({ expectation: { difficulty: 9 } }))).status).toBe(400);
    expect((await createRecord(otherBody({ reality: { duration: -1 } }))).status).toBe(400);
    expect((await createRecord(otherBody({ expectation: { cost: 1.5 } }))).status).toBe(400);
    expect((await createRecord(otherBody({ tagValueIds: ["major-no"] }))).status).toBe(400);
  });

  it("없는 카테고리는 거부된다", async () => {
    expect((await createRecord(otherBody({ categoryId: "no-such-category" }))).status).toBe(400);
    expect((await createRecord(otherBody({ categoryId: undefined }))).status).toBe(400);
  });
});

describe("기타 기록의 이어 쓰기", () => {
  it("사전 기록형 기타는 사전 예상 글을 고치다가 현실 글을 추가하면 사전 예상이 잠긴다", async () => {
    const id = await createOther({ writingType: "pre-record", realityText: undefined, answers: undefined, retryAdvice: undefined });
    expect((await open(id)).reality).toBeNull();

    const edited = await updateRecord(id, { expectationText: "3주면 될 것 같다." });
    expect(edited.status).toBe(200);
    expect((await edited.json()).record.other.expectationText).toBe("3주면 될 것 같다.");

    // 진행 중에는 공개할 수 없다
    expect((await updateRecord(id, { isPublic: true })).status).toBe(409);

    // 현실을 추가하려면 카테고리 질문에 답해야 한다
    expect((await updateRecord(id, { realityText: "5주 걸렸다." })).status).toBe(400);

    const added = await updateRecord(id, {
      realityText: "5주 걸렸다.",
      answers: ["보증금", "채광"],
      retryAdvice: "보증금부터 정하겠다.",
    });
    expect(added.status).toBe(200);
    const record = (await added.json()).record;
    expect(record.other).toEqual({
      title: "첫 자취방 구하기",
      expectationText: "3주면 될 것 같다.",
      realityText: "5주 걸렸다.",
      answers: [
        { question: "예상과 가장 달랐던 점은 무엇이었나요?", answer: "보증금" },
        { question: "해 보니 가장 도움이 된 것은 무엇이었나요?", answer: "채광" },
      ],
    });
    expect(record.realityAddedAt).not.toBeNull();

    expect((await updateRecord(id, { expectationText: "다시 고침" })).status).toBe(409);
    expect((await updateRecord(id, { realityText: "6주 걸렸다." })).status).toBe(200);
  });

  it("사전 기록형 기타는 작성할 때 현실 글을 넣을 수 없다", async () => {
    expect((await createRecord(otherBody({ writingType: "pre-record", retryAdvice: undefined }))).status).toBe(400);
  });

  it("카테고리 기록은 글과 숫자를 함께 고칠 수 있고, 세부 주제 기록은 글로 고칠 수 없다", async () => {
    const other = await createOther();
    const edited = await updateRecord(other, { reality: { duration: 40, difficulty: 3 }, realityText: "40일 걸렸다." });
    expect(edited.status).toBe(200);
    expect((await edited.json()).record).toMatchObject({ reality: { duration: 40, difficulty: 3 } });

    const { id: topic } = await (await createRecord(retrospectiveBody())).json();
    expect((await updateRecord(topic, { realityText: "글" })).status).toBe(400);
  });

  it("경험 이름과 카테고리는 작성한 뒤 바꿀 수 없다", async () => {
    const id = await createOther();
    expect((await updateRecord(id, { title: "새 이름" })).status).toBe(400);
    expect((await updateRecord(id, { categoryId: "travel-transport" })).status).toBe(400);
  });
});

describe("기타 기록의 공개", () => {
  it("공개 규칙은 다른 경험 기록과 같다: 공개하면 누구나 고유 주소로 보고 신고할 수 있다", async () => {
    const id = await createOther();
    expect((await getPublicRecord(id)).status).toBe(403);

    expect((await updateRecord(id, { isPublic: true })).status).toBe(200);
    const response = await getPublicRecord(id);
    expect(response.status).toBe(200);
    const { record } = await response.json();
    expect(record).toMatchObject({ topic: null, other: { title: "첫 자취방 구하기" }, tags: [] });
    expect(record).not.toHaveProperty("ownerKey");

    expect((await flagRecord(id, { reason: "spam" })).status).toBe(201);
  });

  it("공개한 기타 기록은 집계와 현실 리포트에 들어가지 않는다", async () => {
    const calls: ReportInput[] = [];
    setReportGenerator(async (input) => {
      calls.push(input);
      return "리포트";
    });
    for (let i = 0; i < 3; i += 1) {
      const id = await createOther({ categoryId: "dev-digital" });
      await updateRecord(id, { isPublic: true });
    }

    const aggregates = await (await getAggregates({ topicId: FIRST_TOPIC_ID })).json();
    expect(aggregates.byWritingType.retrospective.count).toBe(0);
    const reports = await (await getReports({ topicId: FIRST_TOPIC_ID })).json();
    expect(reports.byWritingType.retrospective).toEqual({ status: "insufficient" });
    expect(calls).toEqual([]);

    // 세부 주제 기준 공개 기록 목록에도 나오지 않는다
    const listed = await (await listPublicRecords({ topicId: FIRST_TOPIC_ID })).json();
    expect(listed.records).toEqual([]);
  });
});

describe("제안", () => {
  async function suggestions() {
    const db = await getDb();
    const result = await db.execute("SELECT kind, content, status FROM suggestions ORDER BY id");
    return result.rows.map((row) => ({ ...row }));
  }

  beforeEach(async () => {
    const db = await getDb();
    await db.execute("DELETE FROM suggestions");
  });

  it("로그인 없이 종류와 내용을 적어 제안을 접수한다", async () => {
    expect((await createSuggestion({ kind: "topic", content: "  첫 자취방 구하기  " })).status).toBe(201);
    expect((await createSuggestion({ kind: "category", content: "육아" })).status).toBe(201);
    expect((await createSuggestion({ kind: "tag", content: "첫 바이브 코딩: 사용한 AI 도구" })).status).toBe(201);
    expect(await suggestions()).toEqual([
      { kind: "topic", content: "첫 자취방 구하기", status: "pending" },
      { kind: "category", content: "육아", status: "pending" },
      { kind: "tag", content: "첫 바이브 코딩: 사용한 AI 도구", status: "pending" },
    ]);
  });

  it("종류가 없거나 모르는 종류, 빈 내용, 너무 긴 내용은 거부된다", async () => {
    expect((await createSuggestion({ content: "육아" })).status).toBe(400);
    expect((await createSuggestion({ kind: "item", content: "육아" })).status).toBe(400);
    expect((await createSuggestion({ kind: "topic", content: "   " })).status).toBe(400);
    expect((await createSuggestion({ kind: "topic", content: "가".repeat(1001) })).status).toBe(400);
    expect(await suggestions()).toEqual([]);
  });

  it("제안만으로는 카탈로그가 바뀌지 않는다", async () => {
    const before = await (await getCatalog()).json();
    await createSuggestion({ kind: "category", content: "육아" });
    expect(await (await getCatalog()).json()).toEqual(before);
  });
});

describe("기타 기록 목록", () => {
  async function listedTitles(categoryId?: string, sort?: string): Promise<string[]> {
    const response = await listOtherRecords({ categoryId, sort });
    expect(response.status).toBe(200);
    return (await response.json()).records.map((record: { other: { title: string } }) => record.other.title);
  }

  async function publishOther(overrides: Record<string, unknown>): Promise<string> {
    const id = await createOther(overrides);
    expect((await updateRecord(id, { isPublic: true })).status).toBe(200);
    return id;
  }

  it("공개된 기타 기록만 나오고, 세부 주제 기록·비공개·진행 중·숨긴 기록은 나오지 않는다", async () => {
    await publishOther({ title: "첫 자취방 구하기" });
    await createOther({ title: "비공개 기록" });
    await createOther({ title: "진행 중 기록", writingType: "pre-record", realityText: undefined, answers: undefined, retryAdvice: undefined });
    const hidden = await publishOther({ title: "숨긴 기록" });
    const db = await getDb();
    await db.execute({ sql: "UPDATE records SET is_hidden = 1 WHERE id = ?", args: [hidden] });
    const { id: topicRecord } = await (await createRecord(retrospectiveBody())).json();
    await updateRecord(topicRecord, { isPublic: true });

    expect(await listedTitles()).toEqual(["첫 자취방 구하기"]);
  });

  it("경험 카테고리로 거를 수 있다", async () => {
    await publishOther({ title: "첫 자취방 구하기" });
    await publishOther({ title: "첫 해외 배낭여행", categoryId: "travel-transport" });

    expect((await listedTitles()).sort()).toEqual(["첫 자취방 구하기", "첫 해외 배낭여행"]);
    expect(await listedTitles("travel-transport")).toEqual(["첫 해외 배낭여행"]);
    expect(await listedTitles("hobby-culture")).toEqual([]);
  });

  it("비공개로 되돌리면 바로 목록에서 빠진다", async () => {
    const id = await publishOther({ title: "첫 자취방 구하기" });
    await updateRecord(id, { isPublic: false });
    expect(await listedTitles()).toEqual([]);
  });

  it("없는 카테고리는 거부된다", async () => {
    expect((await listOtherRecords({ categoryId: "no-such-category" })).status).toBe(400);
  });

  it("최신순·오래된순과 현실 값(비용·기간·난이도) 큰 순으로 정렬하고, 값이 없는 기록은 뒤로 간다", async () => {
    const records = [
      { title: "A", reality: { duration: 10, cost: 300, difficulty: 2 }, addedAt: "2026-01-01T00:00:00.000Z" },
      { title: "B", reality: { duration: 30, difficulty: 5 }, addedAt: "2026-02-01T00:00:00.000Z" },
      { title: "C", reality: { duration: 20, cost: 900, difficulty: 3 }, addedAt: "2026-03-01T00:00:00.000Z" },
    ];
    const db = await getDb();
    for (const { title, reality, addedAt } of records) {
      const id = await publishOther({ title, reality });
      await db.execute({ sql: "UPDATE records SET reality_added_at = ? WHERE id = ?", args: [addedAt, id] });
    }

    expect(await listedTitles()).toEqual(["C", "B", "A"]);
    expect(await listedTitles(undefined, "latest")).toEqual(["C", "B", "A"]);
    expect(await listedTitles(undefined, "oldest")).toEqual(["A", "B", "C"]);
    expect(await listedTitles(undefined, "cost")).toEqual(["C", "A", "B"]);
    expect(await listedTitles(undefined, "duration")).toEqual(["B", "C", "A"]);
    expect(await listedTitles(undefined, "difficulty")).toEqual(["B", "C", "A"]);
  });

  it("없는 정렬 방식은 거부된다", async () => {
    expect((await listOtherRecords({ sort: "random" })).status).toBe(400);
  });
});
