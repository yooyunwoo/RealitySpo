// 현실 리포트 영역. 리포트 생성이 느려도 집계는 먼저 보이도록 Suspense 안에서 따로 불러온다.
import type { Aggregate } from "@/lib/aggregate";
import type { Topic } from "@/lib/experience";
import { realityReport } from "@/lib/report";

function ReportBox({ children }: { children: React.ReactNode }) {
  return (
    <div className="space-y-2 rounded-xl bg-paper px-4 py-3">
      <p className="text-sm font-bold">현실 리포트</p>
      {children}
    </div>
  );
}

export function RealityReportLoading() {
  return (
    <ReportBox>
      <p className="text-sm text-muted">집계를 풀어 쓰는 중…</p>
    </ReportBox>
  );
}

export async function RealityReport({
  topic,
  tagValueIds,
  aggregate,
}: {
  topic: Topic;
  tagValueIds: string[];
  aggregate: Aggregate;
}) {
  const report = await realityReport(topic, tagValueIds, aggregate);
  if (report.status === "insufficient") return null;
  if (report.status === "failed") {
    return (
      <ReportBox>
        <p className="text-sm text-muted">
          지금은 현실 리포트를 만들 수 없습니다. 아래 집계 숫자는 그대로 볼 수 있으니 잠시 후 다시 확인해 주세요.
        </p>
      </ReportBox>
    );
  }
  return (
    <ReportBox>
      <p className="whitespace-pre-line text-sm leading-relaxed">{report.text}</p>
      <p className="text-xs text-muted">아래 숫자 집계만 보고 자동으로 쓴 해설입니다. 개별 기록의 글은 쓰지 않았습니다.</p>
    </ReportBox>
  );
}
