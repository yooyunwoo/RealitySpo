import { readConditions } from "@/lib/conditions";
import { errorResponse, serverError } from "@/lib/http";
import { listPublicRecords } from "@/lib/records";

/**
 * 공개 기록 목록: ?topicId=...&tag=...&tag=...
 * 고른 조건 태그(tag)가 모두 일치하는 기록만 나온다(동일 조건). 조건 태그를 고르려면 세부 주제가 필요하다.
 */
export async function GET(request: Request): Promise<Response> {
  // 요청 주소는 try 밖에서 읽는다: Next.js가 빌드 때 이 응답을 미리 만들지 않도록 던지는 신호를 catch가 삼키지 않게.
  const params = new URL(request.url).searchParams;
  try {
    const conditions = await readConditions(params);
    if (!conditions.ok) return errorResponse(400, conditions.errors);
    const records = await listPublicRecords({
      topicId: conditions.topic?.id ?? null,
      tagValueIds: conditions.tagValueIds,
    });
    return Response.json({ records });
  } catch (error) {
    return serverError("public-records", error);
  }
}
