import { PrismaClient } from '@prisma/client';
import dotenv from 'dotenv';

dotenv.config();

const prisma = new PrismaClient();

const bfiEmails = [
  'bfi.banka@ckyc.local',
  'bfi.financeb@ckyc.local',
];

async function clearBfiRecords(email) {
  console.log(`\n${'='.repeat(60)}`);
  console.log(`Processing BFI user: ${email}`);
  console.log('='.repeat(60));

  try {
    // Find the BFI user
    const user = await prisma.user.findUnique({
      where: { email },
      include: {
        bfiAccessLogs: true,
        bfiSavedKycs: true,
        auditLogs: true,
        notifications: true,
        ocrProcessingEvents: true,
      },
    });

    if (!user) {
      console.log(`❌ BFI user ${email} not found. Skipping...`);
      return;
    }

    if (user.role !== 'BFI') {
      console.log(`⚠️  User ${email} is not a BFI user (role: ${user.role}). Skipping...`);
      return;
    }

    console.log(`✓ Found BFI user: ${email} (ID: ${user.id})`);
    console.log(`\nRecords to delete:`);
    console.log(`  - BFI Access Logs: ${user.bfiAccessLogs.length}`);
    console.log(`  - BFI Saved KYCs: ${user.bfiSavedKycs.length}`);
    console.log(`  - Audit Logs: ${user.auditLogs.length}`);
    console.log(`  - Notifications: ${user.notifications.length}`);
    console.log(`  - OCR Processing Events: ${user.ocrProcessingEvents.length}`);

    console.log(`\nStarting deletion...\n`);

    // 1. Delete BFI Access Logs
    if (user.bfiAccessLogs.length > 0) {
      console.log(`  Deleting ${user.bfiAccessLogs.length} BFI access log(s)...`);
      await prisma.bfiAccessLog.deleteMany({
        where: { bfiUserId: user.id },
      });
      console.log(`  ✓ BFI access logs deleted`);
    }

    // 2. Delete BFI Saved KYCs
    if (user.bfiSavedKycs.length > 0) {
      console.log(`  Deleting ${user.bfiSavedKycs.length} BFI saved KYC(s)...`);
      await prisma.bfiSavedKyc.deleteMany({
        where: { bfiUserId: user.id },
      });
      console.log(`  ✓ BFI saved KYCs deleted`);
    }

    // 3. Delete Audit Logs (where this user is the actor)
    if (user.auditLogs.length > 0) {
      console.log(`  Deleting ${user.auditLogs.length} audit log(s)...`);
      await prisma.auditLog.deleteMany({
        where: { actorUserId: user.id },
      });
      console.log(`  ✓ Audit logs deleted`);
    }

    // 4. Delete Notifications
    if (user.notifications.length > 0) {
      console.log(`  Deleting ${user.notifications.length} notification(s)...`);
      await prisma.notification.deleteMany({
        where: { userId: user.id },
      });
      console.log(`  ✓ Notifications deleted`);
    }

    // 5. Delete OCR Processing Events (if any)
    if (user.ocrProcessingEvents.length > 0) {
      console.log(`  Deleting ${user.ocrProcessingEvents.length} OCR processing event(s)...`);
      await prisma.ocrProcessingEvent.deleteMany({
        where: { userId: user.id },
      });
      console.log(`  ✓ OCR processing events deleted`);
    }

    console.log(`\n✅ Successfully cleared all records for BFI user ${email}!`);
    console.log(`   (User account preserved)`);

  } catch (error) {
    console.error(`\n❌ Error clearing records for BFI user ${email}:`, error);
    throw error;
  }
}

async function main() {
  console.log('\n' + '='.repeat(60));
  console.log('BFI RECORDS CLEARANCE SCRIPT');
  console.log('='.repeat(60));
  console.log(`\nBFI users to clear: ${bfiEmails.length}`);
  bfiEmails.forEach((email, index) => {
    console.log(`  ${index + 1}. ${email}`);
  });

  console.log(`\n⚠️  This will delete all records for these BFI users:`);
  console.log(`   - BFI Access Logs (KIN lookups)`);
  console.log(`   - BFI Saved KYCs`);
  console.log(`   - Audit Logs`);
  console.log(`   - Notifications`);
  console.log(`   - OCR Processing Events`);
  console.log(`\n✅ User accounts will be preserved.`);
  console.log(`\n`);

  for (const email of bfiEmails) {
    try {
      await clearBfiRecords(email);
    } catch (error) {
      console.error(`Failed to clear records for BFI user ${email}:`, error);
      // Continue with next user even if one fails
    }
  }

  console.log(`\n${'='.repeat(60)}`);
  console.log('CLEARANCE COMPLETE');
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
