import { readConditions } from "@/lib/conditions";
import { errorResponse, serverError } from "@/lib/http";
import { aggregateConditions } from "@/lib/statistics";

/**
 * 동일 조건 집계: ?topicId=...&tag=...&tag=...
 * 작성 유형별로 응답 수, 분포, 중앙값, 범위, (사전 기록형만) 예상 대비 변화를 돌려준다.
 * 응답 수가 최소 표본 수보다 적으면 그 작성 유형은 sufficient: false이고 수치를 담지 않는다.
 */
export async function GET(request: Request): Promise<Response> {
  // 요청 주소는 try 밖에서 읽는다: Next.js가 빌드 때 이 응답을 미리 만들지 않도록 던지는 신호를 catch가 삼키지 않게.
  const params = new URL(request.url).searchParams;
  try {
    const conditions = await readConditions(params);
    if (!conditions.ok) return errorResponse(400, conditions.errors);
    if (!conditions.topic) return errorResponse(400, ["집계하려면 세부 주제를 골라 주세요."]);
    return Response.json(await aggregateConditions(conditions.topic, conditions.tagValueIds));
  } catch (error) {
    return serverError("aggregates", error);
  }
}
