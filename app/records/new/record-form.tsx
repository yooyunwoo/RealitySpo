"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import {
  COMMON_ITEM_INFO,
  DIFFICULTY_SCALE,
  PASSWORD_MIN_LENGTH,
  RETRY_ADVICE_MAX_LENGTH,
  WRITING_TYPES,
  WRITING_TYPE_INFO,
  type Category,
  type CommonItem,
  type Topic,
  type WritingType,
} from "@/lib/experience";

type ItemDraft = Partial<Record<CommonItem, string>>;

function toValues(draft: ItemDraft, items: CommonItem[]): Record<string, number | null> {
  const values: Record<string, number | null> = {};
  for (const item of items) {
    const text = draft[item]?.trim() ?? "";
    values[item] = text === "" ? null : Number(text);
  }
  return values;
}

function Section({ title, hint, children }: { title: string; hint?: string; children: React.ReactNode }) {
  return (
    <section className="space-y-4 rounded-2xl border border-line bg-card p-6">
      <div>
        <h2 className="font-bold">{title}</h2>
        {hint && <p className="mt-1 text-sm text-muted">{hint}</p>}
      </div>
      {children}
    </section>
  );
}

function ItemInputs({
  name,
  items,
  draft,
  onChange,
  tone,
}: {
  name: string;
  items: CommonItem[];
  draft: ItemDraft;
  onChange: (draft: ItemDraft) => void;
  tone: "expect" | "accent";
}) {
  const selected = tone === "expect" ? "border-expect bg-expect-soft" : "border-accent bg-accent-soft";
  return (
    <div className="space-y-5">
      {items
        .filter((item) => item !== "difficulty")
        .map((item) => {
          const info = COMMON_ITEM_INFO[item];
          return (
            <label key={item} className="block">
              <span className="text-sm font-medium">{info.label}</span>
              <div className="mt-1 flex items-center gap-2">
                <input
                  type="number"
                  inputMode="numeric"
                  min={info.min}
                  max={info.max}
                  step={1}
                  required
                  value={draft[item] ?? ""}
                  onChange={(event) => onChange({ ...draft, [item]: event.target.value })}
                  className="w-40 rounded-lg border border-line bg-paper px-3 py-2"
                />
                <span className="text-sm text-muted">{info.unit}</span>
              </div>
            </label>
          );
        })}
      {items.includes("difficulty") && (
        <fieldset>
          <legend className="text-sm font-medium">난이도 (주관적 자기평가)</legend>
          <div className="mt-2 grid gap-2 sm:grid-cols-5">
            {DIFFICULTY_SCALE.map(({ score, description }) => {
              const checked = draft.difficulty === String(score);
              return (
                <label
                  key={score}
                  className={`cursor-pointer rounded-lg border px-3 py-2 text-sm ${checked ? selected : "border-line"}`}
                >
                  <input
                    type="radio"
                    name={`${name}-difficulty`}
                    value={score}
                    checked={checked}
                    required
                    onChange={() => onChange({ ...draft, difficulty: String(score) })}
                    className="sr-only"
                  />
                  <span className="block font-bold">{score}점</span>
                  <span className="block text-xs text-muted">{description}</span>
                </label>
              );
            })}
          </div>
        </fieldset>
      )}
    </div>
  );
}

