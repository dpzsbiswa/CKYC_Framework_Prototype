import { PrismaClient } from '@prisma/client';
import dotenv from 'dotenv';

dotenv.config();

const prisma = new PrismaClient();

// Actions that are considered Registry Admin activity logs
const REGISTRY_ACTIONS = [
  'APPLICATION_APPROVED',
  'APPLICATION_REJECTED',
  'KIN_RESENT',
  'USER_BLOCKED',
  'USER_UNBLOCKED',
  'USER_CREATED',
  'USER_UPDATED',
  'USER_DELETED',
  'REPORT_EMAIL_SENT',
];

async function main() {
  console.log('\n' + '='.repeat(60));
  console.log('REGISTRY ADMIN ACTIVITY LOGS CLEARANCE SCRIPT');
  console.log('='.repeat(60));

  try {
    // Get all Registry Admin users
    const registryUsers = await prisma.user.findMany({
      where: {
        role: 'REGISTRY_ADMIN',
      },
      select: {
        id: true,
        email: true,
      },
    });

    console.log(`\nFound ${registryUsers.length} Registry Admin user(s):`);
    registryUsers.forEach((user, index) => {
      console.log(`  ${index + 1}. ${user.email} (ID: ${user.id})`);
    });

    if (registryUsers.length === 0) {
      console.log('\nNo Registry Admin users found. Nothing to clear.');
      return;
    }

    // Get all Registry activity logs
    const registryUserIds = registryUsers.map(user => user.id);
    const logs = await prisma.auditLog.findMany({
      where: {
        actorUserId: { in: registryUserIds },
        action: { in: REGISTRY_ACTIONS },
      },
      select: {
        id: true,
        action: true,
        actorUserId: true,
        timestamp: true,
      },
    });

    console.log(`\nFound ${logs.length} Registry Admin activity log(s) to delete.`);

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
      const user = registryUsers.find(u => u.id === log.actorUserId);
      const email = user ? user.email : 'Unknown';
      logsByUser[email] = (logsByUser[email] || 0) + 1;
    });

    console.log(`\nBreakdown by Registry Admin:`);
    Object.entries(logsByUser).forEach(([email, count]) => {
      console.log(`  - ${email}: ${count}`);
    });

    console.log(`\n⚠️  This will permanently delete all Registry Admin activity history.`);
    console.log(`   This includes:`);
    console.log(`   - Application approval logs`);
    console.log(`   - Application rejection logs`);
    console.log(`   - KIN resend logs`);
    console.log(`   - User account blocking/unblocking logs`);
    console.log(`   - User account creation/update/deletion logs`);
    console.log(`   - All Registry Admin activity history from activity logs`);
    console.log(`\n`);

    // Delete all Registry activity logs
    console.log('Deleting Registry Admin activity logs...');
    const result = await prisma.auditLog.deleteMany({
      where: {
        actorUserId: { in: registryUserIds },
        action: { in: REGISTRY_ACTIONS },
      },
    });

    console.log(`\n✅ Successfully deleted ${result.count} Registry Admin activity log(s)!`);
    console.log(`\n${'='.repeat(60)}`);
    console.log('CLEARANCE COMPLETE');
    console.log('='.repeat(60));

  } catch (error) {
    console.error('\n❌ Error clearing Registry Admin activity logs:', error);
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
