import { afterEach, describe, expect, it, vi } from "vitest";
import { POST } from "@/app/api/category-recommendation/route";

function request(body: unknown) {
  return new Request("http://localhost/api/category-recommendation", {
    method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body),
  });
}

afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

describe("카테고리 추천", () => {
  it("빈 경험 이름은 AI를 호출하지 않는다", async () => {
    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);
    expect((await POST(request({ title: "  " }))).status).toBe(400);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("실제 카테고리 목록의 추천만 돌려준다", async () => {
    vi.stubEnv("OPENAI_API_KEY", "test-key");
    const fetchMock = vi.fn().mockResolvedValue(new Response(JSON.stringify({ choices: [{ message: { content: '{"categoryId":"travel-transport"}' } }] }), { status: 200 }));
    vi.stubGlobal("fetch", fetchMock);
    const response = await POST(request({ title: "혼자 해외여행" }));
    expect(await response.json()).toEqual({ categoryId: "travel-transport" });
    const sent = JSON.parse(fetchMock.mock.calls[0][1].body);
    expect(JSON.parse(sent.messages[1].content)).toMatchObject({ title: "혼자 해외여행", categories: expect.arrayContaining([expect.objectContaining({ id: "other" })]) });
  });

  it("목록에 없는 추천은 실패로 처리한다", async () => {
    vi.stubEnv("OPENAI_API_KEY", "test-key");
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response(JSON.stringify({ choices: [{ message: { content: '{"categoryId":"unknown"}' } }] }), { status: 200 })));
    expect((await POST(request({ title: "경험" }))).status).toBe(500);
  });
});
