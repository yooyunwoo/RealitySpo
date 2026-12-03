import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { PublicRecordView } from "@/app/components/record-parts";
import { getCatalog, withTopics } from "@/lib/catalog";
import { WRITING_TYPES } from "@/lib/experience";
import { PUBLIC_LIST_LIMIT, listPublicRecords } from "@/lib/records";
import { aggregateConditions } from "@/lib/statistics";
import { AggregatePanel } from "./aggregate-panel";
import { RealityReport, RealityReportLoading } from "./reality-report";
import { RecordFilter } from "./record-filter";

export const metadata: Metadata = { title: "공개 기록 · 현실스포" };

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

function asList(value: string | string[] | undefined): string[] {
  if (value === undefined) return [];
  return (Array.isArray(value) ? value : [value]).filter(Boolean);
}

async function FilteredRecords({ searchParams }: { searchParams: SearchParams }) {
  const params = await searchParams;
  // 공개 기록은 세부 주제별로 본다. `기타` 기록은 집계 대상이 아니라 여기 나오지 않고 /records/other에서 따로 본다.
  const categories = withTopics(await getCatalog());
  const topics = categories.flatMap((category) => category.topics);

  // 주소에 세부 주제가 없거나 없는 주제면 첫 세부 주제를 보여 준다.
  const requestedTopicId = asList(params.topicId)[0];
  const topic = topics.find((candidate) => candidate.id === requestedTopicId) ?? topics[0];
  if (!topic) return <p className="text-muted">아직 등록된 세부 주제가 없습니다.</p>;

  // 이 세부 주제에 있는 조건 태그만 쓴다.
  const known = new Set(topic.tagGroups.flatMap((group) => group.values.map((value) => value.id)));
  const tagValueIds = asList(params.tag).filter((id) => known.has(id));
  const [records, aggregate] = await Promise.all([
    listPublicRecords({ topicId: topic.id, tagValueIds }),
    aggregateConditions(topic, tagValueIds),
  ]);

  return (
    <div className="space-y-8">
      <RecordFilter categories={categories} topicId={topic.id} tagValueIds={tagValueIds} />
      <AggregatePanel
        data={aggregate}
        items={topic.items}
        reports={Object.fromEntries(
          WRITING_TYPES.map((type) => [
            type,
            <Suspense key={type} fallback={<RealityReportLoading />}>
              <RealityReport topic={topic} tagValueIds={tagValueIds} aggregate={aggregate.byWritingType[type]} />
            </Suspense>,
          ]),
        )}
      />
      <h2 className="text-lg font-bold">개별 공개 기록</h2>
      <p className="text-sm text-muted">
        {tagValueIds.length > 0 ? "고른 조건이 모두 같은 " : ""}공개 기록 {records.length}건
        {records.length >= PUBLIC_LIST_LIMIT && ` (최근 ${PUBLIC_LIST_LIMIT}건까지 보여 줍니다)`}
      </p>
      {records.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-line p-8 text-center text-muted">
          <p>이 조건의 공개 기록이 아직 없습니다.</p>
          <p className="mt-1 text-sm">조건을 하나씩 풀어 보거나, 직접 경험을 기록해 첫 번째 참고 자료가 되어 주세요.</p>
          <Link href="/records/new" className="mt-4 inline-block rounded-full bg-accent px-5 py-2 text-sm font-medium text-white">
            경험 기록 쓰기
          </Link>
        </div>
      ) : (
        <ul className="space-y-6">
          {records.map((record) => (
            <li key={record.id} className="rounded-2xl border border-line bg-paper p-4 sm:p-5">
              <PublicRecordView record={record} compact />
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

export default function PublicRecordsPage({ searchParams }: PageProps<"/records">) {
  return (
    <div className="space-y-8">
      <header className="space-y-2">
        <h1 className="text-2xl font-bold">다른 사람들의 현실</h1>
        <p className="text-muted">
          나와 같은 조건의 경험을 찾아보세요. 같은 조건이어도 모든 상황이 같지는 않으며, 한 사람의 현실이 정답은 아닙니다.
        </p>
        <p className="text-sm">
          <Link href="/records/other" className="text-muted underline underline-offset-4 hover:text-ink">
            세부 주제가 없는 경험은 기타 기록에서 볼 수 있습니다 →
          </Link>
        </p>
      </header>
      <Suspense fallback={<p className="text-muted">공개 기록을 불러오는 중…</p>}>
        <FilteredRecords searchParams={searchParams} />
      </Suspense>
    </div>
  );
}
