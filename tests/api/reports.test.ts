import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { buildPrompt, setReportGenerator, type ReportInput } from "@/lib/report";
import { clearRecords } from "../support/db";
import {
  FIRST_TOPIC_ID,
  createRecord,
  deleteRecord,
  getReports,
  preRecordBody,
  retrospectiveBody,
  updateRecord,
} from "../support/api";

const RETRO_PASSWORD = "비밀1234";
const PRE_PASSWORD = "pass1234";
const RETRY_ADVICE = "다시 한다면 로그인부터 빼고 핵심 기능만 만들겠다.";

/** 받은 입력을 기록하는 가짜 리포트 생성기 */
function fakeGenerator(reply: (input: ReportInput) => Promise<string> = async (input) => `리포트: ${input.count}건`) {
  const calls: ReportInput[] = [];
  setReportGenerator(async (input) => {
    calls.push(input);
    return reply(input);
  });
  return calls;
}

async function publishRetro(duration: number) {
  const body = retrospectiveBody({
    reality: { duration, cost: 10000, difficulty: 3 },
    retryAdvice: RETRY_ADVICE,
  });
  const { id } = await (await createRecord(body)).json();
  expect((await updateRecord(id, { password: RETRO_PASSWORD, isPublic: true })).status).toBe(200);
  return id as string;
}

async function publishPre(duration: number) {
  const body = preRecordBody({ expectation: { duration: 3, cost: 0, difficulty: 2 } });
  const { id } = await (await createRecord(body)).json();
  const reality = { duration, cost: 0, difficulty: 4 };
  const response = await updateRecord(id, { password: PRE_PASSWORD, reality, retryAdvice: RETRY_ADVICE, isPublic: true });
  expect(response.status).toBe(200);
  return id as string;
}

async function reports(tags: string[] = []) {
  const response = await getReports({ topicId: FIRST_TOPIC_ID, tags });
  expect(response.status).toBe(200);
  return response.json();
}

beforeEach(async () => {
  await clearRecords();
});

afterEach(() => {
  setReportGenerator(null);
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
});

