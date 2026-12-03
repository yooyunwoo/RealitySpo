import { NOT_OWNER_MESSAGE, errorResponse, readJson, readOwnerKey, serverError } from "@/lib/http";
import { openRecord } from "@/lib/records";

type Context = { params: Promise<{ id: string }> };

/**
 * 작성자로 경험 기록을 연다: 본문에 작성한 브라우저가 가진 소유 키를 넣는다.
 * 소유 키는 URL이나 헤더가 아니라 본문으로만 받는다 (주소 기록에 남지 않게).
 */
export async function POST(request: Request, context: Context): Promise<Response> {
  const { id } = await context.params;
  const ownerKey = readOwnerKey(await readJson(request));
  try {
    const result = await openRecord(id, ownerKey);
    switch (result.kind) {
      case "not-found":
        return errorResponse(404, ["경험 기록을 찾을 수 없습니다. 고유 주소를 확인해 주세요."]);
      case "not-owner":
        return errorResponse(401, [NOT_OWNER_MESSAGE]);
      case "found":
        return Response.json({ record: result.record });
    }
  } catch (error) {
    return serverError("records:open", error);
  }
}
