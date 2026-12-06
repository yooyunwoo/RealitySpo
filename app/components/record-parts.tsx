// 경험 기록을 보여 주는 조각들. 상태가 없어서 서버·클라이언트 컴포넌트 어디서든 쓸 수 있다.
import Link from "next/link";
import { SavePreparation } from "./save-preparation";
import { guideFor, guideItemMap } from "@/lib/category-guide";
import {
  COMMON_ITEM_INFO,
  DIFFICULTY_SCALE,
  WRITING_TYPE_INFO,
  describeChange,
  formatItemValue,
  recordTitle,
  type CommonItem,
  type ItemValues,
  type OtherContent,
  type PublicRecord,
} from "@/lib/experience";

type Labels = Partial<Record<CommonItem, { label: string; unit: string }>>;

function valueText(values: ItemValues | null, item: CommonItem, unit?: string): string {
  const value = values?.[item];
  if (value === undefined) return "—";
  const text = formatItemValue(item, value, unit);
  if (item !== "difficulty") return text;
  const description = DIFFICULTY_SCALE.find((step) => step.score === value)?.description;
  return description ? `${text} · ${description}` : text;
}

const CHANGE_STYLE = {
  more: "text-accent",
  less: "text-expect",
  same: "text-muted",
} as const;

function ChangeText({ item, expected, actual, unit }: { item: CommonItem; expected?: number; actual?: number; unit?: string }) {
  if (expected === undefined || actual === undefined) return <span className="text-muted">—</span>;
  const change = describeChange(item, expected, actual, unit);
  return <span className={`font-medium ${CHANGE_STYLE[change.direction]}`}>{change.text}</span>;
}

/**
 * 공통 항목별 사전 예상 · 현실 · 차이.
 * 넓은 화면에서는 표로, 휴대폰처럼 좁은 화면에서는 항목마다 카드로 세로로 쌓아 보여 준다.
 */
