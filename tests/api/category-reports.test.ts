import { afterEach, beforeEach, describe, expect, it } from "vitest";
import {
  buildPrompt,
  parseGroups,
  setCategoryReportGenerator,
  type CategoryReportInput,
  type GeneratedGroup,
} from "@/lib/category-report";
import { clearRecords, setHidden } from "../support/db";
import { OTHER_CATEGORY_ID, createRecord, getCategoryReport, otherBody, updateRecord } from "../support/api";

/** 받은 입력을 기록하고, 정해 둔 묶음을 돌려주는 가짜 생성기 */
function fakeGenerator(reply: (input: CategoryReportInput) => Promise<GeneratedGroup[]> = async () => []) {
  const calls: CategoryReportInput[] = [];
  setCategoryReportGenerator(async (input) => {
    calls.push(input);
    return reply(input);
  });
  return calls;
}

const group = (name: string, records: number[]): GeneratedGroup => ({
  name,
  records,
  keyPoint: `${name}의 핵심`,
  good: ["좋은 점"],
  bad: ["아쉬운 점"],
  tips: ["추천"],
  places: [],
});

async function publish(overrides: Record<string, unknown> = {}) {
  const { id } = await (await createRecord(otherBody(overrides))).json();
  expect((await updateRecord(id, { isPublic: true })).status).toBe(200);
  return id as string;
}

/** 목록은 최근에 현실이 추가된 순이라, 생성기가 받는 번호는 공개한 순서의 반대다. */
function numberOf(input: CategoryReportInput, title: string): number {
  return input.records.findIndex((record) => record.title === title) + 1;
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
    expect(await (await getCategoryReport(OTHER_CATEGORY_ID)).json()).toEqual({
      status: "insufficient",
      count: 2,
      minSampleSize: 3,
    });
    expect(calls).toHaveLength(0);
  });

  it("같은 경험의 실제 수치는 응답한 기록으로만 집계하고 회고 예상은 비교하지 않는다", async () => {
    await publish({ title: "첫 자취", expectation: { duration: 14 }, reality: { duration: 42, cost: 0, difficulty: 5 } });
    await publish({ title: "자취 시작", expectation: { duration: 14 }, reality: { duration: 7, cost: 100, difficulty: 2 } });
    await publish({ title: "첫 독립", expectation: { duration: 10 }, reality: { duration: 20, difficulty: 5 } });
    await publish({ title: "원룸 이사" });
    fakeGenerator(async (input) => [
      group("자취 시작", [numberOf(input, "첫 자취"), numberOf(input, "자취 시작"), numberOf(input, "첫 독립")]),
    ]);

    const payload = await (await getCategoryReport(OTHER_CATEGORY_ID)).json();
    expect(payload).toMatchObject({ status: "ready", count: 4, others: ["원룸 이사"] });
    expect(payload.groups).toHaveLength(1);
    expect(payload.groups[0]).toMatchObject({
      name: "자취 시작",
      count: 3,
      keyPoint: "자취 시작의 핵심",
      good: ["좋은 점"],
      bad: ["아쉬운 점"],
      tips: ["추천"],
      changes: [],
      actualStats: [
        { item: "duration", count: 3, median: 20, min: 7, max: 42, distribution: null },
        { item: "difficulty", count: 3, median: 5, min: 2, max: 5, distribution: [0, 1, 0, 0, 2] },
      ],
    });
    // 고정된 참고 사이트는 없다
    expect(payload.links).toBeUndefined();
    expect([...payload.groups[0].titles].sort()).toEqual(["자취 시작", "첫 독립", "첫 자취"].sort());
  });

  it("없는 번호, 겹치는 기록, 2건이 안 되는 묶음은 버리고 그 밖의 경험으로 보낸다", async () => {
    for (const title of ["가", "나", "다", "라"]) await publish({ title });
    fakeGenerator(async () => [group("하나", [1, 2, 99]), group("겹침", [2, 3]), group("남은", [4, 1])]);

    const payload = await (await getCategoryReport(OTHER_CATEGORY_ID)).json();
    expect(payload.groups.map((g: { name: string; count: number }) => [g.name, g.count])).toEqual([["하나", 2]]);
    expect(payload.others).toHaveLength(2);
  });

  it("원문이 확인되는 같은 묶음의 공개 기록만 조언의 근거로 연결한다", async () => {
    const first = await publish({ title: "첫 여행", answers: ["준비가 오래 걸렸다", "지도를 내려받았다"] });
    const second = await publish({ title: "혼자 여행", answers: ["일정이 짧았다", "교통편을 찾아봤다"] });
    await publish({ title: "다른 경험", answers: ["다른 내용", "다른 방법"] });
    fakeGenerator(async (input) => [{
      ...group("여행", [numberOf(input, "첫 여행"), numberOf(input, "혼자 여행")]),
      insights: [
        { kind: "checklist", text: "지도를 준비하기", sources: [{ record: numberOf(input, "첫 여행"), quote: "지도를 내려받았다" }, { record: numberOf(input, "다른 경험"), quote: "다른 방법" }] },
        { kind: "watch", text: "없는 내용", sources: [{ record: numberOf(input, "첫 여행"), quote: "없는 원문" }] },
        { kind: "difference", text: "의견 차이", sources: [{ record: numberOf(input, "혼자 여행"), quote: "일정이 짧았다" }] },
      ],
    }]);
    const payload = await (await getCategoryReport(OTHER_CATEGORY_ID)).json();
    expect(payload.groups[0].insights).toEqual([{ kind: "checklist", text: "지도를 준비하기", sources: [{ id: first, title: "첫 여행", quote: "지도를 내려받았다" }] }]);
    expect(payload.groups[0].sourceRecords.map((record: { id: string }) => record.id).sort()).toEqual([first, second].sort());
  });

  it("사전 기록의 예상과 현실을 비교하고 회고의 예상은 제외한다", async () => {
    for (const [title, actual] of [["사전 하나", 10], ["사전 둘", 20], ["사전 셋", 30]] as const) {
      const response = await createRecord(otherBody({ title, writingType: "pre-record", expectation: { duration: 10 }, reality: undefined, realityText: undefined, answers: undefined, retryAdvice: undefined }));
      const { id } = await response.json();
      expect((await updateRecord(id, { reality: { duration: actual }, answers: ["예상보다 오래 걸림", "미리 준비"], isPublic: true })).status).toBe(200);
    }
    await publish({ title: "회고", expectation: { duration: 999 }, reality: { duration: 40 } });
    fakeGenerator(async () => [group("경험", [1, 2, 3, 4])]);
    const payload = await (await getCategoryReport(OTHER_CATEGORY_ID)).json();
    expect(payload.groups[0].changes).toMatchObject([{ item: "duration", compared: 3, more: 2, same: 1, less: 0 }]);
    expect(payload.groups[0].actualStats).toMatchObject([{ item: "duration", count: 4, median: 25, min: 10, max: 40 }]);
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
    for (const text of ["공개 글 1", "공개 글 2", "공개 글 3", "부동산 앱 알림부터", "예상과 가장 달랐던 점은 무엇이었나요? → 중개수수료와 이사비"]) {
      expect(prompt).toContain(text);
    }
    for (const text of ["숨긴 글", "비공개 글", ...ids, hidden]) expect(prompt).not.toContain(text);
  });

  it("생성기가 실패하면 실패만 알리고, 다음 조회에서 다시 시도한다", async () => {
    let fail = true;
    fakeGenerator(async () => {
      if (fail) throw new Error("API 오류");
      return [group("다시", [1, 2])];
    });
    for (let i = 0; i < 3; i += 1) await publish();
    expect(await (await getCategoryReport(OTHER_CATEGORY_ID)).json()).toEqual({ status: "failed", count: 3 });
    fail = false;
    expect((await (await getCategoryReport(OTHER_CATEGORY_ID)).json()).groups[0].name).toBe("다시");
  });

  it("카테고리가 없거나 모르는 카테고리면 거부된다", async () => {
    expect((await getCategoryReport()).status).toBe(400);
    expect((await getCategoryReport("no-such-category")).status).toBe(400);
  });
});

