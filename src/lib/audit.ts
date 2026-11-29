import { prisma } from "./prisma";

// Records an important action. A failure here never breaks the main request.
export async function writeAudit(actorId: string | null, action: string, details?: string) {
  try {
    await prisma.auditLog.create({
      data: { actorId, action, details: details ? details.slice(0, 500) : null },
    });
  } catch (error) {
    console.error("Audit log failed:", error);
  }
}