import { PrismaClient } from '@prisma/client';
import dotenv from 'dotenv';

dotenv.config();

const prisma = new PrismaClient();

// Actions that are considered Reporting Entity activity logs
const RE_ACTIONS = [
  'APPLICATION_RE_VERIFIED',
  'APPLICATION_FORWARDED',
  'NID_VALIDATED',
  'RE_KIN_LOOKUP',
  'EMAIL_VERIFICATION_MARKED',
  'NID_RECORD_VERIFICATION_MARKED',
];

async function main() {
  console.log('\n' + '='.repeat(60));
  console.log('REPORTING ENTITY ACTIVITY LOGS CLEARANCE SCRIPT');
  console.log('='.repeat(60));

  try {
    // Get all Reporting Entity users
    const reUsers = await prisma.user.findMany({
      where: {
        role: 'REPORTING_ENTITY',
      },
      select: {
        id: true,
        email: true,
      },
    });

    console.log(`\nFound ${reUsers.length} Reporting Entity user(s):`);
    reUsers.forEach((user, index) => {
      console.log(`  ${index + 1}. ${user.email} (ID: ${user.id})`);
    });

    if (reUsers.length === 0) {
      console.log('\nNo Reporting Entity users found. Nothing to clear.');
      return;
    }

    // Get all RE activity logs
    const reUserIds = reUsers.map(user => user.id);
    const logs = await prisma.auditLog.findMany({
      where: {
        actorUserId: { in: reUserIds },
        action: { in: RE_ACTIONS },
      },
      select: {
        id: true,
        action: true,
        actorUserId: true,
        timestamp: true,
      },
    });

    console.log(`\nFound ${logs.length} Reporting Entity activity log(s) to delete.`);

    if (logs.length === 0) {
      console.log('No activity logs found. Nothing to delete.');
      return;
    }

    // Count logs by action type
    const logsByAction = {};
    logs.forEach(log => {
      logsByAction[log.action] = (logsByAction[log.action] || 0) + 1;
    });

    console.log(`\nBreakdown by action type:`);
    Object.entries(logsByAction).forEach(([action, count]) => {
      console.log(`  - ${action}: ${count}`);
    });

    // Count logs by user
    const logsByUser = {};
    logs.forEach(log => {
      const user = reUsers.find(u => u.id === log.actorUserId);
      const email = user ? user.email : 'Unknown';
      logsByUser[email] = (logsByUser[email] || 0) + 1;
    });

    console.log(`\nBreakdown by Reporting Entity:`);
    Object.entries(logsByUser).forEach(([email, count]) => {
      console.log(`  - ${email}: ${count}`);
    });

    console.log(`\n⚠️  This will permanently delete all Reporting Entity activity history.`);
    console.log(`   This includes:`);
    console.log(`   - Application verification logs`);
    console.log(`   - Application forwarding logs`);
    console.log(`   - NID validation logs`);
    console.log(`   - KIN lookup logs`);
    console.log(`   - Email verification logs`);
    console.log(`   - NID record verification logs`);
    console.log(`\n`);

    // Delete all RE activity logs
    console.log('Deleting Reporting Entity activity logs...');
    const result = await prisma.auditLog.deleteMany({
      where: {
        actorUserId: { in: reUserIds },
        action: { in: RE_ACTIONS },
      },
    });

    console.log(`\n✅ Successfully deleted ${result.count} Reporting Entity activity log(s)!`);
    console.log(`\n${'='.repeat(60)}`);
    console.log('CLEARANCE COMPLETE');
    console.log('='.repeat(60));

  } catch (error) {
    console.error('\n❌ Error clearing Reporting Entity activity logs:', error);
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