export function ComparisonTable({
  items,
  expectation,
  reality,
  labels,
  realityOnly = false,
  embedded = false,
}: {
  items: CommonItem[];
  expectation: ItemValues;
  reality: ItemValues | null;
  /** 카테고리마다 다른 항목 이름·단위 */
  labels?: Labels;
  realityOnly?: boolean;
  embedded?: boolean;
}) {
  const label = (item: CommonItem) => labels?.[item]?.label ?? COMMON_ITEM_INFO[item].label;
  const unit = (item: CommonItem) => labels?.[item]?.unit;
  if (realityOnly) {
    return (
      <dl className={embedded ? "grid grid-cols-1 gap-3 sm:grid-cols-3" : "space-y-2 rounded-2xl border border-line bg-card p-4 text-sm"}>
        {items.map((item) => (
          <div key={item} className={embedded ? "rounded-lg bg-paper px-4 py-3" : "flex justify-between gap-3"}>
            <dt className={embedded ? "text-xs text-muted" : "font-medium"}>{label(item)}</dt>
            <dd className={embedded ? "mt-1 font-semibold" : undefined}>{valueText(reality, item, unit(item))}</dd>
          </div>
        ))}
      </dl>
    );
  }
  return (
    <>
      <ul className="divide-y divide-line rounded-2xl border border-line bg-card sm:hidden">
        {items.map((item) => (
          <li key={item} className="space-y-2 p-4">
            <div className="flex items-baseline justify-between gap-3">
              <span className="font-bold">{label(item)}</span>
              <span className="text-right text-sm">
                <ChangeText item={item} expected={expectation[item]} actual={reality?.[item]} unit={unit(item)} />
              </span>
            </div>
            <dl className="grid grid-cols-[auto_1fr] gap-x-3 gap-y-1 text-sm">
              <dt className="font-medium text-expect">사전 예상</dt>
              <dd>{valueText(expectation, item, unit(item))}</dd>
              <dt className="font-medium text-accent">현실</dt>
              <dd>{valueText(reality, item, unit(item))}</dd>
            </dl>
          </li>
        ))}
      </ul>
      <div className="hidden overflow-x-auto rounded-2xl border border-line bg-card sm:block">
        <table className="w-full text-left text-sm">
          <thead className="border-b border-line">
            <tr>
              <th className="px-4 py-3 font-medium text-muted">항목</th>
              <th className="px-4 py-3 font-medium text-expect">사전 예상</th>
              <th className="px-4 py-3 font-medium text-accent">현실</th>
              <th className="px-4 py-3 font-medium text-muted">차이</th>
            </tr>
          </thead>
          <tbody>
            {items.map((item) => (
              <tr key={item} className="border-b border-line last:border-0">
                <th className="px-4 py-3 font-medium">{label(item)}</th>
                <td className="px-4 py-3">{valueText(expectation, item, unit(item))}</td>
                <td className="px-4 py-3">{valueText(reality, item, unit(item))}</td>
                <td className="px-4 py-3">
                  <ChangeText item={item} expected={expectation[item]} actual={reality?.[item]} unit={unit(item)} />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </>
  );
}

/** `기타` 기록의 서술형 사전 예상 · 현실 */
export function TextComparison({ other, embedded = false, source }: { other: OtherContent; embedded?: boolean; source?: { id: string; title: string } }) {
  return (
    <div className={embedded ? "space-y-5" : `grid gap-3 ${other.expectationText ? "sm:grid-cols-2" : ""}`}>
      {other.expectationText && <section className={embedded ? "border-t border-line pt-5" : "rounded-2xl border border-line bg-card p-4 sm:p-5"}>
        <h3 className="mb-1 text-sm font-bold text-expect">사전 예상</h3>
        <p className="whitespace-pre-wrap text-sm">{other.expectationText}</p>
      </section>}
      <section className={embedded ? "border-t border-line pt-5" : "rounded-2xl border border-line bg-card p-4 sm:p-5"}>
        <h3 className="mb-1 text-sm font-bold text-accent">현실</h3>
        {other.answers.length === 0 && !other.realityText && <p className="text-sm text-muted">아직 추가하지 않았습니다.</p>}
        {other.answers.length > 0 && (
          <dl className="space-y-4 text-sm">
            {other.answers.map(({ question, answer }) => (
              <div key={question}>
                <dt className="text-xs font-medium leading-relaxed text-muted">{question}</dt>
                <dd className="mt-1.5 whitespace-pre-wrap text-base font-medium leading-relaxed text-ink">{answer}</dd>
                {source && answer.trim() && <SavePreparation text={answer} sourceId={source.id} sourceTitle={source.title} />}
              </div>
            ))}
          </dl>
        )}
        {other.realityText && <><p className="mt-2 whitespace-pre-wrap text-sm">{other.realityText}</p>{source && <SavePreparation text={other.realityText} sourceId={source.id} sourceTitle={source.title} />}</>}
      </section>
    </div>
  );
}

/** 기록 비교 영역: 세부 주제 기록은 공통 항목 표, 카테고리 기록은 적은 숫자 표와 글 */
export function RecordComparison({
  record,
  embedded = false,
  source,
}: {
  embedded?: boolean;
  source?: { id: string; title: string };
  record: {
    category: { id: string };
    topic: { items: CommonItem[] } | null;
    other: OtherContent | null;
    expectation: ItemValues;
    reality: ItemValues | null;
    writingType: "pre-record" | "retrospective";
  };
}) {
  const realityOnly = record.writingType === "retrospective" && Object.keys(record.expectation).length === 0;
  if (record.other) {
    const items = guideFor(record.category.id)
      .items.map(({ item }) => item)
      .filter((item) => record.expectation[item] !== undefined || record.reality?.[item] !== undefined);
    return (
      <div className="space-y-3">
        {items.length > 0 && (
          <ComparisonTable
            items={items}
            expectation={record.expectation}
            reality={record.reality}
            labels={guideItemMap(record.category.id)}
            realityOnly={realityOnly}
            embedded={embedded}
          />
        )}
        <TextComparison other={record.other} embedded={embedded} source={source} />
      </div>
    );
  }
  return <ComparisonTable items={record.topic?.items ?? []} expectation={record.expectation} reality={record.reality} realityOnly={realityOnly} />;
}

/** 이 기록이 속한 카테고리의 리포트로 */
export function CategoryReportLink({ category }: { category: { id: string; name: string } }) {
  return (
    <Link
      href={`/records?categoryId=${encodeURIComponent(category.id)}`}
      className="inline-block text-sm font-medium underline underline-offset-4 hover:text-accent"
    >
      {category.name} 리포트 보기 →
    </Link>
  );
}

export function TagChips({ tags }: { tags: PublicRecord["tags"] }) {
  return (
    <>
      {tags.map((tag) => (
        <span key={tag.valueId} className="rounded-full border border-line px-3 py-1 text-muted">
          {tag.groupName}: {tag.valueName}
        </span>
      ))}
    </>
  );
}

function publicMeta(record: PublicRecord): string {
  const parts = [`작성일 ${record.createdDate}`];
  if (record.daysFromExpectationToReality !== null) {
    parts.push(`사전 예상 후 ${record.daysFromExpectationToReality}일 뒤 현실 추가`);
  }
  return parts.join(" · ");
}

/** 공개 기록 하나. compact이면 목록용으로 제목을 고유 주소 링크로 보여 준다. */
export function PublicRecordView({ record, compact = false }: { record: PublicRecord; compact?: boolean }) {
  const title = recordTitle(record);
  const preview = record.other?.answers.find(({ answer }) => answer.trim())?.answer || record.other?.realityText || record.retryAdvice;
  return (
    <article>
      {compact && <div className="space-y-2 sm:hidden">
        <p className="text-xs text-muted">{record.category.name}{record.subcategory && ` · ${record.subcategory}`}</p>
        <h2 className="font-bold"><Link href={`/records/${record.id}`} className="hover:underline">{title}</Link></h2>
        {preview && <p className="line-clamp-2 whitespace-pre-wrap text-sm leading-relaxed text-muted">{preview}</p>}
        <Link href={`/records/${record.id}`} className="inline-block text-sm font-medium underline underline-offset-4">자세히 보기</Link>
      </div>}
      <div className={compact ? "hidden space-y-4 sm:block" : "space-y-4"}>
      <header className="space-y-2">
        {/* 목록에서도 `기타` 기록은 세부 주제가 없으니 어느 카테고리인지 함께 보여 준다. */}
        {(!compact || record.other) && <p className="text-sm text-muted">{record.category.name}{record.subcategory && ` · ${record.subcategory}`}</p>}
        {compact ? (
          <h2 className="font-bold">
            <Link href={`/records/${record.id}`} className="hover:underline">
              {title}
            </Link>
          </h2>
        ) : (
          <h1 className="text-2xl font-bold">{title}</h1>
        )}
        <div className="flex flex-wrap gap-2 text-sm">
          <span className="rounded-full bg-ink px-3 py-1 text-paper">{WRITING_TYPE_INFO[record.writingType].label}</span>
          <TagChips tags={record.tags} />
        </div>
        <p className="text-xs text-muted">{publicMeta(record)}</p>
      </header>
      <RecordComparison record={record} source={compact ? undefined : { id: record.id, title }} />
      {!compact && record.other && <CategoryReportLink category={record.category} />}
      {record.retryAdvice && (
        <section className="rounded-2xl border border-line bg-card p-4 sm:p-5">
          <h3 className="mb-1 text-sm font-bold">다시 한다면?</h3>
          <p className="whitespace-pre-wrap text-sm">{record.retryAdvice}</p>
          {!compact && <SavePreparation text={record.retryAdvice} sourceId={record.id} sourceTitle={title} />}
        </section>
      )}
      </div>
    </article>
  );
}
