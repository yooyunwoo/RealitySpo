import Link from "next/link";
import { Suspense } from "react";
import { connection } from "next/server";
import { getCatalog, withTopics } from "@/lib/catalog";
import { OpenRecordForm } from "./open-record-form";
import { RecentRecords } from "./recent-records";

async function TopicList() {
  await connection();
  const categories = withTopics(await getCatalog());
  return (
    <div className="space-y-4">
    {categories.length === 0 && <p className="text-sm text-muted">아직 등록된 세부 주제가 없습니다.</p>}
    <ul className="space-y-4">
      {categories.map((category) => (
        <li key={category.id}>
          <p className="text-xs font-medium text-muted">{category.name}</p>
          <ul className="mt-1 space-y-1">
            {category.topics.map((topic) => (
              <li key={topic.id} className="font-medium">
                {topic.name}
              </li>
            ))}
          </ul>
        </li>
      ))}
    </ul>
    <p className="border-t border-line pt-4 text-sm text-muted">
      목록에 없는 경험은 카테고리의 <strong className="text-ink">기타</strong>로 기록할 수 있습니다.{" "}
      <Link href="/records/other" className="underline underline-offset-2 hover:text-ink">
        기타 기록 보기
      </Link>
      {" · "}
      <Link href="/suggest" className="underline underline-offset-2 hover:text-ink">
        새 카테고리·주제·조건 태그 제안하기
      </Link>
    </p>
    </div>
  );
}

export default function Home() {
  return (
    <div className="space-y-12">
      <section className="space-y-5">
        <p className="text-sm font-medium text-accent">하기 전에는 몰랐고, 해보고 나서야 알게 된 것들</p>
        <h1 className="text-3xl font-bold leading-snug sm:text-4xl">
          예상과 현실을 함께 남기면,
          <br />
          당신이 겪은 현실이 누군가의 준비가 됩니다.
        </h1>
        <p className="max-w-xl text-muted">
          새로운 경험을 앞두고 기간·비용·난이도를 예상해 두세요. 경험을 마친 뒤 실제로 어땠는지 더하면,
          나의 예상이 얼마나 빗나갔는지 볼 수 있고 비슷한 조건의 다음 도전자에게 참고가 됩니다.
        </p>
        <div className="flex flex-wrap gap-3">
          <Link
            href="/records/new"
            className="rounded-full bg-accent px-5 py-2.5 font-medium text-white hover:opacity-90"
          >
            경험 기록 쓰기
          </Link>
          <Link
            href="/records"
            className="rounded-full border border-ink px-5 py-2.5 font-medium hover:bg-ink hover:text-paper"
          >
            다른 사람들의 현실 보기
          </Link>
        </div>
        <p className="text-xs text-muted">로그인은 필요 없습니다. 기록마다 정하는 기록 비밀번호로 내 기록을 지킵니다.</p>
      </section>

      <section className="grid gap-6 sm:grid-cols-2">
        <div className="rounded-2xl border border-line bg-card p-4 sm:p-6">
          <h2 className="mb-4 font-bold">지금 기록할 수 있는 세부 주제</h2>
          <Suspense fallback={<p className="text-sm text-muted">불러오는 중…</p>}>
            <TopicList />
          </Suspense>
        </div>
        <div className="rounded-2xl border border-line bg-card p-4 sm:p-6">
          <h2 className="mb-1 font-bold">내 기록 다시 열기</h2>
          <p className="mb-4 text-sm text-muted">작성할 때 받은 고유 주소를 붙여 넣으세요.</p>
          <OpenRecordForm />
          <div className="mt-6">
            <RecentRecords />
          </div>
        </div>
      </section>
    </div>
  );
}
