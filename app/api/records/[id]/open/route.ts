import { errorResponse, readJson, serverError } from "@/lib/http";
import { openRecord } from "@/lib/records";

type Context = { params: Promise<{ id: string }> };

/**
 * 기록 비밀번호로 경험 기록을 연다.
 * 비밀번호는 URL이나 헤더가 아니라 본문으로 받는다 (주소 기록에 남지 않고, 한글 비밀번호도 쓸 수 있다).
 */
export async function POST(request: Request, context: Context): Promise<Response> {
  const { id } = await context.params;
  const body = await readJson(request);
  const password =
    typeof body === "object" && body !== null && "password" in body &&
    typeof (body as { password: unknown }).password === "string"
      ? (body as { password: string }).password
      : null;

  try {
    const result = await openRecord(id, password);
    switch (result.kind) {
      case "not-found":
        return errorResponse(404, ["경험 기록을 찾을 수 없습니다. 고유 주소를 확인해 주세요."]);
      case "wrong-password":
        return errorResponse(401, ["기록 비밀번호가 맞지 않습니다."]);
      case "found":
        return Response.json({ record: result.record });
    }
  } catch (error) {
    return serverError("records:open", error);
  }
}
