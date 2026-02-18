import { PrismaClient } from '@prisma/client';
import bcrypt from 'bcrypt';
import crypto from 'crypto';
import dotenv from 'dotenv';

dotenv.config();

// Crypto utilities (inline to avoid import issues)
function hashNid(nid) {
  const pepper = process.env.NID_PEPPER || 'change-this-nid-pepper';
  const combined = nid + pepper;
  return crypto.createHash('sha256').update(combined).digest('hex');
}

function maskNid(nid) {
  if (!nid || nid.length < 4) return '********';
  return '*'.repeat(Math.max(0, nid.length - 4)) + nid.slice(-4);
}

function encryptPayload(data) {
  const keyHex = process.env.DATA_ENCRYPTION_KEY || '';
  const key = Buffer.from(keyHex, 'hex');
  if (key.length !== 32) {
    throw new Error('DATA_ENCRYPTION_KEY must be 32 bytes (64 hex chars)');
  }

  const iv = crypto.randomBytes(16);
  const cipher = crypto.createCipheriv('aes-256-gcm', key, iv);

  const encrypted = Buffer.concat([
    cipher.update(JSON.stringify(data), 'utf8'),
    cipher.final(),
  ]);

  const authTag = cipher.getAuthTag();
  const combined = Buffer.concat([iv, authTag, encrypted]);
  return combined.toString('base64');
}

const prisma = new PrismaClient();

async function main() {
  console.log('Seeding database...');

  // Check required env vars for encryption
  if (!process.env.DATA_ENCRYPTION_KEY || process.env.DATA_ENCRYPTION_KEY.includes('change-this')) {
    console.warn('Warning: DATA_ENCRYPTION_KEY not set. NID record encryption will fail.');
    console.warn('Set DATA_ENCRYPTION_KEY in .env file before running seed.');
  }

  if (!process.env.NID_PEPPER || process.env.NID_PEPPER.includes('change-this')) {
    console.warn('Warning: NID_PEPPER not set. Using default (not secure for production).');
  }

  // Hash passwords
  const hashPassword = async (password) => {
    return await bcrypt.hash(password, 10);
  };

  // Create demo users - all with password "demo123"
  // IMPORTANT: All emails must be lowercase for consistent lookups
  const demoPassword = 'demo123';
  const users = [
    {
      email: 'demo.customer@ckyc.local',
      password: demoPassword,
      role: 'CUSTOMER',
    },
    {
      email: 're01.user@ckyc.local',
      password: demoPassword,
      role: 'REPORTING_ENTITY',
    },
    {
      email: 'registry.admin@ckyc.local',
      password: demoPassword,
      role: 'REGISTRY_ADMIN',
    },
    {
      email: 'nid.admin@ckyc.local',
      password: demoPassword,
      role: 'NID_ADMIN',
    },
    {
      email: 'bfi.banka@ckyc.local',  // Changed from bankA to banka (lowercase)
      password: demoPassword,
      role: 'BFI',
    },
    {
      email: 'bfi.financeb@ckyc.local',  // Changed from financeB to financeb (lowercase)
      password: demoPassword,
      role: 'BFI',
    },
  ];

  const createdUsers = {};
  const passwordHash = await hashPassword(demoPassword);

  for (const userData of users) {
    // Normalize email to lowercase
    const normalizedEmail = userData.email.toLowerCase().trim();
    
    const existing = await prisma.user.findUnique({
      where: { email: normalizedEmail },
    });

    if (existing) {
      // Update password for existing users to ensure it's "demo123"
      await prisma.user.update({
        where: { email: normalizedEmail },
        data: { passwordHash },
      });
      console.log(`Updated password for existing user: ${normalizedEmail} (${userData.role})`);
      createdUsers[normalizedEmail] = existing;
    } else {
      const user = await prisma.user.create({
        data: {
          email: normalizedEmail,
          passwordHash,
          role: userData.role,
        },
      });
      createdUsers[normalizedEmail] = user;
      console.log(`Created user: ${normalizedEmail} (${userData.role})`);
    }
  }

  // Create sample NID record (only if encryption key is set)
  if (process.env.DATA_ENCRYPTION_KEY && !process.env.DATA_ENCRYPTION_KEY.includes('change-this')) {
    try {
      const sampleNid = '1234567890123'; // Sample NID number
      const nidHash = hashNid(sampleNid);
      const nidMasked = maskNid(sampleNid);

      const existingNid = await prisma.nidRecord.findUnique({
        where: { nidHash },
      });

      if (!existingNid) {
        const payload = {
          name: 'John Doe',
          dob: '1990-01-15',
          address: 'Kathmandu, Nepal',
        };
        const encryptedPayload = encryptPayload(payload);

        await prisma.nidRecord.create({
          data: {
            nidHash,
            nidMasked,
            encryptedPayload,
          },
        });
        console.log('Created sample NID record');
      } else {
        console.log('Sample NID record already exists, skipping...');
      }
    } catch (error) {
      console.warn('Failed to create sample NID record:', error.message);
      console.warn('Make sure DATA_ENCRYPTION_KEY is properly set in .env');
    }
  } else {
    console.log('Skipping sample NID record creation (DATA_ENCRYPTION_KEY not set)');
  }

  console.log('Seeding completed!');
}

main()
  .catch((e) => {
    console.error('Error seeding database:', e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
