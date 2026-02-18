import { PrismaClient } from '@prisma/client';
import dotenv from 'dotenv';

dotenv.config();

// Set timezone to Nepal before any date operations
process.env.TZ = 'Asia/Kathmandu';

const prisma = new PrismaClient();

async function main() {
  console.log('\n' + '='.repeat(60));
  console.log('TIMEZONE VERIFICATION');
  console.log('='.repeat(60));

  const now = new Date();
  const timezone = Intl.DateTimeFormat().resolvedOptions().timeZone;
  const offset = now.getTimezoneOffset() * -1; // Convert to positive offset
  const offsetHours = Math.floor(Math.abs(offset) / 60);
  const offsetMinutes = Math.abs(offset) % 60;
  const offsetSign = offset >= 0 ? '+' : '-';

  console.log(`\nCurrent Timezone: ${timezone}`);
  console.log(`UTC Offset: GMT${offsetSign}${offsetHours}:${String(offsetMinutes).padStart(2, '0')}`);
  console.log(`Current Time: ${now.toString()}`);
  console.log(`ISO String: ${now.toISOString()}`);

  // Expected values for Nepal
  // Note: IANA timezone can be either "Asia/Kathmandu" or "Asia/Katmandu" (both are valid)
  const expectedTimezones = ['Asia/Kathmandu', 'Asia/Katmandu'];
  const expectedOffset = 345; // 5 hours 45 minutes = 345 minutes

  console.log(`\n` + '='.repeat(60));
  console.log('VERIFICATION');
  console.log('='.repeat(60));

  if (expectedTimezones.includes(timezone)) {
    console.log(`✅ Timezone is correctly set to: ${timezone} (Nepal Time)`);
  } else {
    console.log(`❌ Timezone is ${timezone}, expected one of: ${expectedTimezones.join(' or ')}`);
    console.log(`   Please set TZ=Asia/Kathmandu environment variable`);
  }

  if (offset === expectedOffset) {
    console.log(`✅ UTC Offset is correct: GMT+5:45`);
  } else {
    console.log(`❌ UTC Offset is GMT${offsetSign}${offsetHours}:${String(offsetMinutes).padStart(2, '0')}, expected GMT+5:45`);
  }

  // Test database timestamp
  try {
    const testUser = await prisma.user.findFirst({
      select: { createdAt: true },
    });

    if (testUser) {
      console.log(`\nDatabase Timestamp Example:`);
      console.log(`  Created At (from DB): ${testUser.createdAt}`);
      console.log(`  As Local String: ${new Date(testUser.createdAt).toString()}`);
    }
  } catch (error) {
    console.log(`\n⚠️  Could not fetch database timestamp: ${error.message}`);
  }

  console.log(`\n` + '='.repeat(60));
}

main()
  .catch((e) => {
    console.error('Error:', e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
