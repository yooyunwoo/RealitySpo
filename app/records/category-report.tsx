"use client";
// 카테고리 리포트 카드. 요약 버튼을 눌러야 AI가 비슷한 경험끼리 묶고 묶음마다 꼭 알아야 할 한 줄을 쓴다.
// (누르기 전에는 생성기를 부르지 않는다.) 퍼센트는 서버가 센 값이다.
// 한눈에 볼 핵심만 펼쳐 두고, 좋았던 점·아쉬웠던 점과 묶인 기록은 눌러서 본다.
// 기록에 이름이 나온 가게·서비스가 있으면 그 사이트를 함께 걸어 준다 (없으면 그 자리를 아예 비운다).
import { useState } from "react";
import type { CategoryReportResult, ExperienceGroup, ItemChange, Place } from "@/lib/category-report";

const WORDS: Record<ItemChange["item"], { more: string; same: string; less: string }> = {
  duration: { more: "예상보다 오래 걸림", same: "예상과 같음", less: "예상보다 빨리 끝남" },
  cost: { more: "예상보다 더 듦", same: "예상과 같음", less: "예상보다 덜 듦" },
  count: { more: "예상보다 많음", same: "예상과 같음", less: "예상보다 적음" },
  difficulty: { more: "예상보다 어려움", same: "예상과 같음", less: "예상보다 쉬움" },
};

const formatNumber = (value: number) => Number(value.toFixed(1)).toLocaleString("ko-KR");

function headline(change: ItemChange): string {
  const values = `${formatNumber(change.expectedMedian)}${change.unit} → ${formatNumber(change.actualMedian)}${change.unit}`;
  return `${change.label} 중앙값 ${values} · ${change.compared}건 중 ${WORDS[change.item].more} ${change.more}건, ${WORDS[change.item].same} ${change.same}건, ${WORDS[change.item].less} ${change.less}건`;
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
          {group.actualStats.length > 0 ? (
            <div className="space-y-1 rounded-lg bg-paper p-3 text-sm">
              {group.actualStats.map((stat) => (
                <div key={stat.item}>
                  <p><span className="font-medium">실제 {stat.label}</span> · 중앙값 {formatNumber(stat.median)}{stat.unit} · 범위 {formatNumber(stat.min)}~{formatNumber(stat.max)}{stat.unit} · {stat.count}건</p>
                  {stat.distribution && <p className="text-xs text-muted">1~5점 자기평가: {stat.distribution.map((count, index) => `${index + 1}점 ${count}건`).join(" · ")}</p>}
                </div>
              ))}
            </div>
          ) : <p className="text-xs text-muted">실제 수치를 요약할 기록이 아직 부족해요.</p>}
        </summary>
        <div className="mt-3 space-y-3 rounded-lg bg-paper p-3">
          <div className="grid gap-3 sm:grid-cols-2">
            <Points title="좋았던 점" points={group.good} tone="text-expect" />
            <Points title="아쉬웠던 점" points={group.bad} tone="text-accent" />
          </div>
          <Points title="이렇게 해 보세요" points={group.tips} tone="text-ink" />
          {group.changes.length > 0 && <div><h4 className="mb-1 text-xs font-bold">사전 예상과 실제 비교</h4>{group.changes.map((change) => <p key={change.item} className="text-xs text-muted">{headline(change)}</p>)}</div>}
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

/** 묶음들에 나온 곳을 한데 모은다: 같은 이름은 한 번만, 어느 경험에서 나왔는지 함께. */
function collectPlaces(groups: ExperienceGroup[]): (Place & { from: string[] })[] {
  const places = new Map<string, Place & { from: string[] }>();
  for (const group of groups) {
    for (const place of group.places) {
      const key = place.name.replace(/\s+/g, "").toLowerCase();
      const found = places.get(key);
      if (found) found.from.push(group.name);
      else places.set(key, { ...place, from: [group.name] });
    }
  }
  return [...places.values()];
}

function Places({ groups }: { groups: ExperienceGroup[] }) {
  const places = collectPlaces(groups);
  if (places.length === 0) return null;
  return (
    <div className="border-t border-line pt-4">
      <h3 className="mb-2 text-sm font-bold">기록에 나온 곳</h3>
      <ul className="grid gap-2 sm:grid-cols-2">
        {places.map((place) => (
          <li key={place.url + place.name}>
            <a
              href={place.url}
              target="_blank"
              rel="noopener noreferrer nofollow"
              className="block rounded-lg bg-paper px-3 py-2 hover:bg-accent-soft"
            >
              <span className="block text-sm font-medium">{place.name} ↗</span>
              <span className="block text-xs text-muted">{place.from.join(", ")} 기록에서 나왔어요</span>
            </a>
          </li>
        ))}
      </ul>
    </div>
  );
}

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
      {result.groups.length > 0 && <p className="text-xs text-muted">자발적으로 남긴 기록을 요약한 결과이며, 개인의 경험과 다를 수 있습니다. 항목별 응답 수는 서로 다를 수 있습니다.</p>}
      <Places groups={result.groups} />
    </>
  );
}

export function CategoryReport({
  category,
  count,
}: {
  category: { id: string; name: string };
  /** 이 카테고리의 공개 기록 수 */
  count: number;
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
    </section>
  );
}
