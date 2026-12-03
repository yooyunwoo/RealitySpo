import { errorResponse, readJson, serverError } from "@/lib/http";
import { createSuggestion, parseSuggestion } from "@/lib/suggestions";

/** 제안 접수: { kind: "category" | "topic" | "tag", content } */
export async function POST(request: Request): Promise<Response> {
  const parsed = parseSuggestion(await readJson(request));
  if (!parsed.ok) return errorResponse(400, parsed.errors);
  try {
    await createSuggestion(parsed.suggestion);
    return new Response(null, { status: 201 });
  } catch (error) {
    return serverError("suggestions", error);
  }
}
