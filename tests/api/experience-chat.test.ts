import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { POST } from "@/app/api/experience-chat/route";
import { createRecord, otherBody, updateRecord } from "../support/api";
import { clearRecords } from "../support/db";

function request(question: string) {
  return new Request("http://localhost/api/experience-chat", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ question }) });
}

function aiResponse(value: unknown) {
  return new Response(JSON.stringify({ choices: [{ message: { content: JSON.stringify(value) } }] }), { status: 200 });
}

async function addRecord(title: string, categoryId: string, subcategory: string | undefined, isPublic: boolean) {
  const created = await createRecord(otherBody({ title, categoryId, subcategory }));
  expect(created.status).toBe(201);
  const { id } = await created.json();
  if (isPublic) expect((await updateRecord(id, { isPublic: true })).status).toBe(200);
  return id as string;
}

beforeEach(async () => { await clearRecords(); vi.stubEnv("OPENAI_API_KEY", "test-key"); });
afterEach(() => { vi.unstubAllGlobals(); vi.unstubAllEnvs(); });

describe("공개 경험 질문", () => {
  it("팀플 질문에는 집 기록만 있으면 답변을 만들지 않는다", async () => {
    await addRecord("첫 전세 계약", "housing-independence", "방 구하기·계약", true);
    const fetchMock = vi.fn().mockResolvedValue(aiResponse({ groups: [{ categoryId: "housing-independence", subcategories: [] }], inferred: [] }));
    vi.stubGlobal("fetch", fetchMock);
    const result = await (await POST(request("팀플에서 어떤 점이 어려웠나요?"))).json();
    expect(result).toMatchObject({ sampleCount: 0, points: [] });
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it("미분류 공개 기록은 제목을 분류해 찾고 비공개 기록은 AI에 보내지 않는다", async () => {
    const id = await addRecord("첫 전세 계약 혼자 알아보기", "housing-independence", undefined, true);
    await addRecord("비공개 전세 계약", "housing-independence", undefined, false);
    const fetchMock = vi.fn()
      .mockResolvedValueOnce(aiResponse({ groups: [{ categoryId: "housing-independence", subcategories: ["방 구하기·계약"] }], inferred: [{ id: 1, subcategory: "방 구하기·계약" }] }))
      .mockResolvedValueOnce(aiResponse({ mode: "search", matchIds: [1], points: [] }));
    vi.stubGlobal("fetch", fetchMock);
    const result = await (await POST(request("전세 계약 경험 찾아줘"))).json();
    expect(result).toMatchObject({ mode: "search", sampleCount: 1, matches: [{ id, title: "첫 전세 계약 혼자 알아보기" }] });
    const sent = fetchMock.mock.calls.map((call) => String(call[1].body)).join(" ");
    expect(sent).not.toContain("비공개 전세 계약");
  });

  it("다른 카테고리의 허용되지 않은 추정 분류는 무시한다", async () => {
    await addRecord("첫 전세 계약", "housing-independence", undefined, true);
    const fetchMock = vi.fn().mockResolvedValue(aiResponse({ groups: [{ categoryId: "study-career-work", subcategories: ["팀플"] }], inferred: [{ id: 1, subcategory: "팀플" }] }));
    vi.stubGlobal("fetch", fetchMock);
    expect(await (await POST(request("팀플 경험 찾아줘"))).json()).toMatchObject({ sampleCount: 0, points: [] });
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it("취업 경험을 찾으면 AI가 고른 공개 기록만 링크로 반환한다", async () => {
    const id = await addRecord("첫 면접 준비", "study-career-work", "면접", true);
    await addRecord("첫 전세 계약", "housing-independence", "방 구하기·계약", true);
    const fetchMock = vi.fn()
      .mockResolvedValueOnce(aiResponse({ groups: [{ categoryId: "study-career-work", subcategories: ["면접"] }], inferred: [] }))
      .mockResolvedValueOnce(aiResponse({ mode: "search", matchIds: [1, 99], points: [] }));
    vi.stubGlobal("fetch", fetchMock);
    const result = await (await POST(request("취업 경험 찾아줘"))).json();
    expect(result).toMatchObject({ mode: "search", sampleCount: 1, matches: [{ id, title: "첫 면접 준비", preview: "중개수수료와 이사비" }] });
    const input = JSON.parse(JSON.parse(fetchMock.mock.calls[1][1].body).messages[1].content);
    expect(input.records.map((record: { title: string }) => record.title)).toEqual(["첫 면접 준비"]);
  });
});
