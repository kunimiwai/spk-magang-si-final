export type SawCriterion = { code: string; type: "BENEFIT" | "COST"; weight: number };
export type SawAlternative = { id: string; values: Record<string, number> };
export type SawResult = { id: string; score: number; rank: number; normalized: Record<string, number> };

export function calculateSaw(criteria: SawCriterion[], alternatives: SawAlternative[]): SawResult[] {
  if (!criteria.length || !alternatives.length) throw new Error("Kriteria dan alternatif wajib tersedia");
  if (new Set(criteria.map(c => c.code)).size !== criteria.length) throw new Error("Kode kriteria duplikat");
  if (new Set(alternatives.map(a => a.id)).size !== alternatives.length) throw new Error("ID alternatif duplikat");
  const totalWeight = criteria.reduce((sum, c) => sum + c.weight, 0);
  if (criteria.some(c => !Number.isFinite(c.weight) || c.weight < 0) || Math.abs(totalWeight - 1) > 1e-6) {
    throw new Error("Bobot kriteria harus non-negatif dan berjumlah 1");
  }
  for (const criterion of criteria) {
    const values = alternatives.map(a => a.values[criterion.code]);
    if (values.some(v => !Number.isFinite(v) || v < 0)) throw new Error(`Nilai ${criterion.code} tidak valid`);
    if (criterion.type === "COST" && values.some(v => v <= 0)) throw new Error(`Nilai cost ${criterion.code} harus lebih dari 0`);
    if (criterion.type === "BENEFIT" && Math.max(...values) === 0) throw new Error(`Nilai benefit ${criterion.code} tidak dapat dinormalisasi`);
  }
  const scored = alternatives.map(alternative => {
    const normalized: Record<string, number> = {};
    let score = 0;
    for (const criterion of criteria) {
      const values = alternatives.map(a => a.values[criterion.code]);
      const raw = alternative.values[criterion.code];
      const norm = criterion.type === "BENEFIT" ? raw / Math.max(...values) : Math.min(...values) / raw;
      normalized[criterion.code] = norm;
      score += norm * criterion.weight;
    }
    return { id: alternative.id, score: Number(score.toFixed(10)), rank: 0, normalized };
  });
  scored.sort((a, b) => b.score - a.score || a.id.localeCompare(b.id));
  return scored.map((result, index) => ({ ...result, rank: index + 1 }));
}
