import { PrismaClient } from '@prisma/client';
import dotenv from 'dotenv';

dotenv.config();

const prisma = new PrismaClient();

function parseDateRangeUtc(dateStr) {
  // dateStr: YYYY-MM-DD
  const start = new Date(`${dateStr}T00:00:00.000Z`);
  const end = new Date(`${dateStr}T23:59:59.999Z`);
  if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime())) {
    throw new Error(`Invalid date: ${dateStr}. Expected YYYY-MM-DD`);
  }
  return { start, end };
}

async function main() {
  const reEmail = process.argv[2];
  const dateStr = process.argv[3];
  const needle = process.argv[4]; // optional string match against metadataJson

  if (!reEmail || !dateStr) {
    console.error('Usage: node scripts/delete-re-activity-logs-by-date.js <reEmail> <YYYY-MM-DD> [needle]');
    console.error('Example: node scripts/delete-re-activity-logs-by-date.js re01.user@ckyc.local 2026-02-15 "CKYC-2026-EOS5BJ"');
    process.exit(1);
  }

  const { start, end } = parseDateRangeUtc(dateStr);

  const reUser = await prisma.user.findFirst({
    where: { email: reEmail },
    select: { id: true, email: true, role: true },
  });

  if (!reUser) {
    console.log(`❌ Reporting Entity user not found: ${reEmail}`);
    return;
  }
  if (reUser.role !== 'REPORTING_ENTITY') {
    console.log(`❌ User found but role is not REPORTING_ENTITY (role=${reUser.role}). Aborting.`);
    return;
  }

  const RE_ACTIONS = [
    'APPLICATION_RE_VERIFIED',
    'APPLICATION_FORWARDED',
    'NID_VALIDATED',
    'RE_KIN_LOOKUP',
    'EMAIL_VERIFICATION_MARKED',
    'NID_RECORD_VERIFICATION_MARKED',
    'APPLICATION_REJECTED_BY_RE',
  ];

  const where = {
    actorUserId: reUser.id,
    action: { in: RE_ACTIONS },
    timestamp: { gte: start, lte: end },
    ...(needle ? { metadataJson: { contains: needle } } : {}),
  };

  const logs = await prisma.auditLog.findMany({
    where,
    orderBy: { timestamp: 'desc' },
    select: { id: true, action: true, entityType: true, entityId: true, timestamp: true, metadataJson: true },
  });

  console.log(`\nRE: ${reUser.email} (id=${reUser.id})`);
  console.log(`Date (UTC): ${dateStr}  [${start.toISOString()} .. ${end.toISOString()}]`);
  console.log(`Needle: ${needle || '(none)'}\n`);
  console.log(`Matching activity logs: ${logs.length}`);

  if (logs.length === 0) {
    console.log('✓ Nothing to delete.');
    return;
  }

  logs.slice(0, 50).forEach((l, idx) => {
    console.log(
      `  ${idx + 1}. id=${l.id} action=${l.action} entity=${l.entityType}:${l.entityId || 'N/A'} time=${l.timestamp.toISOString()}`
    );
  });
  if (logs.length > 50) console.log('  ... (truncated)');

  const ids = logs.map(l => l.id);
  const del = await prisma.auditLog.deleteMany({ where: { id: { in: ids } } });
  console.log(`\n✓ Deleted activity logs: ${del.count}`);
}

main()
  .catch((e) => {
    console.error('\n❌ Failed:', e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });

