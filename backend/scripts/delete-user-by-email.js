import { PrismaClient } from '@prisma/client';
import dotenv from 'dotenv';

dotenv.config();

const prisma = new PrismaClient();

async function main() {
  const email = process.argv[2];
  if (!email) {
    console.error('Usage: node scripts/delete-user-by-email.js <email>');
    process.exit(1);
  }

  console.log(`\n${'='.repeat(72)}`);
  console.log(`Deleting user and related records for: ${email}`);
  console.log('='.repeat(72));

  const user = await prisma.user.findUnique({
    where: { email },
    include: {
      customerProfile: true,
      applications: {
        select: {
          id: true,
        },
      },
      registryRecords: { select: { id: true } },
    },
  });

  if (!user) {
    console.log(`✓ User not found: ${email} (nothing to delete)`);
    return;
  }

  const userId = user.id;
  const applicationIds = user.applications.map(a => a.id);

  console.log(`✓ Found user: ${email}`);
  console.log(`  - ID: ${userId}`);
  console.log(`  - Role: ${user.role}`);
  console.log(`  - Applications: ${applicationIds.length}`);

  // OTP codes are keyed by email (not userId)
  const otpCodes = await prisma.otpCode.count({ where: { email } });
  if (otpCodes) console.log(`  - OTP Codes: ${otpCodes}`);

  // Audit logs: delete logs authored by user, plus logs for their applications, plus logs that mention their email in metadata (best-effort).
  const auditLogWhere = {
    OR: [
      { actorUserId: userId },
      ...(applicationIds.length > 0
        ? [{ entityType: 'APPLICATION', entityId: { in: applicationIds } }]
        : []),
      { metadataJson: { contains: email } },
    ],
  };
  const auditLogCount = await prisma.auditLog.count({ where: auditLogWhere });
  if (auditLogCount) console.log(`  - Audit Logs to delete: ${auditLogCount}`);

  // OCR events: delete those initiated by user, plus those tied to their applications
  const ocrWhere = {
    OR: [
      { userId },
      ...(applicationIds.length > 0 ? [{ applicationId: { in: applicationIds } }] : []),
    ],
  };
  const ocrCount = await prisma.ocrProcessingEvent.count({ where: ocrWhere });
  if (ocrCount) console.log(`  - OCR Events to delete: ${ocrCount}`);

  // Notifications: owned by user, plus notifications tied to their applications (if any)
  const notificationWhere = {
    OR: [
      { userId },
      ...(applicationIds.length > 0 ? [{ applicationId: { in: applicationIds } }] : []),
    ],
  };
  const notificationCount = await prisma.notification.count({ where: notificationWhere });
  if (notificationCount) console.log(`  - Notifications to delete: ${notificationCount}`);

  // Registry records can block user deletion (no cascade). Remove any that reference this user or their applications.
  const registryWhere = {
    OR: [
      { customerUserId: userId },
      ...(applicationIds.length > 0 ? [{ applicationId: { in: applicationIds } }] : []),
    ],
  };
  const registryCount = await prisma.registryRecord.count({ where: registryWhere });
  if (registryCount) console.log(`  - Registry Records to delete: ${registryCount}`);

  console.log('\nStarting deletion...\n');

  // 1) Registry records first (can block deletes)
  if (registryCount) {
    await prisma.registryRecord.deleteMany({ where: registryWhere });
    console.log('✓ Deleted registry records');
  }

  // 2) Applications (documents/notifications may cascade; still delete notifications separately to be safe)
  if (applicationIds.length > 0) {
    await prisma.application.deleteMany({ where: { customerUserId: userId } });
    console.log('✓ Deleted applications (and cascaded documents where applicable)');
  }

  // 3) OCR events (those not removed by cascades)
  if (ocrCount) {
    await prisma.ocrProcessingEvent.deleteMany({ where: ocrWhere });
    console.log('✓ Deleted OCR processing events');
  }

  // 4) Notifications (those not removed by cascades)
  if (notificationCount) {
    await prisma.notification.deleteMany({ where: notificationWhere });
    console.log('✓ Deleted notifications');
  }

  // 5) Audit logs
  if (auditLogCount) {
    await prisma.auditLog.deleteMany({ where: auditLogWhere });
    console.log('✓ Deleted audit logs');
  }

  // 6) OTP codes
  if (otpCodes) {
    await prisma.otpCode.deleteMany({ where: { email } });
    console.log('✓ Deleted OTP codes');
  }

  // 7) Customer profile (cascades on user delete, but delete explicitly for clarity)
  if (user.customerProfile) {
    const nidHash = user.customerProfile.nidHash;
    await prisma.customerProfile.delete({ where: { userId } });
    console.log('✓ Deleted customer profile');

    // Best-effort: remove NID record with same nidHash (likely created only for this demo user)
    if (nidHash) {
      const nidRecordCount = await prisma.nidRecord.count({ where: { nidHash } });
      if (nidRecordCount) {
        await prisma.nidRecord.deleteMany({ where: { nidHash } });
        console.log('✓ Deleted NID record linked to customer profile');
      }
    }
  }

  // 8) User
  await prisma.user.delete({ where: { id: userId } });
  console.log('✓ Deleted user');

  console.log(`\n✅ Completed deletion for ${email}`);
}

main()
  .catch((e) => {
    console.error('\n❌ Deletion failed:', e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });

