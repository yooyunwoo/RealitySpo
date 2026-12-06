import Link from "next/link";
import { RecentRecords } from "./recent-records";
import { PreparationList } from "./preparation-list";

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
      </section>

      <section id="preparation" className="scroll-mt-4 rounded-2xl border border-line bg-card p-4 sm:p-6">
        <h2 className="mb-4 font-bold">내 준비 목록</h2>
        <PreparationList />
      </section>

      <section className="rounded-2xl border border-line bg-card p-4 sm:p-6">
        <h2 className="mb-4 font-bold">내 기록</h2>
        <RecentRecords />
      </section>
    </div>
  );
}
