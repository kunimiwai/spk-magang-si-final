import { calculateRelevantGrade, SUBJECTS, validateRelevantGrades } from "./student-subjects";

describe("student subject grading", () => {
  it("converts the mean grade point to a 0-100 relevant grade", () => {
    expect(calculateRelevantGrade({ [SUBJECTS.DTA[0]]: 4, [SUBJECTS.DTA[1]]: 3 })).toBe(87.5);
  });
  it("returns null when no grade has been entered", () => {
    expect(calculateRelevantGrade({})).toBeNull();
  });
  it("rejects values outside the grade-point scale and fractional grade points", () => {
    expect(() => calculateRelevantGrade({ course: 5 })).toThrow(/bilangan bulat 0 sampai 4/);
    expect(() => calculateRelevantGrade({ course: 3.5 })).toThrow(/bilangan bulat 0 sampai 4/);
  });
});

describe("semester-specific relevant grades", () => {
  it("accepts one semester-5 course and two semester-6 courses", () => {
    expect(() => validateRelevantGrades("DTA", {
      [SUBJECTS.DTA[0]]: 4,
      [SUBJECTS.DTA[1]]: 3,
      [SUBJECTS.DTA[3]]: 2,
    })).not.toThrow();
  });

  it("allows a single semester-6 course without a semester-5 grade", () => {
    expect(() => validateRelevantGrades("DTA", { [SUBJECTS.DTA[1]]: 3 })).not.toThrow();
  });

  it("rejects more than two semester-6 courses", () => {
    expect(() => validateRelevantGrades("DTA", {
      [SUBJECTS.DTA[1]]: 4,
      [SUBJECTS.DTA[2]]: 3,
      [SUBJECTS.DTA[3]]: 2,
    })).toThrow(/Maksimal dua mata kuliah semester 6/);
  });

  it("rejects fractional grade points in profile updates", () => {
    expect(() => validateRelevantGrades("PSI", { [SUBJECTS.PSI[0]]: 3.5 })).toThrow(/bilangan bulat 0 sampai 4/);
  });

  it("requires at least one grade and rejects more than three total", () => {
    expect(() => validateRelevantGrades("PSI", {})).toThrow(/minimal satu/);
    expect(() => validateRelevantGrades("PSI", Object.fromEntries(SUBJECTS.PSI.map(subject => [subject, 3])))).toThrow(/Maksimal tiga/);
  });
});
