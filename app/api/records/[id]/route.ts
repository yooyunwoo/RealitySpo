import { NOT_OWNER_MESSAGE, errorResponse, readJson, readOwnerKey, serverError } from "@/lib/http";
import { deleteRecord, getPublicRecord, updateRecord } from "@/lib/records";

type Context = { params: Promise<{ id: string }> };

/** 공개 기록 보기: 누구나 볼 수 있다. 공개 기록이 아니면 내용 없이 403을 돌려준다. */
export async function GET(_request: Request, context: Context): Promise<Response> {
  const { id } = await context.params;
  try {
    const result = await getPublicRecord(id);
    switch (result.kind) {
      case "not-found":
        return errorResponse(404, ["경험 기록을 찾을 수 없습니다. 고유 주소를 확인해 주세요."]);
      case "not-public":
        return errorResponse(403, ["공개되지 않은 경험 기록입니다."]);
      case "found":
        return Response.json({ record: result.record });
    }
  } catch (error) {
    return serverError("records:public", error);
  }
}

/** 경험 기록 삭제: 본문에 소유 키를 넣는다. 되돌릴 수 없다. */
export async function DELETE(request: Request, context: Context): Promise<Response> {
  const { id } = await context.params;
  const ownerKey = readOwnerKey(await readJson(request));
  try {
    const result = await deleteRecord(id, ownerKey);
    switch (result.kind) {
      case "not-found":
        return errorResponse(404, ["경험 기록을 찾을 수 없습니다. 고유 주소를 확인해 주세요."]);
      case "not-owner":
        return errorResponse(401, [NOT_OWNER_MESSAGE]);
      case "deleted":
        return new Response(null, { status: 204 });
    }
  } catch (error) {
    return serverError("records:delete", error);
  }
}

/**
 * 경험 기록 고치기: 본문에 소유 키와 바꿀 칸(expectation, reality, retryAdvice, isPublic)만 넣는다.
 * 작성 유형, 세부 주제, 조건 태그는 바꿀 수 없다.
 */
export async function PATCH(request: Request, context: Context): Promise<Response> {
  const { id } = await context.params;
  const body = await readJson(request);
  if (typeof body !== "object" || body === null || Array.isArray(body)) {
    return errorResponse(400, ["요청 형식이 올바르지 않습니다."]);
  }
  const { ownerKey, ...changes } = body as Record<string, unknown>;

  try {
    const result = await updateRecord(id, typeof ownerKey === "string" ? ownerKey : null, changes);
    switch (result.kind) {
      case "not-found":
        return errorResponse(404, ["경험 기록을 찾을 수 없습니다. 고유 주소를 확인해 주세요."]);
      case "not-owner":
        return errorResponse(401, [NOT_OWNER_MESSAGE]);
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
