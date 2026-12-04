export type SawCriterion = { code: string; type: "BENEFIT" | "COST"; weight: number };
export type SawAlternative = { id: string; values: Record<string, number> };
export type SawResult = { id: string; score: number; rank: number; normalized: Record<string, number>; weighted: Record<string, number> };

export const DEFAULT_SAW_CRITERIA: SawCriterion[] = [
  { code: "bidang", type: "BENEFIT", weight: 0.5 },
  { code: "nilai", type: "BENEFIT", weight: 0.3 },
  { code: "jarak", type: "COST", weight: 0.2 },
];

export function calculateSaw(criteria: SawCriterion[], alternatives: SawAlternative[]): SawResult[] {
  if (!criteria.length || !alternatives.length) throw new Error("Kriteria dan alternatif wajib tersedia");
  if (new Set(criteria.map(c => c.code)).size !== criteria.length) throw new Error("Kode kriteria duplikat");
  if (new Set(alternatives.map(a => a.id)).size !== alternatives.length) throw new Error("ID alternatif duplikat");
  const totalWeight = criteria.reduce((sum, c) => sum + c.weight, 0);
  if (criteria.some(c => !Number.isFinite(c.weight) || c.weight < 0) || Math.abs(totalWeight - 1) > 1e-6) {
    throw new Error("Bobot kriteria harus non-negatif dan berjumlah 1");
  }
  const ranges = new Map<string, { max: number; min: number }>();
  for (const criterion of criteria) {
    const values = alternatives.map(a => a.values[criterion.code]);
    if (values.some(v => !Number.isFinite(v) || v < 0)) throw new Error(`Nilai ${criterion.code} tidak valid`);
    if (criterion.type === "COST" && values.some(v => v <= 0)) throw new Error(`Nilai cost ${criterion.code} harus lebih dari 0`);
    if (criterion.type === "BENEFIT" && Math.max(...values) <= 0) throw new Error(`Nilai benefit ${criterion.code} tidak dapat dinormalisasi`);
    ranges.set(criterion.code, { max: Math.max(...values), min: Math.min(...values) });
  }
  const scored = alternatives.map(alternative => {
    const normalized: Record<string, number> = {};
    const weighted: Record<string, number> = {};
    let score = 0;
    for (const criterion of criteria) {
      const range = ranges.get(criterion.code)!;
      const raw = alternative.values[criterion.code];
      const norm = criterion.type === "BENEFIT" ? raw / range.max : range.min / raw;
      normalized[criterion.code] = norm;
      weighted[criterion.code] = norm * criterion.weight;
      score += weighted[criterion.code];
    }
    return { id: alternative.id, score: Number(score.toFixed(10)), rank: 0, normalized, weighted };
  });
  scored.sort((a, b) => b.score - a.score || a.id.localeCompare(b.id));
  return scored.map((result, index) => ({ ...result, rank: index + 1 }));
}

export function recommendationInputs(
  partners: { id: string; fieldScore: number; minimumGrade: number; distanceKm: number }[],
  relevantGrade: number,
): SawAlternative[] {
  if (!Number.isFinite(relevantGrade) || relevantGrade < 0 || relevantGrade > 100) {
    throw new Error("Nilai relevan harus berada pada rentang 0 sampai 100");
  }
  return partners.map(partner => {
    if (partner.minimumGrade <= 0 || partner.distanceKm <= 0) {
      throw new Error("Nilai minimal dan jarak mitra harus lebih dari 0");
    }
    return {
      id: partner.id,
      values: {
        bidang: partner.fieldScore,
        nilai: Math.min(1, relevantGrade / partner.minimumGrade),
        jarak: partner.distanceKm,
      },
    };
  });
}
