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
  if (values.some(value => !Number.isFinite(value) || value < 0 || value > 4)) {
    throw new Error("Bobot nilai harus berada pada rentang 0 sampai 4");
  }
  return Number((values.reduce((sum, value) => sum + value, 0) / values.length * 25).toFixed(2));
}
