/**
 * Script to fix application status for applications that have KIN issued
 * but status is not KIN_ISSUED
 * 
 * Run with: node backend/src/scripts/fix-kin-status.js
 */

import { prisma } from '../lib/prisma.js';

async function fixKinStatus() {
  try {
    console.log('Checking for applications with issued KINs...');

    // Find all registry records that have an applicationId
    const registryRecords = await prisma.registryRecord.findMany({
      where: {
        applicationId: {
          not: null,
        },
      },
      include: {
        application: {
          select: {
            id: true,
            status: true,
          },
        },
      },
    });

    console.log(`Found ${registryRecords.length} registry records with applications`);

    let updatedCount = 0;

    for (const record of registryRecords) {
      if (!record.application) {
        console.log(`⚠️  Registry record ${record.id} (KIN: ${record.kin}) has applicationId ${record.applicationId} but application not found`);
        continue;
      }

      console.log(`Application ${record.application.id}: status = ${record.application.status}, KIN = ${record.kin}`);

      if (record.application.status !== 'KIN_ISSUED') {
        console.log(
          `  → Updating from ${record.application.status} to KIN_ISSUED`
        );

        await prisma.application.update({
          where: { id: record.application.id },
          data: {
            status: 'KIN_ISSUED',
            updatedAt: new Date(),
          },
        });

        updatedCount++;
      } else {
        console.log(`  ✓ Already has KIN_ISSUED status`);
      }
    }

    console.log(`\n✅ Fixed ${updatedCount} application(s) status to KIN_ISSUED`);
    console.log('Done!');
  } catch (error) {
    console.error('Error fixing KIN status:', error);
    process.exit(1);
  } finally {
    await prisma.$disconnect();
  }
}

fixKinStatus();
