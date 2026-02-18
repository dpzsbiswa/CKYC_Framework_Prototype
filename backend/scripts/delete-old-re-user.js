import { PrismaClient } from '@prisma/client';
import dotenv from 'dotenv';

dotenv.config();

const prisma = new PrismaClient();

async function main() {
  const oldEmail = 're.user@ckyc.local';

  console.log(`Deleting user: ${oldEmail}`);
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
      console.log(`User ${oldEmail} not found. Nothing to delete.`);
      return;
    }

    console.log(`Found user: ${oldEmail} (ID: ${oldUser.id})`);
    console.log(`  - Applications assigned: ${oldUser.reportingEntityApplications.length}`);
    console.log(`  - Audit logs: ${oldUser.auditLogs.length}\n`);

    // Check if there are any applications still assigned
    const applicationsStillAssigned = await prisma.application.findMany({
      where: {
        reportingEntityId: oldUser.id,
      },
    });

    if (applicationsStillAssigned.length > 0) {
      console.warn(`⚠ WARNING: There are still ${applicationsStillAssigned.length} applications assigned to this user.`);
      console.warn('Please migrate them first before deleting the user.\n');
      process.exit(1);
    }

    // Delete the user
    console.log('Deleting user...');
    await prisma.user.delete({
      where: { id: oldUser.id },
    });

    console.log(`✓ User ${oldEmail} deleted successfully!`);

  } catch (error) {
    console.error('Error deleting user:', error);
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
