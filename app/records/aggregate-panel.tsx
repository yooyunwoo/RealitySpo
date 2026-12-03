// 동일 조건 집계 패널. 서버 컴포넌트이며, 막대·점마다 title로 정확한 값을 보여 준다(마우스를 올리면 표시).
// 색: 현실 = accent(주황), 줄어듦 = expect(파랑), 같음 = 회색. 주황↔파랑은 색각 이상 검사(validate_palette)를 통과했다.
import type { ReactNode } from "react";
import type { Aggregate, ChangeCounts, NumericStats } from "@/lib/aggregate";
import {
  COMMON_ITEM_INFO,
  DIFFICULTY_SCALE,
  WRITING_TYPES,
  WRITING_TYPE_INFO,
  formatItemValue,
  type CommonItem,
  type WritingType,
} from "@/lib/experience";
import type { ConditionAggregate } from "@/lib/statistics";

function DotStrip({ item, stats }: { item: CommonItem; stats: NumericStats }) {
  const span = stats.max - stats.min;
  const position = (value: number) => (span === 0 ? 50 : ((value - stats.min) / span) * 100);
  return (
    <div className="space-y-1">
      <div className="relative h-6" role="img" aria-label={`${COMMON_ITEM_INFO[item].label} 분포`}>
        <div className="absolute inset-x-0 top-1/2 h-px bg-line" />
        <div
          className="absolute top-0 h-6 w-0.5 -translate-x-1/2 bg-ink"
          style={{ left: `${position(stats.median)}%` }}
          title={`중앙값 ${formatItemValue(item, stats.median)}`}
        />
        {stats.values.map((value, index) => (
          <span
            key={index}
            title={formatItemValue(item, value)}
            className="absolute top-1/2 h-3 w-3 -translate-x-1/2 -translate-y-1/2 rounded-full bg-accent ring-2 ring-card"
            style={{ left: `${position(value)}%` }}
          />
        ))}
      </div>
      <div className="flex justify-between text-xs text-muted">
        <span>{formatItemValue(item, stats.min)}</span>
        <span>{formatItemValue(item, stats.max)}</span>
      </div>
    </div>
  );
}

function NumericRow({ item, stats }: { item: CommonItem; stats: NumericStats }) {
  const unit = COMMON_ITEM_INFO[item].unit;
  return (
    <div className="space-y-2">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <span className="text-sm font-medium">{COMMON_ITEM_INFO[item].label}</span>
        <span className="text-sm">
          중앙값 <strong>{formatItemValue(item, stats.median)}</strong>
          <span className="text-muted">
            {" "}
            · 범위 {stats.min.toLocaleString("ko-KR")}~{formatItemValue(item, stats.max)}
          </span>
        </span>
      </div>
      <DotStrip item={item} stats={stats} />
      <p className="text-xs text-muted">
        응답 값: {stats.values.map((value) => value.toLocaleString("ko-KR")).join(" · ")}
        {unit}
      </p>
    </div>
  );
}

function DifficultyBars({ counts }: { counts: Record<1 | 2 | 3 | 4 | 5, number> }) {
  const max = Math.max(...Object.values(counts), 1);
  return (
    <div className="space-y-2">
      <span className="text-sm font-medium">난이도 분포</span>
      <div className="flex h-24 items-end gap-0.5" role="img" aria-label="난이도 점수별 응답 수">
        {DIFFICULTY_SCALE.map(({ score, description }) => {
          const count = counts[score as keyof typeof counts];
          return (
            <div key={score} className="flex h-full flex-1 flex-col items-center justify-end gap-1">
              <span className="text-xs">{count}</span>
              <div
                title={`${score}점(${description}): ${count}건`}
                className="w-full rounded-t bg-accent"
                style={{ height: `${(count / max) * 70}%`, minHeight: count > 0 ? 4 : 0 }}
              />
            </div>
          );
        })}
      </div>
      <div className="flex gap-0.5 border-t border-line pt-1 text-xs text-muted">
        {DIFFICULTY_SCALE.map(({ score }) => (
          <span key={score} className="flex-1 text-center">
            {score}점
          </span>
        ))}
      </div>
    </div>
  );
}

const CHANGE_LABELS: Record<CommonItem, Record<keyof ChangeCounts, string>> = {
  duration: { more: "더 길었음", same: "같았음", less: "더 짧았음" },
  cost: { more: "더 들었음", same: "같았음", less: "덜 들었음" },
  difficulty: { more: "더 어려웠음", same: "같았음", less: "더 쉬웠음" },
};

const CHANGE_COLOR: Record<keyof ChangeCounts, string> = {
  more: "bg-accent",
  same: "bg-[#c9c4bb]",
  less: "bg-expect",
};

