import { findCategory } from "@/lib/catalog";
import { categoryReport } from "@/lib/category-report";
import { errorResponse, serverError } from "@/lib/http";
import { isSubcategory } from "@/lib/subcategories";

/**
 * 카테고리 리포트: ?categoryId=...
 * { status: "ready", facts, report } / { status: "insufficient", facts, minSampleSize } / { status: "failed", facts }
 * 생성기 호출이 실패해도 요청 자체는 200이다: 화면은 숫자 집계를 그대로 보여 주고 요약 자리에만 실패 안내를 띄운다.
 */
export async function GET(request: Request): Promise<Response> {
  // 요청 주소는 try 밖에서 읽는다: Next.js가 빌드 때 이 응답을 미리 만들지 않도록 던지는 신호를 catch가 삼키지 않게.
  const categoryId = new URL(request.url).searchParams.get("categoryId");
  const subcategory = new URL(request.url).searchParams.get("subcategory");
  try {
    if (!categoryId) return errorResponse(400, ["카테고리를 골라 주세요."]);
    const category = await findCategory(categoryId);
    if (!category) return errorResponse(400, ["없는 경험 카테고리입니다."]);
    if (subcategory && !isSubcategory(category.id, subcategory)) return errorResponse(400, ["없는 세부 카테고리입니다."]);
    return Response.json(await categoryReport(category, subcategory));
  } catch (error) {
    return serverError("category-reports", error);
  }
}
