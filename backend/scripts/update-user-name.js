import { PrismaClient } from '@prisma/client';
import dotenv from 'dotenv';

dotenv.config();

const prisma = new PrismaClient();

async function main() {
  const email = 'biswa.dpzs@gmail.com';
  const fullName = 'Dipesh Biswokarma';

  console.log(`Updating user ${email} with full name: ${fullName}`);

  try {
    const user = await prisma.user.findUnique({
      where: { email: email.toLowerCase().trim() },
    });

    if (!user) {
      console.error(`User with email ${email} not found.`);
      process.exit(1);
    }

    const updated = await prisma.user.update({
      where: { email: email.toLowerCase().trim() },
      data: { name: fullName },
    });

    console.log('User updated successfully:');
    console.log(`  Email: ${updated.email}`);
    console.log(`  Name: ${updated.name}`);
    console.log(`  Role: ${updated.role}`);
  } catch (error) {
    console.error('Error updating user:', error);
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
