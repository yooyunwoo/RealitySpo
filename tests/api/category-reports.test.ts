import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { buildPrompt, setCategoryReportGenerator, type CategoryReportInput } from "@/lib/category-report";
import { clearRecords, setHidden } from "../support/db";
import { OTHER_CATEGORY_ID, createRecord, getCategoryReport, otherBody, updateRecord } from "../support/api";

/** 받은 입력을 기록하는 가짜 생성기 */
function fakeGenerator(reply?: () => Promise<{ summary: string; good: string[]; bad: string[] }>) {
  const calls: CategoryReportInput[] = [];
  setCategoryReportGenerator(async (input) => {
    calls.push(input);
    return reply ? reply() : { summary: `공개 기록 ${input.count}건을 보면`, good: ["좋은 점"], bad: ["아쉬운 점"] };
  });
  return calls;
}

async function publish(overrides: Record<string, unknown> = {}) {
  const { id } = await (await createRecord(otherBody(overrides))).json();
  expect((await updateRecord(id, { isPublic: true })).status).toBe(200);
  return id as string;
}

beforeEach(async () => {
  await clearRecords();
});
afterEach(() => {
  setCategoryReportGenerator(null);
});

describe("카테고리 리포트", () => {
  it("공개 기록이 최소 표본 수보다 적으면 생성기를 부르지 않는다", async () => {
    const calls = fakeGenerator();
    await publish();
    await publish();
    const payload = await (await getCategoryReport(OTHER_CATEGORY_ID)).json();
    expect(payload).toMatchObject({ status: "insufficient", minSampleSize: 3, facts: { count: 2 } });
    expect(calls).toHaveLength(0);
  });

  it("예상 대비 변화 비율은 서버가 세고, 요약·좋은 점·아쉬운 점은 생성기가 쓴다", async () => {
    const calls = fakeGenerator();
    await publish({ expectation: { duration: 14 }, reality: { duration: 42 } });
    await publish({ expectation: { duration: 14 }, reality: { duration: 30 } });
    await publish({ expectation: { duration: 14 }, reality: { duration: 7 } });
    await publish();

    const payload = await (await getCategoryReport(OTHER_CATEGORY_ID)).json();
    expect(payload.status).toBe("ready");
    expect(payload.report).toEqual({ summary: "공개 기록 4건을 보면", good: ["좋은 점"], bad: ["아쉬운 점"] });
    expect(payload.facts.count).toBe(4);
    expect(payload.facts.changes).toEqual([
      { item: "duration", label: "기간", compared: 3, more: 2, same: 0, less: 1 },
    ]);
    expect(buildPrompt(calls[0]).user).toContain("비교 가능한 3건 중 예상보다 오래 걸림 67%");
  });

  it("생성기에는 공개 기록의 글만 넘기고, 비공개·숨긴 기록과 고유 주소는 넘기지 않는다", async () => {
    const calls = fakeGenerator();
    const ids = [
      await publish({ realityText: "공개 글 1" }),
      await publish({ realityText: "공개 글 2" }),
      await publish({ realityText: "공개 글 3" }),
    ];
    const hidden = await publish({ realityText: "숨긴 글" });
    await setHidden(hidden, true);
    await createRecord(otherBody({ realityText: "비공개 글" }));

    await getCategoryReport(OTHER_CATEGORY_ID);
    const prompt = JSON.stringify(buildPrompt(calls[0]));
    for (const text of ["공개 글 1", "공개 글 2", "공개 글 3", "부동산 앱 알림부터"]) expect(prompt).toContain(text);
    for (const text of ["숨긴 글", "비공개 글", ...ids, hidden]) expect(prompt).not.toContain(text);
  });

  it("생성기가 실패하면 숫자 집계만 돌려주고, 다음 조회에서 다시 시도한다", async () => {
    let fail = true;
    fakeGenerator(async () => {
      if (fail) throw new Error("API 오류");
      return { summary: "다시 성공", good: [], bad: [] };
    });
    for (let i = 0; i < 3; i += 1) await publish();
    expect(await (await getCategoryReport(OTHER_CATEGORY_ID)).json()).toMatchObject({ status: "failed", facts: { count: 3 } });
    fail = false;
    expect((await (await getCategoryReport(OTHER_CATEGORY_ID)).json()).report.summary).toBe("다시 성공");
  });

  it("카테고리가 없거나 모르는 카테고리면 거부된다", async () => {
    expect((await getCategoryReport()).status).toBe(400);
    expect((await getCategoryReport("no-such-category")).status).toBe(400);
  });
});
