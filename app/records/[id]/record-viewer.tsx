"use client";

import { useState } from "react";
import { ItemInputs, toDraft, toValues, type ItemDraft } from "@/app/components/item-inputs";
import {
  COMMON_ITEM_INFO,
  DIFFICULTY_SCALE,
  RETRY_ADVICE_MAX_LENGTH,
  WRITING_TYPE_INFO,
  describeChange,
  formatDate,
  formatItemValue,
  type CommonItem,
  type ItemValues,
  type OwnerRecord,
} from "@/lib/experience";
import { rememberRecord } from "@/lib/recent-records";

/**
 * 기록 비밀번호를 받아 경험 기록을 연다.
 * 비밀번호는 서버에 본문으로만 보내고, 이 화면에 머무는 동안만 메모리에 둔다 (브라우저에 저장하지 않는다).
 */
export function RecordViewer({ id }: { id: string }) {
  const [password, setPassword] = useState("");
  const [record, setRecord] = useState<OwnerRecord | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function open(event: React.FormEvent) {
    event.preventDefault();
    setLoading(true);
    setError(null);
    try {
      const response = await fetch(`/api/records/${encodeURIComponent(id)}/open`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ password }),
      });
      const payload = await response.json().catch(() => ({}));
      if (response.ok) {
        const opened: OwnerRecord = payload.record;
        setRecord(opened);
        rememberRecord({
          id: opened.id,
          topicName: opened.topic?.name ?? "기타",
          writingType: opened.writingType,
          createdAt: opened.createdAt,
        });
      } else {
        setError(payload.errors?.[0] ?? "기록을 열지 못했습니다.");
      }
    } catch {
      setError("네트워크 오류로 기록을 열지 못했습니다.");
    } finally {
      setLoading(false);
    }
  }

  if (record) return <RecordDetail record={record} password={password} onUpdated={setRecord} />;

  return (
    <form onSubmit={open} className="mx-auto max-w-sm space-y-4 rounded-2xl border border-line bg-card p-6">
      <div>
        <h1 className="text-xl font-bold">비공개 경험 기록</h1>
        <p className="mt-1 text-sm text-muted">작성할 때 정한 기록 비밀번호를 입력해 주세요.</p>
      </div>
      <input
        type="password"
        value={password}
        required
        autoFocus
        autoComplete="current-password"
        aria-label="기록 비밀번호"
        onChange={(event) => setPassword(event.target.value)}
        className="w-full rounded-lg border border-line bg-paper px-3 py-2"
      />
      {error && (
        <p role="alert" className="text-sm text-accent">
          {error}
        </p>
      )}
      <button
        type="submit"
        disabled={loading}
        className="w-full rounded-full bg-ink px-5 py-2.5 font-medium text-paper disabled:opacity-50"
      >
        {loading ? "여는 중…" : "열기"}
      </button>
    </form>
  );
}

function valueText(values: ItemValues | null, item: CommonItem): string {
  const value = values?.[item];
  if (value === undefined) return "—";
  const text = formatItemValue(item, value);
  if (item !== "difficulty") return text;
  const description = DIFFICULTY_SCALE.find((step) => step.score === value)?.description;
  return description ? `${text} · ${description}` : text;
}

const CHANGE_STYLE = {
  more: "text-accent",
  less: "text-expect",
  same: "text-muted",
} as const;

function ChangeCell({ record, item }: { record: OwnerRecord; item: CommonItem }) {
  const expected = record.expectation[item];
  const actual = record.reality?.[item];
  if (expected === undefined || actual === undefined) return <span className="text-muted">—</span>;
  const change = describeChange(item, expected, actual);
  return <span className={`font-medium ${CHANGE_STYLE[change.direction]}`}>{change.text}</span>;
}

type EditMode = "expectation" | "reality" | null;

