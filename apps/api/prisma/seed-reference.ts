import { PrismaClient, CriterionType } from "@prisma/client";

const prisma = new PrismaClient();
const definitions = [
  { code: "bidang", name: "Kesesuaian bidang", type: CriterionType.BENEFIT, weight: 0.5 },
  { code: "nilai", name: "Kecocokan nilai", type: CriterionType.BENEFIT, weight: 0.3 },
  { code: "jarak", name: "Jarak", type: CriterionType.COST, weight: 0.2 },
];

async function main() {
  await prisma.$transaction(async tx => {
    const criteria = [];
    for (const definition of definitions) {
      criteria.push(await tx.criterion.upsert({
        where: { code: definition.code },
        update: { name: definition.name, type: definition.type, isActive: true },
        create: { code: definition.code, name: definition.name, type: definition.type },
      }));
    }
    const existing = await tx.weightVersion.findFirst({ orderBy: { version: "desc" } });
    if (!existing) {
      await tx.weightVersion.create({
        data: {
          version: 1,
          description: "Bobot awal sesuai prototipe HTML",
          weights: {
            create: criteria.map((criterion, index) => ({
              criterionId: criterion.id,
              weight: definitions[index].weight,
            })),
          },
        },
      });
    }
  });
  console.log("Default SAW criteria and weights are ready.");
}

main().finally(async () => prisma.$disconnect());
