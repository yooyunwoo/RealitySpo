import { describe, expect, it } from "vitest";
import { describeChange } from "./experience";

describe("예상 대비 변화 문구", () => {
  it("현실이 예상보다 크면 + 와 방향을 보여 준다", () => {
    expect(describeChange("duration", 3, 14)).toEqual({ direction: "more", text: "+11일 · 예상보다 길었음" });
    expect(describeChange("cost", 0, 22000)).toEqual({
      direction: "more",
      text: "+22,000원 · 예상보다 더 들었음",
    });
  });

  it("현실이 예상보다 작으면 − 와 방향을 보여 준다", () => {
    expect(describeChange("difficulty", 4, 2)).toEqual({ direction: "less", text: "−2점 · 예상보다 쉬웠음" });
  });

  it("같으면 예상과 같다고 보여 준다", () => {
    expect(describeChange("difficulty", 3, 3)).toEqual({ direction: "same", text: "예상과 같음" });
  });
});
