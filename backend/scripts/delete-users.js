import { PrismaClient } from '@prisma/client';
import dotenv from 'dotenv';

dotenv.config();

const prisma = new PrismaClient();

const emailsToDelete = [
  'biswa.dpzs@gmail.com',
  'edusecure2025@gmail.com',
  'rupabk21@gmail.com',
];

async function deleteUserAndAllRecords(email) {
  console.log(`\n${'='.repeat(60)}`);
  console.log(`Processing user: ${email}`);
  console.log('='.repeat(60));

  try {
    // Find the user
    const user = await prisma.user.findUnique({
      where: { email },
      include: {
        customerProfile: true,
        applications: {
          include: {
            documents: true,
            registryRecord: true,
            ocrProcessingEvents: true,
            notifications: true,
          },
        },
        registryRecords: true,
        bfiAccessLogs: true,
        bfiSavedKycs: true,
        ocrProcessingEvents: true,
        notifications: true,
        auditLogs: true,
      },
    });

    if (!user) {
      console.log(`❌ User ${email} not found. Skipping...`);
      return;
    }

    console.log(`✓ Found user: ${email} (ID: ${user.id}, Role: ${user.role})`);
    console.log(`\nRecords to delete:`);
    console.log(`  - Applications: ${user.applications.length}`);
    console.log(`  - Registry Records: ${user.registryRecords.length}`);
    console.log(`  - Customer Profile: ${user.customerProfile ? 1 : 0}`);
    console.log(`  - BFI Access Logs: ${user.bfiAccessLogs.length}`);
    console.log(`  - BFI Saved KYCs: ${user.bfiSavedKycs.length}`);
    console.log(`  - OCR Processing Events: ${user.ocrProcessingEvents.length}`);
    console.log(`  - Notifications: ${user.notifications.length}`);
    console.log(`  - Audit Logs: ${user.auditLogs.length}`);

    // Count documents
    const totalDocuments = user.applications.reduce((sum, app) => sum + app.documents.length, 0);
    console.log(`  - Documents: ${totalDocuments}`);

    // Count OTP codes
    const otpCodes = await prisma.otpCode.count({
      where: { email },
    });
    console.log(`  - OTP Codes: ${otpCodes}`);

    console.log(`\nStarting deletion...\n`);

    // 1. Delete RegistryRecords (must be deleted first due to RESTRICT constraint)
    if (user.registryRecords.length > 0) {
      console.log(`  Deleting ${user.registryRecords.length} registry record(s)...`);
      await prisma.registryRecord.deleteMany({
        where: { customerUserId: user.id },
      });
      console.log(`  ✓ Registry records deleted`);
    }

    // Also delete registry records linked to user's applications
    const applicationIds = user.applications.map(app => app.id);
    if (applicationIds.length > 0) {
      const linkedRegistryRecords = await prisma.registryRecord.findMany({
        where: { applicationId: { in: applicationIds } },
      });
      if (linkedRegistryRecords.length > 0) {
        console.log(`  Deleting ${linkedRegistryRecords.length} registry record(s) linked to applications...`);
        await prisma.registryRecord.deleteMany({
          where: { applicationId: { in: applicationIds } },
        });
        console.log(`  ✓ Linked registry records deleted`);
      }
    }

    // 2. Delete Applications (this will cascade delete documents, notifications, ocrProcessingEvents)
    if (user.applications.length > 0) {
      console.log(`  Deleting ${user.applications.length} application(s)...`);
      await prisma.application.deleteMany({
        where: { customerUserId: user.id },
      });
      console.log(`  ✓ Applications deleted (documents, notifications, and OCR events cascaded)`);
    }

    // 3. Delete OCR Processing Events (those not linked to applications)
    if (user.ocrProcessingEvents.length > 0) {
      console.log(`  Deleting ${user.ocrProcessingEvents.length} OCR processing event(s)...`);
      await prisma.ocrProcessingEvent.deleteMany({
        where: { userId: user.id },
      });
      console.log(`  ✓ OCR processing events deleted`);
    }

    // 4. Delete Notifications (those not linked to applications)
    if (user.notifications.length > 0) {
      console.log(`  Deleting ${user.notifications.length} notification(s)...`);
      await prisma.notification.deleteMany({
        where: { userId: user.id },
      });
      console.log(`  ✓ Notifications deleted`);
    }

    // 5. Delete BFI Access Logs
    if (user.bfiAccessLogs.length > 0) {
      console.log(`  Deleting ${user.bfiAccessLogs.length} BFI access log(s)...`);
      await prisma.bfiAccessLog.deleteMany({
        where: { bfiUserId: user.id },
      });
      console.log(`  ✓ BFI access logs deleted`);
    }

    // 6. Delete BFI Saved KYCs
    if (user.bfiSavedKycs.length > 0) {
      console.log(`  Deleting ${user.bfiSavedKycs.length} BFI saved KYC(s)...`);
      await prisma.bfiSavedKyc.deleteMany({
        where: { bfiUserId: user.id },
      });
      console.log(`  ✓ BFI saved KYCs deleted`);
    }

    // 7. Delete Audit Logs
    if (user.auditLogs.length > 0) {
      console.log(`  Deleting ${user.auditLogs.length} audit log(s)...`);
      await prisma.auditLog.deleteMany({
        where: { actorUserId: user.id },
      });
      console.log(`  ✓ Audit logs deleted`);
    }

    // 8. Delete OTP Codes
    if (otpCodes > 0) {
      console.log(`  Deleting ${otpCodes} OTP code(s)...`);
      await prisma.otpCode.deleteMany({
        where: { email },
      });
      console.log(`  ✓ OTP codes deleted`);
    }

    // 9. Delete Customer Profile (will cascade from user, but delete explicitly for clarity)
    if (user.customerProfile) {
      console.log(`  Deleting customer profile...`);
      await prisma.customerProfile.delete({
        where: { userId: user.id },
      });
      console.log(`  ✓ Customer profile deleted`);
    }

    // 10. Finally, delete the User
    console.log(`  Deleting user...`);
    await prisma.user.delete({
      where: { id: user.id },
    });
    console.log(`  ✓ User deleted`);

    console.log(`\n✅ Successfully deleted user ${email} and all related records!`);

  } catch (error) {
    console.error(`\n❌ Error deleting user ${email}:`, error);
    throw error;
  }
}

async function main() {
  console.log('\n' + '='.repeat(60));
  console.log('USER DELETION SCRIPT');
  console.log('='.repeat(60));
  console.log(`\nUsers to delete: ${emailsToDelete.length}`);
  emailsToDelete.forEach((email, index) => {
    console.log(`  ${index + 1}. ${email}`);
  });

  console.log(`\n⚠️  WARNING: This will permanently delete all data for these users!`);
  console.log(`   This includes:`);
  console.log(`   - User accounts`);
  console.log(`   - All applications`);
  console.log(`   - All documents`);
  console.log(`   - Registry records`);
  console.log(`   - Customer profiles`);
  console.log(`   - All related logs and records`);
  console.log(`\n`);

  for (const email of emailsToDelete) {
    try {
      await deleteUserAndAllRecords(email);
    } catch (error) {
      console.error(`Failed to delete user ${email}:`, error);
      // Continue with next user even if one fails
    }
  }

  console.log(`\n${'='.repeat(60)}`);
  console.log('DELETION COMPLETE');
  console.log('='.repeat(60));
}

main()
  .catch((e) => {
    console.error('Fatal error:', e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
