// 카테고리 리포트 카드. 서버 컴포넌트: 숫자는 서버가 센 값, 요약·좋은 점·아쉬운 점은 AI가 공개 기록의 글로 쓴 것.
import { connection } from "next/server";
import { categoryReport, type ItemChange } from "@/lib/category-report";

const WORDS: Record<ItemChange["item"], { more: string; same: string; less: string }> = {
  duration: { more: "예상보다 오래 걸림", same: "예상과 같음", less: "예상보다 빨리 끝남" },
  cost: { more: "예상보다 더 듦", same: "예상과 같음", less: "예상보다 덜 듦" },
  difficulty: { more: "예상보다 어려움", same: "예상과 같음", less: "예상보다 쉬움" },
};

/** 가장 많은 쪽을 퍼센트로: "기간 · 67%가 예상보다 오래 걸림" */
function headline(change: ItemChange): string {
  const order = (["more", "less", "same"] as const).toSorted((a, b) => change[b] - change[a]);
  const top = order[0];
  return `${Math.round((change[top] / change.compared) * 100)}%가 ${WORDS[change.item][top]}`;
}

function Points({ title, points, tone }: { title: string; points: string[]; tone: string }) {
  if (points.length === 0) return null;
  return (
    <div>
      <h3 className={`mb-2 text-sm font-bold ${tone}`}>{title}</h3>
      <ul className="list-disc space-y-1 pl-5 text-sm">
        {points.map((point) => (
          <li key={point}>{point}</li>
        ))}
      </ul>
    </div>
  );
}

export async function CategoryReport({ category }: { category: { id: string; name: string } }) {
  await connection();
  const result = await categoryReport(category);
  const { facts } = result;

  return (
    <section className="space-y-4 rounded-2xl border border-line bg-card p-4 sm:p-6">
      <header className="flex flex-wrap items-baseline justify-between gap-2">
        <h2 className="text-lg font-bold">{category.name} 리포트</h2>
        <span className="text-xs text-muted">공개 기록 {facts.count}건 · AI 요약</span>
      </header>

      {facts.changes.length > 0 && (
        <ul className="grid gap-2 sm:grid-cols-3">
          {facts.changes.map((change) => (
            <li
              key={change.item}
              className="rounded-lg bg-paper px-3 py-2"
              title={`${change.compared}건 중 ${WORDS[change.item].more} ${change.more}건, ${WORDS[change.item].same} ${change.same}건, ${WORDS[change.item].less} ${change.less}건`}
            >
              <span className="block text-xs text-muted">{change.label}</span>
              <span className="text-sm font-medium">{headline(change)}</span>
            </li>
          ))}
        </ul>
      )}

      {result.status === "insufficient" && (
        <p className="text-sm text-muted">공개 기록이 {result.minSampleSize}건 이상 모이면 리포트가 만들어집니다.</p>
      )}
      {result.status === "failed" && <p className="text-sm text-muted">지금은 리포트를 만들지 못했습니다.</p>}
      {result.status === "ready" && (
        <>
          <p className="leading-relaxed">{result.report.summary}</p>
          <div className="grid gap-4 sm:grid-cols-2">
            <Points title="좋았던 점" points={result.report.good} tone="text-expect" />
            <Points title="아쉬웠던 점" points={result.report.bad} tone="text-accent" />
          </div>
        </>
      )}
    </section>
  );
}

export function CategoryReportLoading() {
  return <p className="rounded-2xl border border-line bg-card p-4 text-sm text-muted sm:p-6">리포트를 만드는 중…</p>;
}
