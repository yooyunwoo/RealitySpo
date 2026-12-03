// 현실 리포트: 숫자 집계를 리포트 생성기에 넘겨 서술형 해설을 받는다. 서버에서만 사용.
// 생성기에는 숫자 집계만 넘긴다. 다시 한다면? 같은 자유 서술 글과 고유 주소 식별자는 넘기지 않는다.
// 리포트는 DB에 저장하지 않고 조회할 때 최신 집계로 만들며, 같은 집계 입력에 대해서만 짧게 캐시한다.
import "server-only";
import type { Aggregate, ChangeCounts, ItemStats } from "./aggregate";
import { COMMON_ITEM_INFO, WRITING_TYPE_INFO, type CommonItem, type Topic, type WritingType } from "./experience";

/** 리포트 생성기가 받는 입력: 숫자 집계와 그 집계를 설명하는 이름뿐이다. */
export type ReportInput = {
  /** 세부 주제 이름 */
  topic: string;
  /** 고른 조건 태그 (고르지 않은 그룹은 "상관없음"이라 빠진다) */
  conditions: { group: string; value: string }[];
  writingType: { id: WritingType; label: string };
  /** 응답 수 (경험 기록 수) */
  count: number;
  /** 현실 값의 분포·중앙값·범위, 난이도 점수별 건수 */
  stats: ItemStats;
  /** 예상 대비 변화 (사전 기록형만, 회고 작성형은 null) */
  changes: Partial<Record<CommonItem, ChangeCounts>> | null;
};

/** 리포트 생성기: 숫자 집계 → 글 */
export type ReportGenerator = (input: ReportInput) => Promise<string>;

export type ReportResult =
  | { status: "ready"; text: string }
  /** 응답 수가 최소 표본 수보다 적어 만들지 않음 */
  | { status: "insufficient" }
  /** 생성기 호출 실패 */
  | { status: "failed" };

// ---------------------------------------------------------------------------
// 프롬프트

const SYSTEM_PROMPT = [
  "당신은 '현실스포' 서비스에서 같은 조건의 경험 기록 집계를 한국어로 풀어 쓰는 해설자입니다.",
  "규칙:",
  "1. 입력에 있는 숫자만 쓰고, 없는 숫자·원인·사례를 지어내지 마세요.",
  "2. 평균이나 중앙값을 이 경험을 할 개인이 겪을 현실의 정답이나 예측으로 제시하지 마세요. '이 기록들에서는'처럼 모인 기록을 설명하는 말로 쓰세요.",
  "3. 응답 수가 적고, 스스로 기록을 남긴 사람들의 자발적 응답이라 전체를 대표하지 않는다는 점을 한 번 밝히세요.",
  "4. 응답 수는 사람 수가 아니라 경험 기록 수입니다. '명'이 아니라 '건'으로 세세요. 난이도는 각자의 주관적 자기평가임을 고려해 표현하세요.",
  "5. 범위가 넓으면 사람마다 차이가 컸다는 점을 짚으세요. 예상 대비 변화가 있으면 어느 쪽으로 많이 달랐는지 설명하세요.",
  "6. 3~5문장의 평범한 문단으로 쓰고, 제목·목록·마크다운·이모지는 쓰지 마세요. 명령이나 훈계하는 말투는 피하세요.",
].join("\n");

const CHANGE_WORDS: Record<CommonItem, Record<keyof ChangeCounts, string>> = {
  duration: { more: "예상보다 길었음", same: "예상과 같았음", less: "예상보다 짧았음" },
  cost: { more: "예상보다 더 들었음", same: "예상과 같았음", less: "예상보다 덜 들었음" },
  count: { more: "예상보다 많았음", same: "예상과 같았음", less: "예상보다 적었음" },
  difficulty: { more: "예상보다 어려웠음", same: "예상과 같았음", less: "예상보다 쉬웠음" },
};

function describeNumbers(input: ReportInput): string {
  const lines: string[] = [];
  lines.push(`세부 주제: ${input.topic}`);
  lines.push(
    `조건: ${input.conditions.length > 0 ? input.conditions.map((c) => `${c.group}=${c.value}`).join(", ") : "고른 조건 없음(전체)"}`,
  );
  lines.push(`작성 유형: ${input.writingType.label}`);
  lines.push(`응답 수: ${input.count}건`);

  for (const item of ["duration", "cost"] as const) {
    const stats = input.stats[item];
    if (!stats) continue;
    const { label, unit } = COMMON_ITEM_INFO[item];
    lines.push(
      `실제 ${label}(${unit}): 중앙값 ${stats.median}, 범위 ${stats.min}~${stats.max}, 분포 ${stats.values.join(", ")}`,
    );
  }
  if (input.stats.difficulty) {
    const counts = Object.entries(input.stats.difficulty.counts).map(([score, count]) => `${score}점 ${count}건`);
    lines.push(`실제 난이도(1~5점 자기평가) 건수: ${counts.join(", ")}`);
  }
  if (input.changes) {
    for (const [item, counts] of Object.entries(input.changes) as [CommonItem, ChangeCounts][]) {
      const words = CHANGE_WORDS[item];
      lines.push(
        `예상 대비 ${COMMON_ITEM_INFO[item].label} 변화: ${words.more} ${counts.more}건, ${words.same} ${counts.same}건, ${words.less} ${counts.less}건`,
      );
    }
  }
  return lines.join("\n");
}

/** 생성기에 보낼 프롬프트. 숫자 집계만 담는다. */
export function buildPrompt(input: ReportInput): { system: string; user: string } {
  return {
    system: SYSTEM_PROMPT,
    user: `다음 집계를 풀어 써 주세요.\n\n${describeNumbers(input)}`,
  };
}

// ---------------------------------------------------------------------------
// 실제 생성기: OpenAI API (키는 서버 환경변수로만 쓴다)

const DEFAULT_OPENAI_MODEL = "gpt-4.1-mini";
const OPENAI_TIMEOUT_MS = 20_000;

export const openAiReportGenerator: ReportGenerator = async (input) => {
  const apiKey = process.env.OPENAI_API_KEY;
  if (!apiKey) throw new Error("OPENAI_API_KEY가 설정되지 않았습니다.");

  const { system, user } = buildPrompt(input);
  const response = await fetch("https://api.openai.com/v1/chat/completions", {
    method: "POST",
    headers: { "content-type": "application/json", authorization: `Bearer ${apiKey}` },
    body: JSON.stringify({
      model: process.env.OPENAI_MODEL || DEFAULT_OPENAI_MODEL,
      messages: [
        { role: "system", content: system },
        { role: "user", content: user },
      ],
    }),
    signal: AbortSignal.timeout(OPENAI_TIMEOUT_MS),
  });
  if (!response.ok) throw new Error(`OpenAI 응답 ${response.status}`);

  const data = (await response.json()) as { choices?: { message?: { content?: string | null } }[] };
  const text = data.choices?.[0]?.message?.content?.trim();
  if (!text) throw new Error("OpenAI 응답에 글이 없습니다.");
  return text;
};

// ---------------------------------------------------------------------------
// 생성기 주입과 짧은 캐시

let generator: ReportGenerator = openAiReportGenerator;

/** 리포트 생성기를 바꾼다 (테스트의 가짜 생성기). null이면 OpenAI 생성기로 되돌린다. 캐시도 비운다. */
export function setReportGenerator(next: ReportGenerator | null): void {
  generator = next ?? openAiReportGenerator;
  cache.clear();
}

const CACHE_TTL_MS = 5 * 60 * 1000;
const CACHE_MAX_ENTRIES = 200;
/** 같은 집계 입력 → 글. 진행 중인 호출도 담아 동시에 온 같은 요청이 한 번만 호출하게 한다. */
const cache = new Map<string, { expiresAt: number; text: Promise<string> }>();

function generateCached(input: ReportInput): Promise<string> {
  const key = JSON.stringify(input);
  const now = Date.now();
  const hit = cache.get(key);
  if (hit && hit.expiresAt > now) return hit.text;

  const text = generator(input);
  cache.set(key, { expiresAt: now + CACHE_TTL_MS, text });
  // 실패한 결과는 캐시하지 않는다: 다음 조회에서 다시 시도한다.
  text.catch(() => {
    if (cache.get(key)?.text === text) cache.delete(key);
  });
  if (cache.size > CACHE_MAX_ENTRIES) {
    for (const [oldKey, entry] of cache) {
      if (entry.expiresAt <= now || cache.size > CACHE_MAX_ENTRIES) cache.delete(oldKey);
    }
  }
  return text;
}

// ---------------------------------------------------------------------------

/** 집계 하나(작성 유형 하나)의 생성기 입력을 만든다. 표본 부족이면 null. */
export function reportInputFor(topic: Topic, tagValueIds: string[], aggregate: Aggregate): ReportInput | null {
  if (!aggregate.sufficient || !aggregate.stats) return null;
  const chosen = new Set(tagValueIds);
  const conditions = topic.tagGroups.flatMap((group) =>
    group.values.filter((value) => chosen.has(value.id)).map((value) => ({ group: group.name, value: value.name })),
  );
  return {
    topic: topic.name,
    conditions,
    writingType: { id: aggregate.writingType, label: WRITING_TYPE_INFO[aggregate.writingType].label },
    count: aggregate.count,
    stats: aggregate.stats,
    changes: aggregate.changes,
  };
}

/** 현실 리포트를 만든다. 응답 수가 최소 표본 수보다 적으면 생성기를 부르지 않는다. */
export async function realityReport(topic: Topic, tagValueIds: string[], aggregate: Aggregate): Promise<ReportResult> {
  const input = reportInputFor(topic, tagValueIds, aggregate);
  if (!input) return { status: "insufficient" };
  try {
    return { status: "ready", text: await generateCached(input) };
  } catch (error) {
    console.error(`[report] 리포트 생성 실패: ${error instanceof Error ? error.message : "알 수 없는 오류"}`);
    return { status: "failed" };
  }
}
