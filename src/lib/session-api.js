import { ApiError } from "@/lib/owner-api";

export async function rejectActiveClinicSession(tx, clinicId) {
  const activeCount = await tx.session.count({
    where: { clinicId, deletedAt: null, status: "IN_PROGRESS" },
  });
  if (activeCount > 0) {
    throw new ApiError(
      "Une séance est déjà en cours. Terminez-la avant d'en démarrer une nouvelle.",
      409,
      {
        fieldErrors: {
          waitingList: [
            "Enregistrez le patient en salle d'attente au lieu de démarrer la séance.",
          ],
        },
      },
    );
  }
}