export function RecordForm({ categories }: { categories: Category[] }) {
  const topics = useMemo(() => categories.flatMap((category) => category.topics), [categories]);
  const [topicId, setTopicId] = useState(topics[0]?.id ?? "");
  const [writingType, setWritingType] = useState<WritingType>("pre-record");
  const [expectation, setExpectation] = useState<ItemDraft>({});
  const [reality, setReality] = useState<ItemDraft>({});
  const [tags, setTags] = useState<Record<string, string>>({});
  const [retryAdvice, setRetryAdvice] = useState("");
  const [password, setPassword] = useState("");
  const [passwordConfirm, setPasswordConfirm] = useState("");
  const [errors, setErrors] = useState<string[]>([]);
  const [submitting, setSubmitting] = useState(false);
  const [createdId, setCreatedId] = useState<string | null>(null);

  const topic: Topic | undefined = topics.find((candidate) => candidate.id === topicId);

  if (createdId) return <Created id={createdId} />;
  if (!topic) return <p className="text-muted">아직 기록할 수 있는 세부 주제가 없습니다.</p>;

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    if (!topic) return;
    if (password !== passwordConfirm) {
      setErrors(["기록 비밀번호 확인이 일치하지 않습니다."]);
      return;
    }
    setSubmitting(true);
    setErrors([]);
    try {
      const response = await fetch("/api/records", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          topicId: topic.id,
          writingType,
          expectation: toValues(expectation, topic.items),
          reality: writingType === "retrospective" ? toValues(reality, topic.items) : undefined,
          retryAdvice: writingType === "retrospective" ? retryAdvice : undefined,
          tagValueIds: Object.values(tags),
          password,
        }),
      });
      const payload = await response.json().catch(() => ({}));
      if (response.ok) {
        setCreatedId(payload.id);
        window.scrollTo({ top: 0 });
      } else {
        setErrors(payload.errors ?? ["저장하지 못했습니다. 잠시 후 다시 시도해 주세요."]);
      }
    } catch {
      setErrors(["네트워크 오류로 저장하지 못했습니다."]);
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <form onSubmit={submit} className="space-y-6">
      <Section title="1. 어떤 경험인가요?">
        <label className="block">
          <span className="text-sm font-medium">세부 주제</span>
          <select
            value={topicId}
            onChange={(event) => {
              setTopicId(event.target.value);
              setTags({});
            }}
            className="mt-1 w-full rounded-lg border border-line bg-paper px-3 py-2"
          >
            {categories.map((category) => (
              <optgroup key={category.id} label={category.name}>
                {category.topics.map((candidate) => (
                  <option key={candidate.id} value={candidate.id}>
                    {candidate.name}
                  </option>
                ))}
              </optgroup>
            ))}
          </select>
        </label>

        <fieldset>
          <legend className="text-sm font-medium">작성 유형</legend>
          <p className="text-xs text-muted">작성한 뒤에는 바꿀 수 없습니다.</p>
          <div className="mt-2 grid gap-2 sm:grid-cols-2">
            {WRITING_TYPES.map((type) => {
              const checked = writingType === type;
              return (
                <label
                  key={type}
                  className={`cursor-pointer rounded-lg border p-3 ${checked ? "border-ink bg-paper" : "border-line"}`}
                >
                  <input
                    type="radio"
                    name="writing-type"
                    checked={checked}
                    onChange={() => setWritingType(type)}
                    className="sr-only"
                  />
                  <span className="block font-bold">{WRITING_TYPE_INFO[type].label}</span>
                  <span className="block text-sm text-muted">{WRITING_TYPE_INFO[type].description}</span>
                </label>
              );
            })}
          </div>
        </fieldset>
      </Section>

      <Section title="2. 나의 조건" hint="비슷한 조건의 경험끼리 비교하는 데 쓰입니다. 그룹마다 하나씩 골라 주세요.">
        {topic.tagGroups.map((group) => (
          <fieldset key={group.id}>
            <legend className="text-sm font-medium">{group.name}</legend>
            <div className="mt-2 flex flex-wrap gap-2">
              {group.values.map((value) => {
                const checked = tags[group.id] === value.id;
                return (
                  <label
                    key={value.id}
                    className={`cursor-pointer rounded-full border px-3 py-1.5 text-sm ${checked ? "border-ink bg-ink text-paper" : "border-line"}`}
                  >
                    <input
                      type="radio"
                      name={`tag-${group.id}`}
                      checked={checked}
                      required
                      onChange={() => setTags({ ...tags, [group.id]: value.id })}
                      className="sr-only"
                    />
                    {value.name}
                  </label>
                );
              })}
            </div>
          </fieldset>
        ))}
      </Section>

      <Section
        title="3. 사전 예상"
        hint={
          writingType === "pre-record"
            ? "경험하기 전, 지금 예상하는 값을 적어 주세요. 현실을 추가하면 사전 예상은 더 이상 고칠 수 없습니다."
            : "경험하기 전에 예상했던 값을 떠올려 적어 주세요."
        }
      >
        <ItemInputs name="expectation" items={topic.items} draft={expectation} onChange={setExpectation} tone="expect" />
      </Section>

      {writingType === "retrospective" && (
        <Section title="4. 현실" hint="경험을 마친 뒤 실제로 어땠는지 적어 주세요.">
          <ItemInputs name="reality" items={topic.items} draft={reality} onChange={setReality} tone="accent" />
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
        </Section>
      )}

      <Section
        title={writingType === "retrospective" ? "5. 기록 비밀번호" : "4. 기록 비밀번호"}
        hint="이 기록을 다시 열고 고칠 때 필요합니다."
      >
        <p className="rounded-lg bg-accent-soft px-3 py-2 text-sm text-accent">
          계정이 없어서 비밀번호를 잊으면 되찾을 수 없습니다. 꼭 따로 적어 두세요.
        </p>
        <div className="grid gap-4 sm:grid-cols-2">
          <label className="block">
            <span className="text-sm font-medium">비밀번호 ({PASSWORD_MIN_LENGTH}자 이상)</span>
            <input
              type="password"
              value={password}
              minLength={PASSWORD_MIN_LENGTH}
              required
              autoComplete="new-password"
              onChange={(event) => setPassword(event.target.value)}
              className="mt-1 w-full rounded-lg border border-line bg-paper px-3 py-2"
            />
          </label>
          <label className="block">
            <span className="text-sm font-medium">비밀번호 확인</span>
            <input
              type="password"
              value={passwordConfirm}
              required
              autoComplete="new-password"
              onChange={(event) => setPasswordConfirm(event.target.value)}
              className="mt-1 w-full rounded-lg border border-line bg-paper px-3 py-2"
            />
          </label>
        </div>
      </Section>

      {errors.length > 0 && (
        <ul role="alert" className="space-y-1 rounded-lg border border-accent bg-accent-soft px-4 py-3 text-sm text-accent">
          {errors.map((error) => (
            <li key={error}>{error}</li>
          ))}
        </ul>
      )}

      <button
        type="submit"
        disabled={submitting}
        className="w-full rounded-full bg-accent px-5 py-3 font-medium text-white hover:opacity-90 disabled:opacity-50"
      >
        {submitting ? "저장하는 중…" : "비공개로 저장하기"}
      </button>
    </form>
  );
}

