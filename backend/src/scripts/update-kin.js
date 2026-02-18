import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

/**
 * Generate new KIN in format CKYC-YYYY-XXXXXX
 */
function generateNewKin() {
  const currentYear = new Date().getFullYear();
  const chars = '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ';
  
  // Generate 6-character alphanumeric code
  let code = '';
  for (let i = 0; i < 6; i++) {
    code += chars.charAt(Math.floor(Math.random() * chars.length));
  }
  
  return `CKYC-${currentYear}-${code}`;
}

async function updateKinForApplication(applicationId) {
  try {
    console.log(`🔍 Looking up application: ${applicationId}`);
    
    // Find the application and its registry record
    const application = await prisma.application.findUnique({
      where: { id: applicationId },
      include: {
        registryRecord: true,
      },
    });

    if (!application) {
      console.error(`❌ Application not found: ${applicationId}`);
      return;
    }

    console.log(`✅ Application found: ${application.id}`);
    console.log(`   Status: ${application.status}`);

    if (!application.registryRecord) {
      console.error(`❌ No registry record found for this application`);
      return;
    }

    const oldKin = application.registryRecord.kin;
    console.log(`📋 Current KIN: ${oldKin}`);

    // Generate new KIN
    let newKin;
    let exists = true;
    let attempts = 0;
    
    while (exists && attempts < 100) {
      attempts++;
      newKin = generateNewKin();
      
      const existing = await prisma.registryRecord.findUnique({
        where: { kin: newKin },
      });
      exists = !!existing;
    }

    if (attempts >= 100) {
      console.error(`❌ Failed to generate unique KIN after ${attempts} attempts`);
      return;
    }

    console.log(`🆕 New KIN: ${newKin}`);

    // Update the registry record
    await prisma.registryRecord.update({
      where: { id: application.registryRecord.id },
      data: {
        kin: newKin,
      },
    });

    console.log(`✅ Successfully updated KIN from ${oldKin} to ${newKin}`);
    console.log(`\n📝 Summary:`);
    console.log(`   Application ID: ${applicationId}`);
    console.log(`   Old KIN: ${oldKin}`);
    console.log(`   New KIN: ${newKin}`);
    console.log(`   When you resend the KIN email, it will use: ${newKin}`);

  } catch (error) {
    console.error('❌ Error updating KIN:', error);
    throw error;
  } finally {
    await prisma.$disconnect();
  }
}

// Get application ID from command line argument
const applicationId = process.argv[2];

if (!applicationId) {
  console.error('❌ Please provide an application ID');
  console.log('Usage: node update-kin.js <application-id>');
  process.exit(1);
}

updateKinForApplication(applicationId)
  .then(() => {
    console.log('\n✅ Update completed successfully!');
    process.exit(0);
  })
  .catch((error) => {
    console.error('\n❌ Update failed:', error);
    process.exit(1);
  });
