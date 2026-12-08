import library from "@/lib/activities-library.json";

export function flattenActivities() {
  return library.domains.flatMap((domain) =>
    domain.skills.flatMap((skill) =>
      skill.activities.map((activity) => ({
        ...activity,
        domainId: domain.id,
        domainLabel: domain.label_fr,
        skillId: skill.id,
        skillLabel: skill.label_fr,
      })),
    ),
  );
}

export function findActivity(activityKey) {
  return flattenActivities().find((activity) => activity.id === activityKey) ?? null;
}
