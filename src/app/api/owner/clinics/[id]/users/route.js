import { prisma } from "@/lib/db/prisma";
import { ApiError, ownerRoute } from "@/lib/owner-api";

export const GET = ownerRoute(async (_request, { params }) => {
  const { id: clinicId } = await params;
  const clinic = await prisma.clinic.findFirst({
    where: { id: clinicId, deletedAt: null },
    select: { id: true },
  });
  if (!clinic) throw new ApiError("Cabinet introuvable.", 404);

  const [memberships, roles] = await Promise.all([
    prisma.clinicUser.findMany({
      where: { clinicId },
      orderBy: [{ role: "asc" }, { user: { name: "asc" } }],
      select: {
        role: true,
        isActive: true,
        joinedAt: true,
        user: { select: { id: true, name: true, email: true } },
      },
    }),
    prisma.role.findMany({
      where: {
        OR: [
          { clinicId: null, isSystem: true },
          { clinicId, isSystem: false },
        ],
      },
      select: {
        name: true,
        rolePermissions: {
          orderBy: { permission: { group: "asc" } },
          select: { permission: { select: { name: true, group: true } } },
        },
      },
    }),
  ]);
  const permissionsByRole = new Map(
    roles.map((role) => [
      role.name,
      role.rolePermissions.map(({ permission }) => permission),
    ]),
  );

  return Response.json({
    users: memberships.map(({ user, role, isActive, joinedAt }) => ({
      ...user,
      role,
      isActive,
      joinedAt,
      permissions: permissionsByRole.get(role) ?? [],
    })),
  });
});
