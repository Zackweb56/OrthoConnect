export function calculatePatientAge(birthDate, today = new Date()) {
  if (!birthDate) return null;

  const datePart =
    birthDate instanceof Date
      ? birthDate.toISOString().slice(0, 10)
      : String(birthDate).slice(0, 10);
  const [year, month, day] = datePart.split("-").map(Number);
  if (!year || !month || !day) return null;

  let age = today.getUTCFullYear() - year;
  const birthdayHasPassed =
    today.getUTCMonth() + 1 > month ||
    (today.getUTCMonth() + 1 === month && today.getUTCDate() >= day);
  if (!birthdayHasPassed) age -= 1;

  return age >= 0 ? age : null;
}

export function formatPatientAge(birthDate) {
  const age = calculatePatientAge(birthDate);
  if (age === null) return "—";
  return `${age} an${age > 1 ? "s" : ""}`;
}
