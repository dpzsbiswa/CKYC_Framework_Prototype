import { prisma } from '../lib/prisma.js';

/**
 * Log audit event
 */
export async function logAudit({
  actorUserId = null,
  action,
  entityType,
  entityId = null,
  metadata = {},
}) {
  try {
    await prisma.auditLog.create({
      data: {
        actorUserId,
        action,
        entityType,
        entityId,
        metadataJson: JSON.stringify(metadata),
      },
    });
  } catch (error) {
    console.error('Error logging audit:', error);
    // Don't throw - audit logging should not break the main flow
  }
}
