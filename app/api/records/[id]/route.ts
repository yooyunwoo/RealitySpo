import { errorResponse, readJson, serverError } from "@/lib/http";
import { updateRecord } from "@/lib/records";

type Context = { params: Promise<{ id: string }> };

/**
 * 경험 기록 고치기: 본문에 기록 비밀번호와 바꿀 칸(expectation, reality, retryAdvice)만 넣는다.
 * 작성 유형, 세부 주제, 조건 태그는 바꿀 수 없다.
 */
export async function PATCH(request: Request, context: Context): Promise<Response> {
  const { id } = await context.params;
  const body = await readJson(request);
  if (typeof body !== "object" || body === null || Array.isArray(body)) {
    return errorResponse(400, ["요청 형식이 올바르지 않습니다."]);
  }
  const { password, ...changes } = body as Record<string, unknown>;

  try {
    const result = await updateRecord(id, typeof password === "string" ? password : null, changes);
    switch (result.kind) {
      case "not-found":
        return errorResponse(404, ["경험 기록을 찾을 수 없습니다. 고유 주소를 확인해 주세요."]);
      case "wrong-password":
        return errorResponse(401, ["기록 비밀번호가 맞지 않습니다."]);
      case "invalid":
        return errorResponse(400, result.errors);
      case "conflict":
        return errorResponse(409, result.errors);
      case "found":
        return Response.json({ record: result.record });
    }
  } catch (error) {
    return serverError("records:update", error);
  }
}
