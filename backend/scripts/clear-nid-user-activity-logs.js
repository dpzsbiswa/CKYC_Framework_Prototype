import { PrismaClient } from '@prisma/client';
import dotenv from 'dotenv';

dotenv.config();

const prisma = new PrismaClient();

async function main() {
  console.log('\n' + '='.repeat(60));
  console.log('NID ADMIN USER ACTIVITY LOGS CLEARANCE SCRIPT');
  console.log('='.repeat(60));

  try {
    // Get all NID_ADMIN users
    const nidAdminUsers = await prisma.user.findMany({
      where: {
        role: 'NID_ADMIN',
      },
      select: {
        id: true,
        email: true,
      },
    });

    console.log(`\nFound ${nidAdminUsers.length} NID_ADMIN user(s):`);
    nidAdminUsers.forEach((user, index) => {
      console.log(`  ${index + 1}. ${user.email} (ID: ${user.id})`);
    });

    if (nidAdminUsers.length === 0) {
      console.log('\nNo NID_ADMIN users found. Nothing to clear.');
      return;
    }

    // Count existing NID admin user activity logs
    const nidAdminUserIds = nidAdminUsers.map(user => user.id);
    const count = await prisma.auditLog.count({
      where: {
        action: {
          in: ['NID_RECORD_CREATED', 'NID_RECORD_UPDATED', 'NID_RECORD_DELETED'],
        },
        entityType: 'NID_RECORD',
        actorUserId: { in: nidAdminUserIds },
      },
    });

    console.log(`\nFound ${count} NID admin user activity log(s) to delete.`);

    if (count === 0) {
      console.log('No NID admin user activity logs found. Nothing to delete.');
      return;
    }

    // Get breakdown by action type
    const logs = await prisma.auditLog.findMany({
      where: {
        action: {
          in: ['NID_RECORD_CREATED', 'NID_RECORD_UPDATED', 'NID_RECORD_DELETED'],
        },
        entityType: 'NID_RECORD',
        actorUserId: { in: nidAdminUserIds },
      },
      select: {
        action: true,
        actorUserId: true,
      },
    });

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
      const user = nidAdminUsers.find(u => u.id === log.actorUserId);
      const email = user ? user.email : 'Unknown';
      logsByUser[email] = (logsByUser[email] || 0) + 1;
    });

    console.log(`\nBreakdown by NID Admin:`);
    Object.entries(logsByUser).forEach(([email, count]) => {
      console.log(`  - ${email}: ${count}`);
    });

    console.log(`\n⚠️  This will permanently delete all NID admin user activity history.`);
    console.log(`   This includes:`);
    console.log(`   - All NID_RECORD_CREATED audit logs`);
    console.log(`   - All NID_RECORD_UPDATED audit logs`);
    console.log(`   - All NID_RECORD_DELETED audit logs`);
    console.log(`   - Admin user activity history from activity logs`);
    console.log(`\n`);

    // Delete all NID admin user activity logs
    console.log('Deleting NID admin user activity logs...');
    const result = await prisma.auditLog.deleteMany({
      where: {
        action: {
          in: ['NID_RECORD_CREATED', 'NID_RECORD_UPDATED', 'NID_RECORD_DELETED'],
        },
        entityType: 'NID_RECORD',
        actorUserId: { in: nidAdminUserIds },
      },
    });

    console.log(`\n✅ Successfully deleted ${result.count} NID admin user activity log(s)!`);
    console.log(`\n${'='.repeat(60)}`);
    console.log('CLEARANCE COMPLETE');
    console.log('='.repeat(60));

  } catch (error) {
    console.error('\n❌ Error clearing NID admin user activity logs:', error);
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
