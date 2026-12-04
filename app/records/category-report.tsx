"use client";
// 카테고리 리포트 카드. 요약 버튼을 눌러야 AI가 비슷한 경험끼리 묶고 묶음마다 꼭 알아야 할 한 줄을 쓴다.
// (누르기 전에는 생성기를 부르지 않는다.) 퍼센트는 서버가 센 값이다.
// 한눈에 볼 핵심만 펼쳐 두고, 좋았던 점·아쉬웠던 점과 묶인 기록은 눌러서 본다.
import { useState } from "react";
import type { ReferenceLink } from "@/lib/category-guide";
import type { CategoryReportResult, ExperienceGroup, ItemChange } from "@/lib/category-report";

const WORDS: Record<ItemChange["item"], { more: string; same: string; less: string }> = {
  duration: { more: "예상보다 오래 걸림", same: "예상과 같음", less: "예상보다 빨리 끝남" },
  cost: { more: "예상보다 더 듦", same: "예상과 같음", less: "예상보다 덜 듦" },
  count: { more: "예상보다 많음", same: "예상과 같음", less: "예상보다 적음" },
  difficulty: { more: "예상보다 어려움", same: "예상과 같음", less: "예상보다 쉬움" },
};

const formatNumber = (value: number) => Number(value.toFixed(1)).toLocaleString("ko-KR");

/** 예상과 실제의 중앙값과, 가장 많은 쪽의 비율: "본 집 수 3곳 → 9곳 · 75% 예상보다 많음" */
function headline(change: ItemChange): string {
  const top = (["more", "less", "same"] as const).toSorted((a, b) => change[b] - change[a])[0];
  const values = `${formatNumber(change.expectedMedian)}${change.unit} → ${formatNumber(change.actualMedian)}${change.unit}`;
  return `${change.label} ${values} · ${Math.round((change[top] / change.compared) * 100)}% ${WORDS[change.item][top]}`;
}

function Points({ title, points, tone }: { title: string; points: string[]; tone: string }) {
  if (points.length === 0) return null;
  return (
    <div>
      <h4 className={`mb-1 text-xs font-bold ${tone}`}>{title}</h4>
      <ul className="list-disc space-y-0.5 pl-5 text-sm">
        {points.map((point) => (
          <li key={point}>{point}</li>
        ))}
      </ul>
    </div>
  );
}

function Group({ group }: { group: ExperienceGroup }) {
  return (
    <li className="py-4 first:pt-0 last:pb-0">
      <details className="group">
        <summary className="cursor-pointer list-none space-y-1.5">
          <div className="flex items-baseline justify-between gap-3">
            <h3 className="font-bold">
              {group.name} <span className="text-sm font-normal text-muted">{group.count}건</span>
            </h3>
            <span className="shrink-0 text-xs text-muted group-open:hidden">자세히 ▾</span>
            <span className="hidden shrink-0 text-xs text-muted group-open:inline">접기 ▴</span>
          </div>
          <p>{group.keyPoint}</p>
          {group.changes.length > 0 && (
            <p className="flex flex-wrap gap-x-3 gap-y-1 text-xs font-medium text-accent">
              {group.changes.map((change) => (
                <span
                  key={change.item}
                  title={`예상·실제는 중앙값. ${change.compared}건 중 ${WORDS[change.item].more} ${change.more}건, ${WORDS[change.item].same} ${change.same}건, ${WORDS[change.item].less} ${change.less}건`}
                >
                  {headline(change)}
                </span>
              ))}
            </p>
          )}
        </summary>
        <div className="mt-3 space-y-3 rounded-lg bg-paper p-3">
          <div className="grid gap-3 sm:grid-cols-2">
            <Points title="좋았던 점" points={group.good} tone="text-expect" />
            <Points title="아쉬웠던 점" points={group.bad} tone="text-accent" />
          </div>
          <Points title="이렇게 해 보세요" points={group.tips} tone="text-ink" />
          <p className="text-xs text-muted">묶인 기록: {group.titles.join(", ")}</p>
        </div>
      </details>
    </li>
  );
}

type SummaryState =
  | { kind: "idle" }
  | { kind: "loading" }
  | { kind: "error" }
  | { kind: "done"; result: CategoryReportResult };

function Summary({ result }: { result: CategoryReportResult }) {
  if (result.status === "insufficient") {
    return <p className="text-sm text-muted">공개 기록이 {result.minSampleSize}건 이상 모이면 요약할 수 있습니다.</p>;
  }
  if (result.status === "failed") return <p className="text-sm text-muted">지금은 요약을 만들지 못했습니다.</p>;
  return (
    <>
      {result.groups.length === 0 ? (
        <p className="text-sm text-muted">아직 비슷한 경험끼리 묶을 만큼 기록이 모이지 않았습니다.</p>
      ) : (
        <ul className="divide-y divide-line">
          {result.groups.map((group) => (
            <Group key={group.name} group={group} />
          ))}
        </ul>
      )}
      {result.others.length > 0 && (
        <p className="border-t border-line pt-3 text-xs text-muted">그 밖의 경험: {result.others.join(", ")}</p>
      )}
    </>
  );
}

export function CategoryReport({
  category,
  count,
  links,
}: {
  category: { id: string; name: string };
  /** 이 카테고리의 공개 기록 수 */
  count: number;
  links: ReferenceLink[];
}) {
  const [state, setState] = useState<SummaryState>({ kind: "idle" });

  async function summarize() {
    setState({ kind: "loading" });
    try {
      const response = await fetch(`/api/category-reports?categoryId=${encodeURIComponent(category.id)}`);
      if (!response.ok) throw new Error(String(response.status));
      setState({ kind: "done", result: (await response.json()) as CategoryReportResult });
    } catch {
      setState({ kind: "error" });
    }
  }

  return (
    <section className="space-y-4 rounded-2xl border border-line bg-card p-4 sm:p-6">
      <header className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="text-lg font-bold">{category.name} 한눈에 보기</h2>
          <p className="text-xs text-muted">공개 기록 {count}건</p>
        </div>
        {state.kind !== "done" && (
          <button
            type="button"
            onClick={summarize}
            disabled={state.kind === "loading"}
            className="rounded-full bg-accent px-4 py-2 text-sm font-medium text-white disabled:opacity-60"
          >
            {state.kind === "loading" ? "요약하는 중…" : "AI 요약 보기"}
          </button>
        )}
      </header>

      {state.kind === "idle" && (
        <p className="text-sm text-muted">버튼을 누르면 AI가 비슷한 경험끼리 묶어 꼭 알아야 할 점을 정리합니다.</p>
      )}
      {state.kind === "loading" && <p className="text-sm text-muted">기록을 읽고 요약하고 있습니다. 잠시만 기다려 주세요.</p>}
      {state.kind === "error" && <p className="text-sm text-muted">요약을 불러오지 못했습니다. 다시 눌러 주세요.</p>}
      {state.kind === "done" && <Summary result={state.result} />}
      {links.length > 0 && (
        <div className="border-t border-line pt-4">
          <h3 className="mb-2 text-sm font-bold">참고하면 좋은 곳</h3>
          <ul className="grid gap-2 sm:grid-cols-2">
            {links.map((link) => (
              <li key={link.url}>
                <a
                  href={link.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="block rounded-lg bg-paper px-3 py-2 hover:bg-accent-soft"
                >
                  <span className="block text-sm font-medium">{link.name} ↗</span>
                  <span className="block text-xs text-muted">{link.description}</span>
                </a>
              </li>
            ))}
          </ul>
        </div>
      )}
    </section>
  );
}