function ChangeBar({ item, counts }: { item: CommonItem; counts: ChangeCounts }) {
  const total = counts.more + counts.same + counts.less;
  const order: (keyof ChangeCounts)[] = ["less", "same", "more"];
  return (
    <div className="space-y-1">
      <span className="text-sm font-medium">{COMMON_ITEM_INFO[item].label}</span>
      <div className="flex h-3 gap-0.5 overflow-hidden rounded" role="img" aria-label={`${COMMON_ITEM_INFO[item].label} 예상 대비 변화`}>
        {order
          .filter((key) => counts[key] > 0)
          .map((key) => (
            <div
              key={key}
              title={`${CHANGE_LABELS[item][key]}: ${counts[key]}건`}
              className={CHANGE_COLOR[key]}
              style={{ width: `${(counts[key] / total) * 100}%` }}
            />
          ))}
      </div>
      <div className="flex flex-wrap gap-x-3 text-xs">
        {order.map((key) => (
          <span key={key} className="flex items-center gap-1">
            <span className={`inline-block h-2 w-2 rounded-full ${CHANGE_COLOR[key]}`} />
            {CHANGE_LABELS[item][key]} {counts[key]}건
          </span>
        ))}
      </div>
    </div>
  );
}

function AggregateCard({
  aggregate,
  items,
  minSampleSize,
  report,
}: {
  aggregate: Aggregate;
  items: CommonItem[];
  minSampleSize: number;
  report?: ReactNode;
}) {
  const label = WRITING_TYPE_INFO[aggregate.writingType].label;
  return (
    <section className="space-y-5 rounded-2xl border border-line bg-card p-4 sm:p-5">
      <header className="flex items-baseline justify-between gap-2">
        <h3 className="font-bold">{label}</h3>
        <span className="text-sm text-muted">응답 {aggregate.count}건</span>
      </header>

      {!aggregate.sufficient || !aggregate.stats ? (
        <p className="rounded-lg bg-paper px-3 py-3 text-sm text-muted">
          <strong className="text-ink">표본 부족</strong> · 같은 조건의 {label} 공개 기록이 {minSampleSize}건 이상 모이면
          분포와 중앙값을 보여 줍니다. 지금은 아래 개별 기록을 참고해 주세요.
        </p>
      ) : (
        <>
          {report}
          <p className="text-xs text-muted">실제로 겪은 현실 값 기준</p>
          {items.includes("duration") && aggregate.stats.duration && (
            <NumericRow item="duration" stats={aggregate.stats.duration} />
          )}
          {items.includes("cost") && aggregate.stats.cost && <NumericRow item="cost" stats={aggregate.stats.cost} />}
          {items.includes("difficulty") && aggregate.stats.difficulty && (
            <DifficultyBars counts={aggregate.stats.difficulty.counts} />
          )}
          {aggregate.changes && Object.keys(aggregate.changes).length > 0 && (
            <div className="space-y-3 border-t border-line pt-4">
              <p className="text-sm font-bold">예상 대비 변화</p>
              {items.map((item) =>
                aggregate.changes?.[item] ? <ChangeBar key={item} item={item} counts={aggregate.changes[item]} /> : null,
              )}
            </div>
          )}
        </>
      )}
    </section>
  );
}

export function AggregatePanel({
  data,
  items,
  reports,
}: {
  data: ConditionAggregate;
  items: CommonItem[];
  /** 작성 유형별 현실 리포트 영역 (표본이 충분한 카드에만 보인다) */
  reports?: Partial<Record<WritingType, ReactNode>>;
}) {
  return (
    <section className="space-y-4">
      <div>
        <h2 className="text-lg font-bold">같은 조건의 현실</h2>
        <p className="mt-1 text-sm text-muted">
          작성 유형별로 따로 모았습니다. 예상 대비 변화는 경험 전에 예상을 남긴 사전 기록형만 보여 줍니다.
        </p>
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        {WRITING_TYPES.map((type) => (
          <AggregateCard
            key={type}
            aggregate={data.byWritingType[type]}
            items={items}
            minSampleSize={data.minSampleSize}
            report={reports?.[type]}
          />
        ))}
      </div>
      <p className="rounded-lg border border-line px-4 py-3 text-xs text-muted">
        스스로 기록을 남긴 소수의 응답이라 전체를 대표하지 않고, 몇 건만으로도 결과가 크게 달라집니다. 중앙값은 내가 겪을
        현실의 정답이 아니라 참고 값입니다. 난이도는 각자의 주관적 자기평가입니다.
      </p>
    </section>
  );
}