describe("생성기 응답 읽기", () => {
  it("모양이 맞는 묶음만 받고, 좋았던 점·아쉬웠던 점은 2개까지 자른다", () => {
    const groups = parseGroups(
      JSON.stringify({
        groups: [
          { name: "자취 시작", records: [1, 2, "3"], keyPoint: "핵심", good: ["a", "b", "c"], bad: [" ", "d"], tips: ["1", "2", "3", "4"] },
          { name: "", records: [1], keyPoint: "이름 없음" },
          { name: "핵심 없음", records: [1, 2] },
        ],
      }),
    );
    expect(groups).toEqual([
      { name: "자취 시작", records: [1, 2], keyPoint: "핵심", good: ["a", "b"], bad: ["d"], tips: ["1", "2", "3"], places: [], insights: [] },
    ]);
    expect(() => parseGroups("{}")).toThrow();
    expect(() => parseGroups("not json")).toThrow();
  });

  it("사이트는 https 주소만 받고 홈페이지만 남기며, 3곳까지 자른다", () => {
    const [group] = parseGroups(
      JSON.stringify({
        groups: [
          {
            name: "화장품",
            records: [1, 2],
            keyPoint: "핵심",
            places: [
              { name: "올리브영", url: "https://www.oliveyoung.co.kr/store/main/main.do" },
              { name: "가짜", url: "http://insecure.example.com" },
              { name: "스크립트", url: "javascript:alert(1)" },
              { name: "주소 없음" },
              { name: "무신사", url: "https://www.musinsa.com" },
              { name: "쿠팡", url: "https://www.coupang.com" },
              { name: "네 번째", url: "https://www.example.com" },
            ],
          },
        ],
      }),
    );
    expect(group.places).toEqual([
      { name: "올리브영", url: "https://www.oliveyoung.co.kr" },
      { name: "무신사", url: "https://www.musinsa.com" },
      { name: "쿠팡", url: "https://www.coupang.com" },
    ]);
  });
});

describe("기록에 나온 곳", () => {
  it("묶인 기록의 글에 이름이 실제로 나온 곳만 남기고, 기록에 없는 곳은 버린다", async () => {
    await publish({ title: "첫 쿠션 팩트", realityText: "올리브 영 세일 때 샀더니 반값이었다." });
    await publish({ title: "선크림 바꾸기", answers: ["생각보다 금방 다 썼다", "올리브영 리뷰"] });
    await publish({ title: "향수 사기", realityText: "백화점에서 시향했다." });
    fakeGenerator(async (input) => [
      {
        ...group("화장품 사기", [numberOf(input, "첫 쿠션 팩트"), numberOf(input, "선크림 바꾸기")]),
        places: [
          { name: "올리브영", url: "https://www.oliveyoung.co.kr" },
          { name: "올리브 영", url: "https://www.oliveyoung.co.kr" },
          { name: "시코르", url: "https://www.chicor.com" },
        ],
      },
    ]);

    const payload = await (await getCategoryReport(OTHER_CATEGORY_ID)).json();
    expect(payload.groups[0].places).toEqual([{ name: "올리브영", url: "https://www.oliveyoung.co.kr" }]);
  });
});
