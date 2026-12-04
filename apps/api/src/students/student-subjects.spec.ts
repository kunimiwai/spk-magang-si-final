import { calculateRelevantGrade, SUBJECTS } from "./student-subjects";

describe("student subject grading", () => {
  it("converts the mean grade point to a 0-100 relevant grade", () => {
    expect(calculateRelevantGrade({ [SUBJECTS.DTA[0]]: 4, [SUBJECTS.DTA[1]]: 3 })).toBe(87.5);
  });
  it("returns null when no grade has been entered", () => {
    expect(calculateRelevantGrade({})).toBeNull();
  });
  it("rejects values outside the grade-point scale", () => {
    expect(() => calculateRelevantGrade({ course: 5 })).toThrow(/0 sampai 4/);
  });
});
