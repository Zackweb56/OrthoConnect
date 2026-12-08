import { auth } from "../../auth";
import { prisma } from "@/lib/db/prisma";
import { ApiError } from "@/lib/owner-api";
import { hasPermission } from "@/lib/permissions";
import { formatZodError } from "@/lib/validation";

export function clinicRoute(permissionName, handler) {
  return auth(async (request, context) => {
    try {
      const session = request.auth;
      const userId = session?.user?.id;
      if (!userId) throw new ApiError("Authentification requise.", 401);

      const { clinicSlug } = await context.params;
      const clinic = await prisma.clinic.findFirst({
        where: { slug: clinicSlug, deletedAt: null, isActive: true },
        select: { id: true },
      });
      if (!clinic) throw new ApiError("Cabinet introuvable.", 404);

      const membership = await prisma.clinicUser.findFirst({
        where: {
          clinicId: clinic.id,
          userId,
          isActive: true,
          clinic: { is: { deletedAt: null } },
        },
        select: { role: true },
      });
      if (!membership) {
        throw new ApiError("L’accès à ce cabinet n’est pas autorisé.", 403);
      }
      if (
        permissionName &&
        !(await hasPermission(session, permissionName, prisma, clinic.id))
      ) {
        throw new ApiError("Vous n’avez pas la permission requise.", 403);
      }

      return await handler(request, context, {
        session,
        clinicId: clinic.id,
        membership,
      });
    } catch (error) {
      if (error instanceof ApiError) {
        return Response.json(
          { error: error.message, details: error.details },
          { status: error.status },
        );
      }
      if (error?.name === "ZodError") {
        return Response.json(
          {
            error: "Les informations saisies sont invalides.",
            details: formatZodError(error),
          },
          { status: 422 },
        );
      }
      if (error?.code === "P2002") {
        return Response.json(
          { error: "Un enregistrement avec ces valeurs existe déjà." },
          { status: 409 },
        );
      }
      console.error("Clinic API request failed:", error);
      return Response.json(
        { error: "Une erreur inattendue est survenue." },
        { status: 500 },
      );
    }
  });
}
