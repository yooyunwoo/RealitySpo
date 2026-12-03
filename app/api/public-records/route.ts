import { findTopic } from "@/lib/catalog";
import { errorResponse, serverError } from "@/lib/http";
import { listPublicRecords } from "@/lib/records";

/**
 * 공개 기록 목록: ?topicId=...&tag=...&tag=...
 * 고른 조건 태그(tag)가 모두 일치하는 기록만 나온다(동일 조건). 조건 태그를 고르려면 세부 주제가 필요하다.
 */
export async function GET(request: Request): Promise<Response> {
  const params = new URL(request.url).searchParams;
  const topicId = params.get("topicId") || null;
  const tagValueIds = params.getAll("tag").filter(Boolean);

  try {
    if (topicId) {
      const topic = await findTopic(topicId);
      if (!topic) return errorResponse(400, ["없는 세부 주제입니다."]);
      const known = new Set(topic.tagGroups.flatMap((group) => group.values.map((value) => value.id)));
      if (tagValueIds.some((id) => !known.has(id))) {
        return errorResponse(400, ["이 세부 주제에 없는 조건 태그가 있습니다."]);
      }
    } else if (tagValueIds.length > 0) {
      return errorResponse(400, ["조건 태그로 거르려면 세부 주제를 골라 주세요."]);
    }
    return Response.json({ records: await listPublicRecords({ topicId, tagValueIds }) });
  } catch (error) {
    return serverError("public-records", error);
  }
}
