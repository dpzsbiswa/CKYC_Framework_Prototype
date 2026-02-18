import { PrismaClient } from '@prisma/client';
import dotenv from 'dotenv';

dotenv.config();

const prisma = new PrismaClient();

async function main() {
  const bfiUsers = await prisma.user.findMany({
    where: { role: 'BFI' },
    select: { id: true, email: true },
    orderBy: { email: 'asc' },
  });

  console.log(`Found ${bfiUsers.length} BFI user(s).`);
  for (const u of bfiUsers) {
    const savedCount = await prisma.bfiSavedKyc.count({ where: { bfiUserId: u.id } });
    const accessCount = await prisma.bfiAccessLog.count({ where: { bfiUserId: u.id } });
    const auditCount = await prisma.auditLog.count({
      where: {
        actorUserId: u.id,
        action: { in: ['BFI_VERIFY_KIN', 'BFI_VERIFY_KIN_FAILED', 'BFI_SAVE_KYC'] },
      },
    });
    console.log(`- ${u.email} (id=${u.id}) savedKycs=${savedCount} accessLogs=${accessCount} activityLogs=${auditCount}`);
  }
}

main()
  .catch((e) => {
    console.error('❌ Failed:', e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });

