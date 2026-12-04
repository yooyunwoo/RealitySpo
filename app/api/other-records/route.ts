import { findCategory } from "@/lib/catalog";
import { isRecordSort } from "@/lib/experience";
import { errorResponse, serverError } from "@/lib/http";
import { listPublicOtherRecords } from "@/lib/records";

/**
 * 공개된 `기타` 기록 목록: ?categoryId=...(없으면 모든 카테고리)&sort=latest|oldest|cost|duration|difficulty(없으면 최신순)
 * `기타` 기록은 세부 주제와 조건 태그가 없어 집계되지 않으므로 세부 주제별 공개 기록 목록과 따로 본다.
 */
export async function GET(request: Request): Promise<Response> {
  // 요청 주소는 try 밖에서 읽는다: Next.js가 빌드 때 이 응답을 미리 만들지 않도록 던지는 신호를 catch가 삼키지 않게.
  const params = new URL(request.url).searchParams;
  const categoryId = params.get("categoryId") || null;
  const sort = params.get("sort") || "latest";
  try {
    if (categoryId && !(await findCategory(categoryId))) return errorResponse(400, ["없는 경험 카테고리입니다."]);
    if (!isRecordSort(sort)) return errorResponse(400, ["없는 정렬 방식입니다."]);
    return Response.json({ records: await listPublicOtherRecords(categoryId, sort) });
  } catch (error) {
    return serverError("other-records", error);
  }
}
