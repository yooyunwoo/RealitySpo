import { errorResponse, readJson, serverError } from "@/lib/http";
import { deleteRecord, getPublicRecord, updateRecord } from "@/lib/records";

type Context = { params: Promise<{ id: string }> };

/** 공개 기록 보기: 비밀번호가 필요 없다. 공개 기록이 아니면 내용 없이 403을 돌려준다. */
export async function GET(_request: Request, context: Context): Promise<Response> {
  const { id } = await context.params;
  try {
    const result = await getPublicRecord(id);
    switch (result.kind) {
      case "not-found":
        return errorResponse(404, ["경험 기록을 찾을 수 없습니다. 고유 주소를 확인해 주세요."]);
      case "not-public":
        return errorResponse(403, ["공개되지 않은 경험 기록입니다. 작성자라면 기록 비밀번호로 열어 주세요."]);
      case "found":
        return Response.json({ record: result.record });
    }
  } catch (error) {
    return serverError("records:public", error);
  }
}

/** 경험 기록 삭제: 본문에 기록 비밀번호를 넣는다. 되돌릴 수 없다. */
export async function DELETE(request: Request, context: Context): Promise<Response> {
  const { id } = await context.params;
  const body = await readJson(request);
  const password =
    typeof body === "object" && body !== null && typeof (body as { password?: unknown }).password === "string"
      ? (body as { password: string }).password
      : null;
  try {
    const result = await deleteRecord(id, password);
    switch (result.kind) {
      case "not-found":
        return errorResponse(404, ["경험 기록을 찾을 수 없습니다. 고유 주소를 확인해 주세요."]);
      case "wrong-password":
        return errorResponse(401, ["기록 비밀번호가 맞지 않습니다."]);
      case "deleted":
        return new Response(null, { status: 204 });
    }
  } catch (error) {
    return serverError("records:delete", error);
  }
}

/**
 * 경험 기록 고치기: 본문에 기록 비밀번호와 바꿀 칸(expectation, reality, retryAdvice, isPublic)만 넣는다.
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
