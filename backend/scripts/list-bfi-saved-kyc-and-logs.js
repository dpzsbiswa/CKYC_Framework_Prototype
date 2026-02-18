import { PrismaClient } from '@prisma/client';
import dotenv from 'dotenv';

dotenv.config();

const prisma = new PrismaClient();

function extractKinFromMetadataJson(metadataJson) {
  if (!metadataJson) return null;
  try {
    const obj = JSON.parse(metadataJson);
    return obj?.kin || null;
  } catch {
    return null;
  }
}

function extractNameFromKycData(kycDataJson) {
  if (!kycDataJson) return null;
  try {
    const obj = JSON.parse(kycDataJson);
    return (
      obj?.fullName ||
      obj?.name ||
      obj?.customerName ||
      obj?.customer?.fullName ||
      obj?.customer?.name ||
      null
    );
  } catch {
    return null;
  }
}

async function main() {
  const bfiEmailArg = process.argv[2];
  if (!bfiEmailArg) {
    console.error('Usage: node scripts/list-bfi-saved-kyc-and-logs.js <bfiEmail>');
    process.exit(1);
  }

  const emailCandidates = Array.from(
    new Set([
      bfiEmailArg,
      bfiEmailArg.toLowerCase(),
      bfiEmailArg.replace('banka', 'bankA'),
      bfiEmailArg.replace('bankA', 'banka'),
    ])
  );

  // Prefer exact match if available (banka and bankA can be different users)
  let bfiUser = await prisma.user.findUnique({
    where: { email: bfiEmailArg },
    select: { id: true, email: true, role: true },
  });
  if (!bfiUser) {
    bfiUser = await prisma.user.findFirst({
      where: { email: { in: emailCandidates } },
      select: { id: true, email: true, role: true },
    });
  }

  if (!bfiUser) {
    console.log('❌ BFI user not found.');
    return;
  }
  console.log(`✓ BFI user: ${bfiUser.email} (ID: ${bfiUser.id}, role=${bfiUser.role})`);

  const savedKycs = await prisma.bfiSavedKyc.findMany({
    where: { bfiUserId: bfiUser.id },
    orderBy: { updatedAt: 'desc' },
    select: { id: true, kin: true, kycData: true, createdAt: true, updatedAt: true },
  });

  console.log(`\nSaved KYCs: ${savedKycs.length}`);
  savedKycs.slice(0, 50).forEach((s, idx) => {
    const name = extractNameFromKycData(s.kycData);
    console.log(`  ${idx + 1}. id=${s.id} kin=${s.kin} name="${name || 'N/A'}" updatedAt=${s.updatedAt.toISOString()}`);
  });
  if (savedKycs.length > 50) console.log('  ... (truncated)');

  const auditLogs = await prisma.auditLog.findMany({
    where: {
      actorUserId: bfiUser.id,
      action: { in: ['BFI_VERIFY_KIN', 'BFI_VERIFY_KIN_FAILED', 'BFI_SAVE_KYC'] },
    },
    orderBy: { timestamp: 'desc' },
    take: 200,
    select: { id: true, action: true, metadataJson: true, timestamp: true },
  });

  console.log(`\nBFI Activity Logs (audit_logs): ${auditLogs.length} (showing latest 200)`);
  auditLogs.forEach((l, idx) => {
    const kin = extractKinFromMetadataJson(l.metadataJson);
    console.log(`  ${idx + 1}. id=${l.id} action=${l.action} kin=${kin || 'N/A'} time=${l.timestamp.toISOString()}`);
  });
}

main()
  .catch((e) => {
    console.error('❌ Failed:', e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });

