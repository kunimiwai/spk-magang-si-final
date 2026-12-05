export const INTERESTS = ["DTA", "PSI", "SIA"] as const;
export type Interest = typeof INTERESTS[number];

export const SUBJECTS: Record<Interest, string[]> = {
  DTA: ["Pemodelan Data", "Artificial Intelijen & Sistem Data", "Bisnis Intelijen", "Machine Learning"],
  PSI: ["Pemrograman Web Lanjutan", "Pemrograman Mobile", "Testing dan Implementasi", "Sistem Komputasi Awan"],
  SIA: ["Perencanaan Strategis SI", "Manajemen Layanan Teknologi Informasi", "Manajemen Resiko & Keamanan IT", "Enterprise Resource Planning (ERP)"],
};

export const GRADE_POINTS: Record<string, number> = { A: 4, B: 3, C: 2, D: 1, E: 0 };

export function calculateRelevantGrade(grades: Record<string, number>): number | null {
  const values = Object.values(grades);
  if (!values.length) return null;
  if (values.some(value => !Number.isInteger(value) || value < 0 || value > 4)) {
    throw new Error("Bobot nilai harus berupa bilangan bulat 0 sampai 4 sesuai konversi A-E");
  }
  return Number((values.reduce((sum, value) => sum + value, 0) / values.length * 25).toFixed(2));
}

export function validateRelevantGrades(interest: Interest, grades: Record<string, number>): void {
  if (!INTERESTS.includes(interest)) throw new Error("Peminatan tidak valid");
  const entries = Object.entries(grades ?? {});
  const allowed = new Set(SUBJECTS[interest]);
  if (!entries.length) throw new Error("Isi minimal satu nilai mata kuliah peminatan");
  if (entries.length > 3) throw new Error("Maksimal tiga mata kuliah: satu dari semester 5 dan dua dari semester 6");
  if (entries.some(([subject, grade]) => !allowed.has(subject) || !Number.isInteger(grade) || grade < 0 || grade > 4)) {
    throw new Error("Mata kuliah atau bobot nilai tidak sesuai katalog peminatan; nilai harus bilangan bulat 0 sampai 4");
  }
  const semester6Count = entries.filter(([subject]) => SUBJECTS[interest].indexOf(subject) > 0).length;
  if (semester6Count > 2) throw new Error("Maksimal dua mata kuliah semester 6");
}
