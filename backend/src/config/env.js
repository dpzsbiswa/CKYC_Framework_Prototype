import dotenv from 'dotenv';

dotenv.config();

export const config = {
  database: {
    url: process.env.DATABASE_URL || 'file:./dev.db',
  },
  jwt: {
    secret: process.env.JWT_SECRET || 'change-this-secret-key-in-production',
  },
  nid: {
    pepper: process.env.NID_PEPPER || 'change-this-nid-pepper',
  },
  encryption: {
    key: process.env.DATA_ENCRYPTION_KEY || '',
  },
  smtp: {
    user: process.env.SMTP_USER || '',
    pass: process.env.SMTP_PASS || '',
  },
  app: {
    // KIN links route through port 8080 only (HTTPS enabled)
    // ALWAYS use port 8080 for KIN links - this overrides any APP_BASE_URL setting
    baseUrl: 'https://localhost:8080',
    kinLinkTtlMin: parseInt(process.env.KIN_LINK_TTL_MIN || '15', 10),
    port: parseInt(process.env.PORT || '3000', 10),
  },
  nodeEnv: process.env.NODE_ENV || 'development',
};

// Validate required env vars
const required = ['JWT_SECRET', 'NID_PEPPER', 'DATA_ENCRYPTION_KEY', 'SMTP_USER', 'SMTP_PASS'];
const missing = required.filter(key => !process.env[key] || process.env[key].includes('change-this'));

if (missing.length > 0 && config.nodeEnv === 'production') {
  console.error('Missing required environment variables:', missing);
  process.exit(1);
}
