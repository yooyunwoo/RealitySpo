import { afterEach, describe, expect, it, vi } from "vitest";
import {
  createRecord,
  openRecord,
  preRecordBody,
  retrospectiveBody,
  updateRecord,
} from "../support/api";

const PRE_PASSWORD = "pass1234";
const RETRO_PASSWORD = "비밀1234";
const REALITY = { duration: 14, cost: 22000, difficulty: 4 };

async function createPreRecord(): Promise<string> {
  const response = await createRecord(preRecordBody());
  expect(response.status).toBe(201);
  return (await response.json()).id;
}

async function readRecord(id: string, password = PRE_PASSWORD) {
  return (await (await openRecord(id, { password })).json()).record;
}

afterEach(() => {
  vi.useRealTimers();
});

describe("진행 중 기록의 사전 예상 고치기", () => {
  it("현실을 추가하기 전에는 사전 예상을 고칠 수 있고, 고친 시각이 남는다", async () => {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(new Date("2026-12-01T00:00:00Z"));
    const id = await createPreRecord();

    vi.setSystemTime(new Date("2026-12-02T09:30:00Z"));
    const response = await updateRecord(id, {
      password: PRE_PASSWORD,
      expectation: { duration: 5, cost: 10000, difficulty: 3 },
    });
    expect(response.status).toBe(200);

    const record = await readRecord(id);
    expect(record.expectation).toEqual({ duration: 5, cost: 10000, difficulty: 3 });
    expect(record.createdAt).toBe("2026-12-01T00:00:00.000Z");
    expect(record.expectationUpdatedAt).toBe("2026-12-02T09:30:00.000Z");
    expect(record.reality).toBeNull();
  });

  it("고칠 때도 공통 항목 값을 검사한다", async () => {
    const id = await createPreRecord();
    const response = await updateRecord(id, {
      password: PRE_PASSWORD,
      expectation: { duration: 5, cost: 0, difficulty: 9 },
    });
    expect(response.status).toBe(400);
    expect((await readRecord(id)).expectation.difficulty).toBe(2);
  });
});

describe("현실 추가와 사전 예상 잠금", () => {
  it("현실을 추가하면 현실 추가 시각이 남고, 사전 예상은 그대로다", async () => {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(new Date("2026-12-01T00:00:00Z"));
    const id = await createPreRecord();

    vi.setSystemTime(new Date("2026-12-15T12:00:00Z"));
    const response = await updateRecord(id, {
      password: PRE_PASSWORD,
      reality: REALITY,
      retryAdvice: "  핵심 기능부터 만들겠다.  ",
    });
    expect(response.status).toBe(200);

    const record = (await response.json()).record;
    expect(record.reality).toEqual(REALITY);
    expect(record.realityAddedAt).toBe("2026-12-15T12:00:00.000Z");
    expect(record.expectation).toEqual({ duration: 3, cost: 0, difficulty: 2 });
    expect(record.retryAdvice).toBe("핵심 기능부터 만들겠다.");
  });

  it("현실이 추가된 경험 기록의 사전 예상 수정은 거부된다", async () => {
    const id = await createPreRecord();
    await updateRecord(id, { password: PRE_PASSWORD, reality: REALITY });

    const response = await updateRecord(id, {
      password: PRE_PASSWORD,
      expectation: { duration: 14, cost: 22000, difficulty: 4 },
    });
    expect(response.status).toBe(409);
    expect((await readRecord(id)).expectation).toEqual({ duration: 3, cost: 0, difficulty: 2 });
  });

  it("현실을 추가하는 같은 요청에서 사전 예상을 함께 고칠 수 없다", async () => {
    const id = await createPreRecord();
    const response = await updateRecord(id, {
      password: PRE_PASSWORD,
      expectation: { duration: 14, cost: 22000, difficulty: 4 },
      reality: REALITY,
    });
    expect(response.status).toBe(409);

    const record = await readRecord(id);
    expect(record.reality).toBeNull();
    expect(record.expectation).toEqual({ duration: 3, cost: 0, difficulty: 2 });
  });

  it("회고 작성형은 처음부터 현실이 있으므로 사전 예상을 고칠 수 없다", async () => {
    const id = (await (await createRecord(retrospectiveBody())).json()).id;
    const response = await updateRecord(id, {
      password: RETRO_PASSWORD,
      expectation: { duration: 14, cost: 22000, difficulty: 4 },
    });
    expect(response.status).toBe(409);
  });

  it("현실을 추가할 때 공통 항목이 빠지면 거부되고 현실이 추가되지 않는다", async () => {
    const id = await createPreRecord();
    const response = await updateRecord(id, {
      password: PRE_PASSWORD,
      reality: { duration: 14, cost: 22000 },
    });
    expect(response.status).toBe(400);
    expect((await readRecord(id)).reality).toBeNull();
  });
});

describe("현실과 다시 한다면? 고치기", () => {
  it("현실이 추가된 뒤에도 현실 값을 고칠 수 있고, 현실 추가 시각은 처음 그대로다", async () => {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(new Date("2026-12-10T00:00:00Z"));
    const id = await createPreRecord();
    await updateRecord(id, { password: PRE_PASSWORD, reality: REALITY });

    vi.setSystemTime(new Date("2026-12-20T00:00:00Z"));
    const response = await updateRecord(id, {
      password: PRE_PASSWORD,
      reality: { duration: 41, cost: 22000, difficulty: 4 },
    });
    expect(response.status).toBe(200);

    const record = await readRecord(id);
    expect(record.reality.duration).toBe(41);
    expect(record.realityAddedAt).toBe("2026-12-10T00:00:00.000Z");
  });

  it("현실이 있으면 다시 한다면?을 고치거나 지울 수 있다", async () => {
    const id = (await (await createRecord(retrospectiveBody())).json()).id;

    await updateRecord(id, { password: RETRO_PASSWORD, retryAdvice: "처음부터 배포해 보겠다." });
    expect((await readRecord(id, RETRO_PASSWORD)).retryAdvice).toBe("처음부터 배포해 보겠다.");

    await updateRecord(id, { password: RETRO_PASSWORD, retryAdvice: null });
    expect((await readRecord(id, RETRO_PASSWORD)).retryAdvice).toBeNull();
  });

  it("진행 중 기록에는 현실 없이 다시 한다면?만 남길 수 없다", async () => {
    const id = await createPreRecord();
    const response = await updateRecord(id, { password: PRE_PASSWORD, retryAdvice: "미리 쓰는 조언" });
    expect(response.status).toBe(409);
    expect((await readRecord(id)).retryAdvice).toBeNull();
  });
});

describe("바꿀 수 없는 것과 권한", () => {
  it.each([
    ["작성 유형", { writingType: "retrospective" }],
    ["세부 주제", { topicId: "first-vibe-coding-webapp" }],
    ["조건 태그", { tagValueIds: ["major-yes"] }],
  ])("%s은(는) 어떤 요청으로도 바뀌지 않는다", async (_name, change) => {
    const id = await createPreRecord();
    const response = await updateRecord(id, {
      password: PRE_PASSWORD,
      ...change,
      expectation: { duration: 5, cost: 0, difficulty: 2 },
    });
    expect(response.status).toBe(400);

    const record = await readRecord(id);
    expect(record.writingType).toBe("pre-record");
    expect(record.expectation.duration).toBe(3);
  });

  it("비밀번호가 틀리거나 없으면 모든 변경이 거부된다", async () => {
    const id = await createPreRecord();
    const changes = [
      { expectation: { duration: 9, cost: 0, difficulty: 2 } },
      { reality: REALITY },
      { retryAdvice: "조언" },
    ];
    for (const change of changes) {
      for (const password of ["틀린비밀번호", undefined]) {
        const response = await updateRecord(id, { password, ...change });
        expect(response.status).toBe(401);
        expect(await response.json()).not.toHaveProperty("record");
      }
    }
    const record = await readRecord(id);
    expect(record.expectation.duration).toBe(3);
    expect(record.reality).toBeNull();
  });

  it("없는 고유 주소는 찾을 수 없다고 답한다", async () => {
    const response = await updateRecord("no-such-record-id-000000", {
      password: PRE_PASSWORD,
      reality: REALITY,
    });
    expect(response.status).toBe(404);
  });

  it("바꿀 내용이 없으면 거부된다", async () => {
    const id = await createPreRecord();
    expect((await updateRecord(id, { password: PRE_PASSWORD })).status).toBe(400);
  });
});
