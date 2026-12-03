// 운영 설정값. 환경변수로 바꿀 수 있다.
import "server-only";

const DEFAULT_MIN_SAMPLE_SIZE = 3;

/**
 * 최소 표본 수: 집계의 분포·중앙값·범위를 보여 주는 데 필요한 공개 기록의 최소 건수.
 * 환경변수 MIN_SAMPLE_SIZE로 바꿀 수 있다 (예: 데이터가 늘면 5).
 */
export function minSampleSize(): number {
  const value = Number(process.env.MIN_SAMPLE_SIZE);
  return Number.isInteger(value) && value >= 1 ? value : DEFAULT_MIN_SAMPLE_SIZE;
}