function RecordDetail({
  record,
  password,
  onUpdated,
}: {
  record: OwnerRecord;
  password: string;
  onUpdated: (record: OwnerRecord) => void;
}) {
  const [mode, setMode] = useState<EditMode>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const items = record.topic?.items ?? [];
  const inProgress = !record.reality;

  function saved(updated: OwnerRecord, message: string) {
    onUpdated(updated);
    setMode(null);
    setNotice(message);
  }

  return (
    <article className="space-y-6">
      <header className="space-y-3">
        <p className="text-sm text-muted">{record.category.name}</p>
        <h1 className="text-2xl font-bold">{record.topic?.name ?? "기타"}</h1>
        <div className="flex flex-wrap gap-2 text-sm">
          <span className="rounded-full bg-ink px-3 py-1 text-paper">{WRITING_TYPE_INFO[record.writingType].label}</span>
          <span className="rounded-full border border-line px-3 py-1">{record.isPublic ? "공개" : "비공개"}</span>
          {inProgress && <span className="rounded-full bg-expect-soft px-3 py-1 text-expect">진행 중</span>}
          {record.tags.map((tag) => (
            <span key={tag.valueId} className="rounded-full border border-line px-3 py-1 text-muted">
              {tag.groupName}: {tag.valueName}
            </span>
          ))}
        </div>
        <p className="text-xs text-muted">
          작성일 {formatDate(record.createdAt)}
          {record.expectationUpdatedAt !== record.createdAt &&
            ` · 사전 예상 수정일 ${formatDate(record.expectationUpdatedAt)}`}
          {record.realityAddedAt && ` · 현실 추가일 ${formatDate(record.realityAddedAt)}`}
        </p>
      </header>

      {notice && (
        <p role="status" className="rounded-lg border border-line bg-card px-4 py-3 text-sm">
          {notice}
        </p>
      )}

      <div className="overflow-x-auto rounded-2xl border border-line bg-card">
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
                <th className="px-4 py-3 font-medium">{COMMON_ITEM_INFO[item].label}</th>
                <td className="px-4 py-3">{valueText(record.expectation, item)}</td>
                <td className="px-4 py-3">{valueText(record.reality, item)}</td>
                <td className="px-4 py-3">
                  <ChangeCell record={record} item={item} />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {inProgress && (
        <p className="rounded-lg bg-expect-soft px-4 py-3 text-sm text-expect">
          아직 현실을 추가하지 않은 진행 중 기록입니다. 본인만 볼 수 있습니다. 경험을 마치면 현실을 추가해 예상과 비교해
          보세요.
        </p>
      )}

      {record.retryAdvice && mode !== "reality" && (
        <section className="rounded-2xl border border-line bg-card p-6">
          <h2 className="mb-2 font-bold">다시 한다면?</h2>
          <p className="whitespace-pre-wrap">{record.retryAdvice}</p>
        </section>
      )}

      {mode === null && (
        <div className="flex flex-wrap gap-3">
          {inProgress ? (
            <>
              <button
                type="button"
                onClick={() => {
                  setMode("reality");
                  setNotice(null);
                }}
                className="rounded-full bg-accent px-5 py-2.5 font-medium text-white hover:opacity-90"
              >
                현실 추가하기
              </button>
              <button
                type="button"
                onClick={() => {
                  setMode("expectation");
                  setNotice(null);
                }}
                className="rounded-full border border-ink px-5 py-2.5 font-medium hover:bg-ink hover:text-paper"
              >
                사전 예상 고치기
              </button>
            </>
          ) : (
            <button
              type="button"
              onClick={() => {
                setMode("reality");
                setNotice(null);
              }}
              className="rounded-full border border-ink px-5 py-2.5 font-medium hover:bg-ink hover:text-paper"
            >
              현실·다시 한다면? 고치기
            </button>
          )}
        </div>
      )}

      {mode === "expectation" && (
        <ExpectationEditor
          record={record}
          password={password}
          onCancel={() => setMode(null)}
          onSaved={(updated) => saved(updated, "사전 예상을 고쳤습니다.")}
        />
      )}
      {mode === "reality" && (
        <RealityEditor
          record={record}
          password={password}
          onCancel={() => setMode(null)}
          onSaved={(updated) =>
            saved(updated, inProgress ? "현실을 추가했습니다. 이제 사전 예상은 고칠 수 없습니다." : "현실을 고쳤습니다.")
          }
        />
      )}
    </article>
  );
}

/** 경험 기록 고치기 요청. 실패하면 서버가 준 오류 문장을 돌려준다. */
async function patchRecord(
  id: string,
  body: Record<string, unknown>,
): Promise<{ ok: true; record: OwnerRecord } | { ok: false; errors: string[] }> {
  try {
    const response = await fetch(`/api/records/${encodeURIComponent(id)}`, {
      method: "PATCH",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(body),
    });
    const payload = await response.json().catch(() => ({}));
    if (response.ok) return { ok: true, record: payload.record };
    return { ok: false, errors: payload.errors ?? ["저장하지 못했습니다."] };
  } catch {
    return { ok: false, errors: ["네트워크 오류로 저장하지 못했습니다."] };
  }
}

function EditorShell({
  title,
  hint,
  errors,
  saving,
  submitLabel,
  onSubmit,
  onCancel,
  children,
}: {
  title: string;
  hint: string;
  errors: string[];
  saving: boolean;
  submitLabel: string;
  onSubmit: () => void;
  onCancel: () => void;
  children: React.ReactNode;
}) {
  return (
    <form
      onSubmit={(event) => {
        event.preventDefault();
        onSubmit();
      }}
      className="space-y-5 rounded-2xl border border-line bg-card p-6"
    >
      <div>
        <h2 className="font-bold">{title}</h2>
        <p className="mt-1 text-sm text-muted">{hint}</p>
      </div>
      {children}
      {errors.length > 0 && (
        <ul role="alert" className="space-y-1 rounded-lg border border-accent bg-accent-soft px-4 py-3 text-sm text-accent">
          {errors.map((error) => (
            <li key={error}>{error}</li>
          ))}
        </ul>
      )}
      <div className="flex flex-wrap gap-3">
        <button
          type="submit"
          disabled={saving}
          className="rounded-full bg-accent px-5 py-2.5 font-medium text-white hover:opacity-90 disabled:opacity-50"
        >
          {saving ? "저장하는 중…" : submitLabel}
        </button>
        <button type="button" onClick={onCancel} className="rounded-full px-5 py-2.5 font-medium text-muted hover:bg-paper">
          취소
        </button>
      </div>
    </form>
  );
}

type EditorProps = {
  record: OwnerRecord;
  password: string;
  onCancel: () => void;
  onSaved: (record: OwnerRecord) => void;
};

function ExpectationEditor({ record, password, onCancel, onSaved }: EditorProps) {
  const items = record.topic?.items ?? [];
  const [draft, setDraft] = useState<ItemDraft>(() => toDraft(record.expectation));
  const [errors, setErrors] = useState<string[]>([]);
  const [saving, setSaving] = useState(false);

  async function submit() {
    setSaving(true);
    const result = await patchRecord(record.id, { password, expectation: toValues(draft, items) });
    setSaving(false);
    if (result.ok) onSaved(result.record);
    else setErrors(result.errors);
  }

  return (
    <EditorShell
      title="사전 예상 고치기"
      hint="현실을 추가하기 전까지만 고칠 수 있습니다. 고친 날짜가 기록에 함께 표시됩니다."
      errors={errors}
      saving={saving}
      submitLabel="사전 예상 저장"
      onSubmit={submit}
      onCancel={onCancel}
    >
      <ItemInputs name="edit-expectation" items={items} draft={draft} onChange={setDraft} tone="expect" />
    </EditorShell>
  );
}

function RealityEditor({ record, password, onCancel, onSaved }: EditorProps) {
  const items = record.topic?.items ?? [];
  const adding = !record.reality;
  const [draft, setDraft] = useState<ItemDraft>(() => toDraft(record.reality));
  const [retryAdvice, setRetryAdvice] = useState(record.retryAdvice ?? "");
  const [lockConfirmed, setLockConfirmed] = useState(false);
  const [errors, setErrors] = useState<string[]>([]);
  const [saving, setSaving] = useState(false);

  async function submit() {
    setSaving(true);
    const result = await patchRecord(record.id, {
      password,
      reality: toValues(draft, items),
      retryAdvice: retryAdvice.trim() ? retryAdvice : null,
    });
    setSaving(false);
    if (result.ok) onSaved(result.record);
    else setErrors(result.errors);
  }

  return (
    <EditorShell
      title={adding ? "현실 추가하기" : "현실·다시 한다면? 고치기"}
      hint={adding ? "경험을 마친 뒤 실제로 어땠는지 적어 주세요." : "오타나 빠진 조언을 고칠 수 있습니다."}
      errors={errors}
      saving={saving}
      submitLabel={adding ? "현실 추가" : "저장"}
      onSubmit={submit}
      onCancel={onCancel}
    >
      <ItemInputs name="edit-reality" items={items} draft={draft} onChange={setDraft} tone="accent" />
      <label className="block">
        <span className="text-sm font-medium">다시 한다면?</span>
        <span className="block text-xs text-muted">같은 경험을 할 다음 사람에게 남기는 조언 (선택)</span>
        <textarea
          value={retryAdvice}
          onChange={(event) => setRetryAdvice(event.target.value)}
          maxLength={RETRY_ADVICE_MAX_LENGTH}
          rows={4}
          className="mt-1 w-full rounded-lg border border-line bg-paper px-3 py-2"
        />
      </label>
      {adding && (
        <label className="flex items-start gap-2 rounded-lg bg-accent-soft px-3 py-2 text-sm text-accent">
          <input
            type="checkbox"
            checked={lockConfirmed}
            required
            onChange={(event) => setLockConfirmed(event.target.checked)}
            className="mt-1"
          />
          <span>현실을 추가하면 사전 예상은 더 이상 고칠 수 없다는 것을 확인했습니다.</span>
        </label>
      )}
    </EditorShell>
  );
}
