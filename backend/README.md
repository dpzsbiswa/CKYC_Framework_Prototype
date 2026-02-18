# CKYC Nepal Backend

Backend API for Centralized KYC System (Nepal Prototype) built with Node.js, Express, Prisma, and SQLite.

## Features

- **Secure Authentication**: JWT-based auth with role-based access control (RBAC)
- **OTP Verification**: Email-based OTP via Gmail SMTP for registration and verification
- **Privacy-First**: NID numbers are never stored or returned in plaintext
- **Encryption**: AES-256-GCM encryption for sensitive data
- **Document OCR**: Server-side OCR using Tesseract.js
- **KIN Management**: Unique KYC Identification Number generation and one-time link delivery
- **Audit Logging**: Comprehensive audit trail for all key actions
- **Rate Limiting**: Protection against abuse
- **Double Entry Prevention**: Prevents duplicate applications

## Tech Stack

- **Runtime**: Node.js (ES Modules)
- **Framework**: Express.js
- **ORM**: Prisma
- **Database**: SQLite
- **Authentication**: JWT
- **Email**: Nodemailer (Gmail SMTP)
- **OCR**: Tesseract.js
- **Validation**: Zod
- **Testing**: Jest + Supertest

## Prerequisites

- Node.js 18+ 
- npm or yarn
- Gmail account with App Password (for SMTP)

## Setup

### 1. Install Dependencies

```bash
cd backend
npm install
```

### 2. Environment Variables

Copy the example environment file and configure it:

```bash
# On Windows:
copy .env.example .env

# On Linux/Mac:
cp .env.example .env
```

Then edit the `.env` file and replace the placeholder values with your actual configuration.

**Important**: 
- **JWT_SECRET**: Generate using `node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"` (minimum 32 characters)
- **NID_PEPPER**: Generate using `node -e "console.log(require('crypto').randomBytes(16).toString('hex'))"`
- **DATA_ENCRYPTION_KEY**: Generate using `node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"` (must be 64 hex characters)
- **Gmail SMTP**: 
  1. Enable 2-factor authentication on your Gmail account
  2. Generate an App Password: https://myaccount.google.com/apppasswords
  3. Use your Gmail address as `SMTP_USER`
  4. Use the generated App Password as `SMTP_PASS`

See `.env.example` for detailed instructions and all required variables.

### 3. Database Setup

```bash
# Generate Prisma Client
npm run prisma:generate

# Run migrations
npm run prisma:migrate

# Seed demo users
npm run prisma:seed
```

### 4. Start Server

```bash
# Development (with watch mode)
npm run dev

# Production
npm start
```

Server will run on `http://localhost:3000` by default.

## API Endpoints

### Authentication

- `POST /api/auth/register` - Register new customer (sends OTP)
- `POST /api/auth/verify-otp` - Verify OTP and complete registration
- `POST /api/auth/login` - Login user
- `POST /api/auth/logout` - Logout (optional)

### Applications (Customer)

- `POST /api/applications` - Create new application
- `POST /api/applications/:id/submit` - Submit application
- `GET /api/applications/me` - Get customer's applications

### Documents

- `POST /api/documents/upload` - Upload document and run OCR

### Reporting Entity

- `GET /api/re/applications` - Get assigned applications
- `POST /api/re/applications/:id/send-otp` - Send OTP to customer
- `POST /api/re/applications/:id/verify` - Verify application (requires OTP)
- `POST /api/re/applications/:id/forward` - Forward to registry

### Registry

- `GET /api/registry/pending` - Get pending applications
- `POST /api/registry/:appId/approve` - Approve and issue KIN
- `POST /api/registry/:appId/reject` - Reject application

### KIN

- `GET /api/kin/redeem?token=...` - Redeem one-time KIN token

### BFI

- `POST /api/bfi/verify-kin` - Verify KIN and get masked KYC data
- `GET /api/bfi/logs` - Get access logs

### NID Portal

- `POST /api/nid/records` - Create/update NID record (NID_ADMIN only)
- `POST /api/nid/validate` - Validate NID data

### Reports

- `GET /api/registry/reports/summary` - Get summary statistics
- `GET /api/registry/reports/export.csv` - Export data as CSV

## Demo Users

After seeding, you can login with (all users have password: `demo123`):

| Email | Password | Role |
|-------|----------|------|
| demo.customer@ckyc.local | demo123 | CUSTOMER |
| re.user@ckyc.local | demo123 | REPORTING_ENTITY |
| registry.admin@ckyc.local | demo123 | REGISTRY_ADMIN |
| nid.admin@ckyc.local | demo123 | NID_ADMIN |
| bfi.bankA@ckyc.local | demo123 | BFI |
| bfi.financeB@ckyc.local | demo123 | BFI |

## Security Features

1. **NID Privacy**: 
   - NID numbers are hashed with SHA-256 + pepper
   - Only masked versions (last 4 digits) are stored/returned
   - Full NID is never returned in API responses

2. **Data Encryption**:
   - Sensitive profile data encrypted with AES-256-GCM
   - Encryption key stored in environment variable

3. **RBAC**:
   - All routes protected with role-based access control
   - Users can only access resources they're authorized for

4. **Rate Limiting**:
   - API endpoints protected with rate limiting
   - Stricter limits on auth endpoints

5. **Audit Logging**:
   - All key actions logged to audit_logs table
   - Includes actor, action, entity, and metadata

## Testing

```bash
# Run tests
npm test

# Run tests in watch mode
npm run test:watch
```

## Project Structure

```
backend/
├── src/
│   ├── config/          # Configuration
│   ├── lib/             # Libraries (Prisma client)
│   ├── middleware/      # Express middleware
│   ├── routes/          # API routes
│   ├── utils/           # Utility functions
│   └── server.js        # Main server file
├── prisma/
│   ├── schema.prisma    # Database schema
│   └── seed.js          # Seed script
├── __tests__/           # Test files
├── uploads/             # Uploaded documents (gitignored)
└── dev.db               # SQLite database (gitignored)
```

## Notes

- The backend is designed to work with the frontend at `http://localhost:5173`
- All file uploads are stored in `backend/uploads/`
- SQLite database file is `backend/dev.db`
- In production, use a proper database (PostgreSQL, MySQL) instead of SQLite
- Ensure all environment variables are properly set before running

## License

ISC
