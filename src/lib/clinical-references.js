export const DEFAULT_CLINICAL_REFERENCES = [
  {
    code: "ARTICULATION",
    label: "Articulation",
    difficulties: [
      ["ROTACISME", "Rhotacisme"],
      ["SIGMATISME", "Sigmatisme"],
      ["DISTORTION", "Distorsion phonétique"],
      ["OMISSION", "Omission de phonèmes"],
      ["SUBSTITUTION", "Substitution de phonèmes"],
    ],
    skills: [
      ["PRODUIRE_R", "Produire le son /R/"],
      ["PRODUIRE_S", "Produire le son /S/"],
      ["PRODUIRE_CH", "Produire le son /CH/"],
      ["CLARTÉ_ARTICULATION", "Clarté articulatoire"],
    ],
  },
  {
    code: "PHONOLOGIE",
    label: "Phonologie",
    difficulties: [
      ["PROCESSUS_SIMPLIFICATION", "Processus de simplification"],
      ["CONSCIENCE_PHONOLOGIQUE", "Conscience phonologique limitée"],
      ["DISCRIMINATION", "Difficulté de discrimination"],
      ["INVENTAIRE_REDUIT", "Inventaire phonémique réduit"],
    ],
    skills: [
      ["FUSION_PHONEMES", "Fusionner les phonèmes"],
      ["SEGMENTATION", "Segmenter les mots"],
      ["RIMES", "Identifier les rimes"],
    ],
  },
  {
    code: "LANGAGE_ORAL",
    label: "Langage oral",
    difficulties: [
      ["RETARD_PAROLE", "Retard de parole"],
      ["LEXIQUE_REDUIT", "Lexique limité"],
      ["SYNTAXE", "Troubles syntaxiques"],
      ["COMPREHENSION_ORALE", "Compréhension orale limitée"],
      ["EXPRESSION_ORALE", "Expression orale limitée"],
    ],
    skills: [
      ["VOCABULAIRE", "Employé un vocabulaire adapté"],
      ["PHRASES_COMPLEXES", "Produire des phrases complexes"],
      ["COMPREHENSION_QUESTION", "Comprendre des consignes"],
    ],
  },
  {
    code: "LANGAGE_ECRIT",
    label: "Langage écrit",
    difficulties: [
      ["LECTURE", "Difficultés de lecture"],
      ["ORTHOGRAPHE", "Difficultés orthographiques"],
      ["COMPREHENSION_ECRITE", "Compréhension écrite limitée"],
      ["PRODUCTION_ECRITE", "Production écrite limitée"],
    ],
    skills: [
      ["DECODAGE", "Décodage"],
      ["LECTURE_FLUIDITE", "Fluidité en lecture"],
      ["PRODUCTION_TEXTUELLE", "Production textuelle"],
    ],
  },
  {
    code: "FLUENCE",
    label: "Fluence",
    difficulties: [
      ["BEGAIEMENT", "Bégaiement"],
      ["DEBIT_RAPIDE", "Débit trop rapide"],
      ["DEBIT_LENT", "Débit trop lent"],
      ["BLOCAGES", "Blocages"],
    ],
    skills: [
      ["FLUIDITE", "Fluidité verbale"],
      ["RYTHME", "Rythme adapté"],
      ["RESPIRATION", "Respiration fluide"],
    ],
  },
  {
    code: "VOIX",
    label: "Voix",
    difficulties: [
      ["DYSPHONIE", "Dysphonie"],
      ["VOIX_ENROUEE", "Voix enrouée"],
      ["HYPERNASALITE", "Hypernasalité"],
      ["HYPONASALITE", "Hyponasalité"],
    ],
    skills: [
      ["POSE_VOIX", "Pose vocale"],
      ["HABILETES_RESPIRATOIRES", "Habilités respiratoires"],
    ],
  },
  {
    code: "DEGLUTITION",
    label: "Déglutition",
    difficulties: [
      ["DEGLUTITION_INFANTILE", "Déglutition atypique"],
      ["SUCCION", "Troubles de succion"],
      ["MISE_MASTICATEUR", "Mastication limitée"],
    ],
    skills: [
      ["DEGLUTITION_ADAPTEE", "Déglutition adaptée"],
      ["MASTICATION", "Mastication efficace"],
    ],
  },
  {
    code: "COMMUNICATION",
    label: "Communication",
    difficulties: [
      ["PRAGMATIQUE", "Difficultés pragmatiques"],
      ["TOUR_PAROLE", "Tour de parole limité"],
      ["REGARDS", "Contact visuel limité"],
      ["COMMUNICATION_SOCIALE", "Communication sociale limitée"],
    ],
    skills: [
      ["INTENTION_COMMUNICATIVE", "Intention communicative"],
      ["ECOUTE", "Écoute active"],
      ["TOUR_DE_PAROLE", "Prendre son tour de parole"],
    ],
  },
];

export async function seedClinicalReferences(db) {
  for (const [order, domainDefinition] of DEFAULT_CLINICAL_REFERENCES.entries()) {
    let domain = await db.clinicalDomain.findFirst({
      where: { code: domainDefinition.code, clinicId: null },
    });
    const domainData = {
        label: domainDefinition.label,
        order,
        isActive: true,
        isSystem: true,
    };
    if (domain) {
      domain = await db.clinicalDomain.update({
        where: { id: domain.id },
        data: domainData,
      });
    } else {
      domain = await db.clinicalDomain.create({
        data: { clinicId: null, code: domainDefinition.code, ...domainData },
      });
    }

    for (const [code, label] of domainDefinition.difficulties) {
      const existing = await db.clinicalDifficulty.findFirst({
        where: { code, clinicId: null },
      });
      const data = { domainId: domain.id, label, isActive: true, isSystem: true };
      if (existing) {
        await db.clinicalDifficulty.update({ where: { id: existing.id }, data });
      } else {
        await db.clinicalDifficulty.create({
          data: { clinicId: null, code, ...data },
        });
      }
    }

    for (const [code, label] of domainDefinition.skills) {
      const existing = await db.clinicalSkill.findFirst({
        where: { code, clinicId: null },
      });
      const data = { domainId: domain.id, label, isActive: true, isSystem: true };
      if (existing) {
        await db.clinicalSkill.update({ where: { id: existing.id }, data });
      } else {
        await db.clinicalSkill.create({
          data: { clinicId: null, code, ...data },
        });
      }
    }
  }
}
