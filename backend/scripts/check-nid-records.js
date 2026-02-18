import { PrismaClient } from '@prisma/client';
import dotenv from 'dotenv';

dotenv.config();

const prisma = new PrismaClient();

async function main() {
  try {
    const count = await prisma.nidRecord.count();
    console.log(`Total NID records in database: ${count}\n`);

    if (count > 0) {
      const records = await prisma.nidRecord.findMany({
        select: {
          id: true,
          nidMasked: true,
          createdAt: true,
        },
        orderBy: { createdAt: 'desc' },
        take: 10,
      });

      console.log('Recent NID records:');
      records.forEach((record, index) => {
        console.log(`${index + 1}. ID: ${record.id}`);
        console.log(`   NID Masked: ${record.nidMasked}`);
        console.log(`   Created: ${record.createdAt}`);
        console.log('');
      });
    } else {
      console.log('No NID records found in the database.');
    }
  } catch (error) {
    console.error('Error:', error);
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
