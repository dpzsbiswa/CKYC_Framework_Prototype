import { PrismaClient } from '@prisma/client';
import dotenv from 'dotenv';

dotenv.config();

const prisma = new PrismaClient();

async function main() {
  console.log('\n' + '='.repeat(60));
  console.log('NID VALIDATION LOGS CLEARANCE SCRIPT');
  console.log('='.repeat(60));

  try {
    // Count existing NID validation logs
    const count = await prisma.auditLog.count({
      where: {
        action: 'NID_VALIDATED',
        entityType: 'NID_RECORD',
      },
    });

    console.log(`\nFound ${count} NID validation log(s) to delete.`);

    if (count === 0) {
      console.log('No NID validation logs found. Nothing to delete.');
      return;
    }

    console.log(`\n⚠️  This will permanently delete all NID validation history.`);
    console.log(`   This includes:`);
    console.log(`   - All NID_VALIDATED audit logs`);
    console.log(`   - Validation history from activity logs`);
    console.log(`\n`);

    // Delete all NID validation logs
    console.log('Deleting NID validation logs...');
    const result = await prisma.auditLog.deleteMany({
      where: {
        action: 'NID_VALIDATED',
        entityType: 'NID_RECORD',
      },
    });

    console.log(`\n✅ Successfully deleted ${result.count} NID validation log(s)!`);
    console.log(`\n${'='.repeat(60)}`);
    console.log('CLEARANCE COMPLETE');
    console.log('='.repeat(60));

  } catch (error) {
    console.error('\n❌ Error clearing NID validation logs:', error);
    throw error;
  }
}

main()
  .catch((e) => {
    console.error('Fatal error:', e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