function Created({ id }: { id: string }) {
  const [copied, setCopied] = useState(false);
  const address = `${window.location.origin}/records/${id}`;

  async function copy() {
    await navigator.clipboard.writeText(address);
    setCopied(true);
  }

  return (
    <div className="space-y-5 rounded-2xl border border-line bg-card p-6">
      <h2 className="text-xl font-bold">경험 기록을 저장했습니다</h2>
      <p className="text-muted">
        아래 <strong className="text-ink">고유 주소</strong>로 이 기록을 다시 열 수 있습니다. 북마크하거나 복사해 두세요.
        고유 주소와 기록 비밀번호를 모두 잃어버리면 이 기록을 다시 찾을 수 없습니다.
      </p>
      <div className="flex flex-col gap-2 sm:flex-row">
        <input
          readOnly
          value={address}
          aria-label="고유 주소"
          onFocus={(event) => event.target.select()}
          className="flex-1 rounded-lg border border-line bg-paper px-3 py-2 text-sm"
        />
        <button
          type="button"
          onClick={copy}
          className="rounded-lg border border-ink px-4 py-2 text-sm font-medium hover:bg-ink hover:text-paper"
        >
          {copied ? "복사했어요" : "주소 복사"}
        </button>
      </div>
      <Link href={`/records/${id}`} className="inline-block rounded-full bg-ink px-5 py-2.5 font-medium text-paper">
        내 기록 열기
      </Link>
    </div>
  );
}
