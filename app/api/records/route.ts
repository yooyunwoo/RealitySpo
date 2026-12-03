import { findCategory, findTopic } from "@/lib/catalog";
import { errorResponse, readJson, serverError } from "@/lib/http";
import { parseNewRecord, type RecordTarget } from "@/lib/record-input";
import { createRecord } from "@/lib/records";

/** 요청이 가리키는 세부 주제, 또는 topicId 없이 categoryId만 있으면 그 카테고리의 `기타` */
async function findTarget(body: unknown): Promise<RecordTarget> {
  if (typeof body !== "object" || body === null) return null;
  const { topicId, categoryId } = body as { topicId?: unknown; categoryId?: unknown };
  if (typeof topicId === "string") {
    const topic = await findTopic(topicId);
    return topic ? { kind: "topic", topic } : null;
  }
  if ((topicId === undefined || topicId === null) && typeof categoryId === "string") {
    const category = await findCategory(categoryId);
    return category ? { kind: "other", categoryId: category.id } : null;
  }
  return null;
}

/** 경험 기록 작성: 성공하면 고유 주소 식별자를 돌려준다. */
export async function POST(request: Request): Promise<Response> {
  const body = await readJson(request);
  try {
    const parsed = parseNewRecord(body, await findTarget(body));
    if (!parsed.ok) return errorResponse(400, parsed.errors);

    const id = await createRecord(parsed.record);
    return Response.json({ id }, { status: 201 });
  } catch (error) {
    return serverError("records:create", error);
  }
}
