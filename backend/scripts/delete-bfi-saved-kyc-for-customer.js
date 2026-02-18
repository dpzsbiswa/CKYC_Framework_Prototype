import { PrismaClient } from '@prisma/client';
import dotenv from 'dotenv';

dotenv.config();

const prisma = new PrismaClient();

function normalize(s) {
  return (s || '').toString().toLowerCase().replace(/\s+/g, ' ').trim();
}

function extractNameFromKycData(kycData) {
  if (!kycData) return '';
  // Try common keys used in UI payloads
  return (
    kycData.fullName ||
    kycData.name ||
    kycData.customerName ||
    kycData.customer?.fullName ||
    kycData.customer?.name ||
    ''
  );
}

async function main() {
  const bfiEmailArg = process.argv[2];
  const customerNameArg = process.argv[3];

  if (!bfiEmailArg || !customerNameArg) {
    console.error('Usage: node scripts/delete-bfi-saved-kyc-for-customer.js <bfiEmail> <customerFullName>');
    console.error('Example: node scripts/delete-bfi-saved-kyc-for-customer.js bfi.banka@ckyc.local "Ramesh Kumar Shrestha"');
    process.exit(1);
  }

  const customerNeedle = normalize(customerNameArg);
  const emailCandidates = Array.from(
    new Set([
      bfiEmailArg,
      bfiEmailArg.toLowerCase(),
      bfiEmailArg.toUpperCase(),
      // common variant seen in this repo
      bfiEmailArg.replace('banka', 'bankA'),
      bfiEmailArg.replace('bankA', 'banka'),
    ])
  );

  console.log(`\n${'='.repeat(72)}`);
  console.log(`Deleting BFI saved KYC + logs`);
  console.log('='.repeat(72));
  console.log(`BFI email (candidates): ${emailCandidates.join(', ')}`);
  console.log(`Customer name match: "${customerNameArg}"`);

  // Prefer exact match if it exists (important: banka and bankA are different users in this DB)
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
    console.log('❌ BFI user not found for given email.');
    return;
  }
  if (bfiUser.role !== 'BFI') {
    console.log(`❌ User found but role is not BFI (role=${bfiUser.role}). Aborting.`);
    return;
  }

  console.log(`✓ Found BFI user: ${bfiUser.email} (ID: ${bfiUser.id})`);

  const saved = await prisma.bfiSavedKyc.findMany({
    where: { bfiUserId: bfiUser.id },
    select: { id: true, kin: true, kycData: true, createdAt: true, updatedAt: true },
    orderBy: { updatedAt: 'desc' },
  });

  const matches = [];
  for (const row of saved) {
    let parsed = null;
    try {
      parsed = JSON.parse(row.kycData);
    } catch {
      // ignore parse errors; still allow raw text match
    }
    const name = extractNameFromKycData(parsed);
    const hay = normalize(name) || normalize(row.kycData);
    if (hay.includes(customerNeedle)) {
      matches.push({ ...row, parsedName: name });
    }
  }

  if (matches.length === 0) {
    console.log('✓ No saved KYC records found matching that customer name.');
    return;
  }

  const kinList = Array.from(new Set(matches.map(m => m.kin).filter(Boolean)));
  const savedIds = matches.map(m => m.id);

  console.log(`\nFound ${matches.length} matching saved KYC record(s):`);
  matches.forEach((m, idx) => {
    console.log(`  ${idx + 1}. id=${m.id} kin=${m.kin} name="${m.parsedName || 'N/A'}" updatedAt=${m.updatedAt.toISOString()}`);
  });

  // Delete saved KYC records
  const savedDel = await prisma.bfiSavedKyc.deleteMany({
    where: { id: { in: savedIds } },
  });
  console.log(`\n✓ Deleted BFI saved KYC records: ${savedDel.count}`);

  // Delete raw access logs (even though UI uses audit logs)
  if (kinList.length > 0) {
    const accessDel = await prisma.bfiAccessLog.deleteMany({
      where: { bfiUserId: bfiUser.id, kin: { in: kinList } },
    });
    console.log(`✓ Deleted BFI access logs for those KIN(s): ${accessDel.count}`);
  }

  // Delete BFI audit logs shown in "Activity Logs" for those KINs
  const bfiActions = ['BFI_VERIFY_KIN', 'BFI_VERIFY_KIN_FAILED', 'BFI_SAVE_KYC'];
  const auditWhere = {
    actorUserId: bfiUser.id,
    action: { in: bfiActions },
    OR: [
      { metadataJson: { contains: customerNameArg } },
      ...kinList.map(kin => ({ metadataJson: { contains: kin } })),
    ],
  };
  const auditCount = await prisma.auditLog.count({ where: auditWhere });
  if (auditCount > 0) {
    const auditDel = await prisma.auditLog.deleteMany({ where: auditWhere });
    console.log(`✓ Deleted BFI audit logs (activity logs) for this customer/KIN: ${auditDel.count}`);
  } else {
    console.log('✓ No matching BFI audit logs found to delete.');
  }

  console.log('\n✅ Done.');
}

main()
  .catch((e) => {
    console.error('\n❌ Failed:', e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });

