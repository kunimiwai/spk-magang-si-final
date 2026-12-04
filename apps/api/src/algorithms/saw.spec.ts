import { calculateSaw, DEFAULT_SAW_CRITERIA, recommendationInputs } from "./saw";

describe("calculateSaw", () => {
  const criteria = [
    { code: "fit", type: "BENEFIT" as const, weight: 0.7 },
    { code: "distance", type: "COST" as const, weight: 0.3 },
  ];

  it("normalizes benefit and cost and ranks alternatives", () => {
    const result = calculateSaw(criteria, [
      { id: "A", values: { fit: 80, distance: 10 } },
      { id: "B", values: { fit: 100, distance: 20 } },
    ]);
    expect(result[0].id).toBe("A");
    expect(result[0].rank).toBe(1);
    expect(result[0].score).toBeCloseTo(0.86);
    expect(result[1].score).toBeCloseTo(0.85);
  });

  it("rejects weights that do not sum to one", () => {
    expect(() => calculateSaw([{ code: "x", type: "BENEFIT", weight: 0.5 }], [
      { id: "A", values: { x: 1 } },
    ])).toThrow(/berjumlah 1/);
  });

  it("keeps all-zero benefit values finite", () => {
    const result = calculateSaw(DEFAULT_SAW_CRITERIA, [
      { id: "A", values: { bidang: 0, nilai: 0, jarak: 5 } },
      { id: "B", values: { bidang: 0, nilai: 0, jarak: 10 } },
    ]);
    expect(result.every(item => Number.isFinite(item.score))).toBe(true);
    expect(result[0].id).toBe("A");
  });

  it("applies the capped student-grade fit ratio", () => {
    const alternatives = recommendationInputs([
      { id: "A", fieldScore: 90, minimumGrade: 70, distanceKm: 5 },
      { id: "B", fieldScore: 80, minimumGrade: 80, distanceKm: 8 },
    ], 90);
    expect(alternatives[0].values.nilai).toBe(1);
    expect(alternatives[1].values.nilai).toBe(1);
  });
});