describe("현실 리포트", () => {
  it("응답 수가 최소 표본 수 이상인 작성 유형에만 리포트를 만든다", async () => {
    const calls = fakeGenerator();
    for (const duration of [7, 10, 14]) await publishRetro(duration);
    await publishPre(20);

    const { byWritingType } = await reports();
    expect(byWritingType.retrospective).toEqual({ status: "ready", text: "리포트: 3건" });
    expect(byWritingType["pre-record"]).toEqual({ status: "insufficient" });
    expect(calls).toHaveLength(1);
    expect(calls[0].writingType.id).toBe("retrospective");
  });

  it("응답 수가 최소 표본 수 미만이면 생성기를 호출하지 않는다", async () => {
    const calls = fakeGenerator();
    for (const duration of [7, 10]) await publishRetro(duration);

    const { byWritingType } = await reports();
    expect(byWritingType.retrospective).toEqual({ status: "insufficient" });
    expect(calls).toHaveLength(0);
  });

  it("생성기에는 숫자 집계만 넘어가고 다시 한다면?과 고유 주소 식별자는 넘어가지 않는다", async () => {
    const calls = fakeGenerator();
    const ids = [];
    for (const duration of [7, 14, 21]) ids.push(await publishPre(duration));

    await reports(["team-mode-solo"]);
    expect(calls).toHaveLength(1);
    const input = calls[0];
    expect(input).toEqual({
      topic: "첫 바이브 코딩 웹앱 프로젝트",
      conditions: [{ group: "진행 방식", value: "개인" }],
      writingType: { id: "pre-record", label: "사전 기록형" },
      count: 3,
      stats: {
        duration: { median: 14, min: 7, max: 21, values: [7, 14, 21] },
        cost: { median: 0, min: 0, max: 0, values: [0, 0, 0] },
        difficulty: { counts: { 1: 0, 2: 0, 3: 0, 4: 3, 5: 0 } },
      },
      changes: {
        duration: { more: 3, same: 0, less: 0 },
        cost: { more: 0, same: 3, less: 0 },
        difficulty: { more: 3, same: 0, less: 0 },
      },
    });

    const serialized = JSON.stringify(input);
    expect(serialized).not.toContain("로그인부터");
    for (const id of ids) expect(serialized).not.toContain(id);
  });

  it("리포트는 조회할 때의 최신 집계로 만든다", async () => {
    const calls = fakeGenerator();
    const ids = [];
    for (const duration of [5, 6, 7, 8]) ids.push(await publishRetro(duration));
    expect((await reports()).byWritingType.retrospective.text).toBe("리포트: 4건");

    await deleteRecord(ids[0], { password: RETRO_PASSWORD });
    expect((await reports()).byWritingType.retrospective.text).toBe("리포트: 3건");

    await updateRecord(ids[1], { password: RETRO_PASSWORD, isPublic: false });
    expect((await reports()).byWritingType.retrospective).toEqual({ status: "insufficient" });
    expect(calls.map((input) => input.count)).toEqual([4, 3]);
  });

  it("같은 집계 입력은 짧게 캐시해 생성기를 다시 부르지 않는다", async () => {
    const calls = fakeGenerator();
    for (const duration of [7, 10, 14]) await publishRetro(duration);

    await reports();
    await reports();
    expect(calls).toHaveLength(1);

    await reports(["team-mode-solo"]); // 조건 태그가 다르면 입력이 다르다
    expect(calls).toHaveLength(2);
  });

  it("생성기 호출이 실패하면 리포트 자리에 실패를 알리고, 다음 조회에서 다시 시도한다", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    let fail = true;
    const calls = fakeGenerator(async () => {
      if (fail) throw new Error("서비스 오류");
      return "다시 만든 리포트";
    });
    for (const duration of [7, 10, 14]) await publishRetro(duration);

    expect((await reports()).byWritingType.retrospective).toEqual({ status: "failed" });

    fail = false;
    expect((await reports()).byWritingType.retrospective).toEqual({ status: "ready", text: "다시 만든 리포트" });
    expect(calls).toHaveLength(2);
  });

  it("OpenAI API 키가 없으면 실패로 처리하고 응답에 키나 오류 내용이 나오지 않는다", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    vi.stubEnv("OPENAI_API_KEY", "");
    const fetchSpy = vi.spyOn(globalThis, "fetch");
    for (const duration of [7, 10, 14]) await publishRetro(duration);

    const response = await getReports({ topicId: FIRST_TOPIC_ID });
    const text = await response.text();
    expect(JSON.parse(text).byWritingType.retrospective).toEqual({ status: "failed" });
    expect(text).not.toContain("OPENAI");
    expect(fetchSpy).not.toHaveBeenCalled();
  });

  it("OpenAI API 키는 서버에서 요청 헤더로만 쓰이고 화면 응답에는 나오지 않는다", async () => {
    vi.stubEnv("OPENAI_API_KEY", "sk-test-secret");
    const fetchSpy = vi.spyOn(globalThis, "fetch").mockResolvedValue(
      Response.json({ choices: [{ message: { content: "모인 기록에서는 기간이 넓게 퍼져 있었습니다." } }] }),
    );
    for (const duration of [7, 10, 14]) await publishRetro(duration);

    const response = await getReports({ topicId: FIRST_TOPIC_ID });
    const text = await response.text();
    expect(JSON.parse(text).byWritingType.retrospective).toEqual({
      status: "ready",
      text: "모인 기록에서는 기간이 넓게 퍼져 있었습니다.",
    });
    expect(text).not.toContain("sk-test-secret");

    const [url, init] = fetchSpy.mock.calls[0];
    expect(String(url)).toBe("https://api.openai.com/v1/chat/completions");
    expect(new Headers(init?.headers).get("authorization")).toBe("Bearer sk-test-secret");
    expect(String(init?.body)).not.toContain("로그인부터");
  });

  it("세부 주제가 없거나 잘못된 요청은 거부된다", async () => {
    expect((await getReports()).status).toBe(400);
    expect((await getReports({ topicId: "no-such-topic" })).status).toBe(400);
    expect((await getReports({ topicId: FIRST_TOPIC_ID, tags: ["made-up"] })).status).toBe(400);
  });
});

describe("현실 리포트 프롬프트", () => {
  const input: ReportInput = {
    topic: "첫 바이브 코딩 웹앱 프로젝트",
    conditions: [],
    writingType: { id: "retrospective", label: "회고 작성형" },
    count: 5,
    stats: { duration: { median: 14, min: 7, max: 21, values: [7, 10, 14, 18, 21] } },
    changes: null,
  };

  it("중앙값 등을 개인의 정답으로 제시하지 말라는 지시와 소표본·자발적 응답 주의가 들어간다", () => {
    const { system } = buildPrompt(input);
    expect(system).toContain("정답이나 예측으로 제시하지 마세요");
    expect(system).toContain("응답 수가 적고");
    expect(system).toContain("자발적 응답");
  });

  it("숫자 집계를 담는다", () => {
    const { user } = buildPrompt(input);
    expect(user).toContain("응답 수: 5건");
    expect(user).toContain("중앙값 14, 범위 7~21, 분포 7, 10, 14, 18, 21");
  });
});
