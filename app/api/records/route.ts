import { findTopic } from "@/lib/catalog";
import { errorResponse, readJson, serverError } from "@/lib/http";
import { parseNewRecord } from "@/lib/record-input";
import { createRecord } from "@/lib/records";

/** 경험 기록 작성: 성공하면 고유 주소 식별자를 돌려준다. */
export async function POST(request: Request): Promise<Response> {
  const body = await readJson(request);
  try {
    const topicId =
      typeof body === "object" && body !== null && "topicId" in body
        ? (body as { topicId: unknown }).topicId
        : undefined;
    const topic = typeof topicId === "string" ? await findTopic(topicId) : null;

    const parsed = parseNewRecord(body, topic);
    if (!parsed.ok) return errorResponse(400, parsed.errors);

    const id = await createRecord(parsed.record);
    return Response.json({ id }, { status: 201 });
  } catch (error) {
    return serverError("records:create", error);
  }
}
