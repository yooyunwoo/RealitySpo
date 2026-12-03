import { readConditions } from "@/lib/conditions";
import { WRITING_TYPES } from "@/lib/experience";
import { errorResponse, serverError } from "@/lib/http";
import { realityReport } from "@/lib/report";
import { aggregateConditions } from "@/lib/statistics";

/**
 * 현실 리포트: ?topicId=...&tag=...&tag=... (집계와 같은 입력)
 * 작성 유형마다 { status: "ready", text } / { status: "insufficient" } / { status: "failed" }를 돌려준다.
 * 생성기 호출이 실패해도 요청 자체는 200이다: 화면은 집계를 그대로 보여 주고 리포트 자리에만 실패 안내를 띄운다.
 */
export async function GET(request: Request): Promise<Response> {
  // 요청 주소는 try 밖에서 읽는다: Next.js가 빌드 때 이 응답을 미리 만들지 않도록 던지는 신호를 catch가 삼키지 않게.
  const params = new URL(request.url).searchParams;
  try {
    const conditions = await readConditions(params);
    if (!conditions.ok) return errorResponse(400, conditions.errors);
    const { topic, tagValueIds } = conditions;
    if (!topic) return errorResponse(400, ["현실 리포트를 보려면 세부 주제를 골라 주세요."]);

    const aggregate = await aggregateConditions(topic, tagValueIds);
    const reports = await Promise.all(
      WRITING_TYPES.map(async (type) => [type, await realityReport(topic, tagValueIds, aggregate.byWritingType[type])]),
    );
    return Response.json({
      topicId: topic.id,
      tagValueIds,
      minSampleSize: aggregate.minSampleSize,
      byWritingType: Object.fromEntries(reports),
    });
  } catch (error) {
    return serverError("reports", error);
  }
}
