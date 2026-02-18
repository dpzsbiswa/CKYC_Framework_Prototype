import { PrismaClient } from '@prisma/client';
import bcrypt from 'bcrypt';

const prisma = new PrismaClient();

async function checkUsers() {
  console.log('Checking demo users in database...\n');

  const demoEmails = [
    'demo.customer@ckyc.local',
    're.user@ckyc.local',
    'registry.admin@ckyc.local',
    'nid.admin@ckyc.local',
    'bfi.bankA@ckyc.local',
    'bfi.financeB@ckyc.local',
  ];

  for (const email of demoEmails) {
    const user = await prisma.user.findUnique({
      where: { email },
    });

    if (user) {
      // Test password
      const testPassword = 'demo123';
      const isValid = await bcrypt.compare(testPassword, user.passwordHash);
      
      console.log(`✓ ${email}`);
      console.log(`  Role: ${user.role}`);
      console.log(`  Password matches "demo123": ${isValid ? 'YES' : 'NO'}`);
      if (!isValid) {
        console.log(`  ⚠️  WARNING: Password does not match! Run: npm run prisma:seed`);
      }
      console.log('');
    } else {
      console.log(`✗ ${email} - NOT FOUND`);
      console.log(`  Run: npm run prisma:seed to create this user\n`);
    }
  }

  await prisma.$disconnect();
}

checkUsers().catch(console.error);
