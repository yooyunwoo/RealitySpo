import { flagRecord, parseFlag } from "@/lib/flags";
import { errorResponse, readJson, serverError } from "@/lib/http";

type Context = { params: Promise<{ id: string }> };

/**
 * 공개 기록 신고: { reason, detail? }
 * 접수만 하고 기록은 숨기지 않는다. 공개 기록이 아니면 접수하지 않는다.
 */
export async function POST(request: Request, context: Context): Promise<Response> {
  const { id } = await context.params;
  const parsed = parseFlag(await readJson(request));
  if (!parsed.ok) return errorResponse(400, parsed.errors);

  try {
    const result = await flagRecord(id, parsed.flag);
    switch (result.kind) {
      case "not-found":
        return errorResponse(404, ["경험 기록을 찾을 수 없습니다."]);
      case "not-public":
        return errorResponse(403, ["공개 기록에만 신고할 수 있습니다."]);
      case "flagged":
        return new Response(null, { status: 201 });
    }
  } catch (error) {
    return serverError("records:flags", error);
  }
}
