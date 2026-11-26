import { ApiError } from "@/lib/owner-api";

export async function assertReferenceIsOwned(model, id, clinicId, label) {
  const reference = await model.findFirst({
    where: { id },
    select: { id: true, clinicId: true },
  });
  if (!reference) throw new ApiError(`${label} introuvable.`, 404);
  if (reference.clinicId === null) {
    throw new ApiError("Les données par défaut ne peuvent pas être modifiées.", 403);
  }
  if (reference.clinicId !== clinicId) throw new ApiError(`${label} introuvable.`, 404);
  return reference;
}

export async function assertDomainAvailable(db, domainId, clinicId) {
  if (!domainId) return;
  const domain = await db.clinicalDomain.findFirst({
    where: {
      id: domainId,
      OR: [{ clinicId: null }, { clinicId }],
    },
    select: { id: true },
  });
  if (!domain) throw new ApiError("Domaine introuvable.", 404);
}

export async function assertReferenceUnused(db, kind, id) {
  const checks = {
    domains: async () => {
      const [findings, difficulties, skills] = await Promise.all([
        db.assessmentFinding.count({ where: { domainId: id } }),
        db.clinicalDifficulty.count({ where: { domainId: id } }),
        db.clinicalSkill.count({ where: { domainId: id } }),
      ]);
      return findings + difficulties + skills;
    },
    difficulties: async () => {
      const [findings, goals] = await Promise.all([
        db.assessmentFinding.count({ where: { difficultyId: id } }),
        db.therapyGoal.count({ where: { difficultyId: id } }),
      ]);
      return findings + goals;
    },
    skills: async () => {
      const [findings, goals] = await Promise.all([
        db.assessmentFinding.count({ where: { skillId: id } }),
        db.therapyGoal.count({ where: { skillId: id } }),
      ]);
      return findings + goals;
    },
  };
  const usedCount = await checks[kind]();
  if (usedCount > 0) {
    throw new ApiError("Cet élément est déjà utilisé et ne peut pas être désactivé ni supprimé.", 409);
  }
}
