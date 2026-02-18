import { PrismaClient } from '@prisma/client';
import dotenv from 'dotenv';

dotenv.config();

const prisma = new PrismaClient();

async function main() {
  const oldEmail = 're.user@ckyc.local';
  const newEmail = 're01.user@ckyc.local';

  console.log('Starting migration from', oldEmail, 'to', newEmail);
  console.log('==========================================\n');

  try {
    // Find the old user
    const oldUser = await prisma.user.findUnique({
      where: { email: oldEmail },
      include: {
        reportingEntityApplications: true,
        auditLogs: true,
      },
    });

    if (!oldUser) {
      console.log(`User ${oldEmail} not found. Nothing to migrate.`);
      return;
    }

    console.log(`Found old user: ${oldUser.email} (ID: ${oldUser.id})`);
    console.log(`  - Applications assigned: ${oldUser.reportingEntityApplications.length}`);
    console.log(`  - Audit logs: ${oldUser.auditLogs.length}\n`);

    // Find the new user
    const newUser = await prisma.user.findUnique({
      where: { email: newEmail },
    });

    if (!newUser) {
      console.error(`New user ${newEmail} not found. Please create it first.`);
      process.exit(1);
    }

    console.log(`Found new user: ${newUser.email} (ID: ${newUser.id})\n`);

    // Migrate applications
    const applicationsToMigrate = await prisma.application.findMany({
      where: {
        reportingEntityId: oldUser.id,
      },
    });

    console.log(`Migrating ${applicationsToMigrate.length} applications...`);
    let migratedApps = 0;
    for (const app of applicationsToMigrate) {
      await prisma.application.update({
        where: { id: app.id },
        data: {
          reportingEntityId: newUser.id,
        },
      });
      migratedApps++;
    }
    console.log(`✓ Migrated ${migratedApps} applications\n`);

    // Migrate audit logs (if they reference the old user as actor)
    const auditLogsToMigrate = await prisma.auditLog.findMany({
      where: {
        actorUserId: oldUser.id,
      },
    });

    console.log(`Migrating ${auditLogsToMigrate.length} audit logs...`);
    let migratedLogs = 0;
    for (const log of auditLogsToMigrate) {
      await prisma.auditLog.update({
        where: { id: log.id },
        data: {
          actorUserId: newUser.id,
        },
      });
      migratedLogs++;
    }
    console.log(`✓ Migrated ${migratedLogs} audit logs\n`);

    // Check for any other references in metadata (if needed)
    // Note: This is a basic migration. If there are other references in JSON fields,
    // they would need to be handled separately.

    console.log('Migration Summary:');
    console.log('==================');
    console.log(`Applications migrated: ${migratedApps}`);
    console.log(`Audit logs migrated: ${migratedLogs}`);
    console.log(`\n✓ Migration completed successfully!`);

    // Optionally delete the old user (commented out for safety)
    // Uncomment the following lines if you want to delete the old user after migration
    /*
    console.log(`\nDeleting old user ${oldEmail}...`);
    await prisma.user.delete({
      where: { id: oldUser.id },
    });
    console.log(`✓ Old user deleted`);
    */

  } catch (error) {
    console.error('Error during migration:', error);
    process.exit(1);
  }
}

main()
  .catch((e) => {
    console.error('Error:', e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
