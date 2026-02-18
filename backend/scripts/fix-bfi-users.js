import { PrismaClient } from '@prisma/client';
import bcrypt from 'bcrypt';
import dotenv from 'dotenv';

dotenv.config();

const prisma = new PrismaClient();

async function fixBfiUsers() {
  console.log('Fixing BFI users in database...\n');

  // Old emails with mixed case
  const oldEmails = [
    'bfi.bankA@ckyc.local',
    'bfi.financeB@ckyc.local',
  ];

  // New emails (all lowercase)
  const newEmails = [
    'bfi.banka@ckyc.local',
    'bfi.financeb@ckyc.local',
  ];

  const demoPassword = 'demo123';
  const passwordHash = await bcrypt.hash(demoPassword, 10);

  for (let i = 0; i < oldEmails.length; i++) {
    const oldEmail = oldEmails[i];
    const newEmail = newEmails[i];

    // Check if old email exists
    const oldUser = await prisma.user.findUnique({
      where: { email: oldEmail },
    });

    // Check if new email exists
    const newUser = await prisma.user.findUnique({
      where: { email: newEmail },
    });

    if (oldUser) {
      if (newUser) {
        // Both exist - delete old one
        console.log(`Deleting duplicate user: ${oldEmail}`);
        await prisma.user.delete({
          where: { email: oldEmail },
        });
      } else {
        // Update old email to new email
        console.log(`Updating email from ${oldEmail} to ${newEmail}`);
        await prisma.user.update({
          where: { email: oldEmail },
          data: {
            email: newEmail,
            passwordHash, // Also update password to demo123
          },
        });
      }
    } else if (!newUser) {
      // Neither exists - create new one
      console.log(`Creating new user: ${newEmail}`);
      await prisma.user.create({
        data: {
          email: newEmail,
          passwordHash,
          role: 'BFI',
        },
      });
    } else {
      // New user exists, just update password
      console.log(`Updating password for existing user: ${newEmail}`);
      await prisma.user.update({
        where: { email: newEmail },
        data: { passwordHash },
      });
    }
  }

  console.log('\nBFI users fixed!');
  console.log('Use these emails to login:');
  console.log('  - bfi.banka@ckyc.local');
  console.log('  - bfi.financeb@ckyc.local');
  console.log('Password: demo123\n');

  await prisma.$disconnect();
}

fixBfiUsers().catch(console.error);
