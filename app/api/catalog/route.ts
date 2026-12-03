import { getCatalog } from "@/lib/catalog";
import { serverError } from "@/lib/http";

/** 카탈로그 조회: 경험 카테고리 > 세부 주제 > 공통 항목·조건 태그 */
export async function GET(request: Request): Promise<Response> {
  // 요청 정보를 읽으면 Next.js가 이 응답을 빌드 때 미리 만들어 두지 않고 요청마다 만든다.
  // 그래서 운영자가 DB에서 카탈로그를 바꾸면 바로 반영된다.
  void request.headers;
  try {
    return Response.json({ categories: await getCatalog() });
  } catch (error) {
    return serverError("catalog", error);
  }
}
