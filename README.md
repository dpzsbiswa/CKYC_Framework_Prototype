# CKYC Nepal - Centralized KYC Framework Prototype

A comprehensive, AI-enabled centralized Know Your Customer (KYC) verification system designed for Nepal's financial sector. This system eliminates redundant KYC processes by allowing customers to complete KYC verification once and use it across all financial institutions.

## Project Overview

CKYC Nepal serves multiple stakeholders including:
- **Customers**: Submit KYC applications, track status, and receive KYC Identification Number (KIN)
- **Reporting Entities (RE)**: Verify and forward applications
- **Registry Administrators**: Final approval and KIN issuance
- **BFIs (Banks, Finance Companies)**: Verify KIN and access customer data
- **NID Administrators**: Manage National ID records and validation

## Tech Stack

### Frontend
- React 18 with TypeScript
- Vite for build tooling
- Tailwind CSS + shadcn/ui components
- React Router for navigation
- React Query for data fetching
- React Hook Form + Zod for validation

### Backend
- Node.js (ES Modules)
- Express.js framework
- Prisma ORM
- SQLite database (development)
- JWT authentication
- Tesseract.js for OCR
- Nodemailer for email services

## Getting Started

### Prerequisites
- Node.js (v18 or higher)
- npm or yarn
- Gmail account with App Password (for email/OTP functionality)

### Installation

1. **Install Frontend Dependencies**
   ```bash
   npm install
   ```

2. **Install Backend Dependencies**
   ```bash
   cd backend
   npm install
   ```

3. **Setup Backend Environment Variables**
   
   Copy the example environment file and configure it:
   ```bash
   cd backend
   # On Windows:
   copy .env.example .env
   # On Linux/Mac:
   cp .env.example .env
   ```
   
   Then edit the `.env` file and replace the placeholder values:
   - **JWT_SECRET**: Generate using `node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"`
   - **NID_PEPPER**: Generate using `node -e "console.log(require('crypto').randomBytes(16).toString('hex'))"`
   - **DATA_ENCRYPTION_KEY**: Generate using `node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"`
   - **SMTP_USER**: Your Gmail address
   - **SMTP_PASS**: Your Gmail App Password (see [Gmail App Passwords](https://myaccount.google.com/apppasswords))
   
   See `backend/.env.example` for detailed instructions and all required variables.

4. **Setup Database**
   ```bash
   cd backend
   npm run prisma:generate
   npm run prisma:migrate
   npm run prisma:seed
   ```

### Running the Application

**Terminal 1 - Backend Server:**
```bash
cd backend
npm run dev
```
Backend runs on: `http://localhost:3000`

**Terminal 2 - Frontend (Landing + Customer Portal):**
```bash
npm run dev:landing
```
Frontend runs on: `https://localhost:8080`

**Terminal 3 - Admin Portal (Optional):**
```bash
npm run dev:admin
```
Admin portal runs on: `https://localhost:8082`

**Terminal 4 - NID Portal (Optional):**
```bash
npm run dev:nid
```
NID portal runs on: `https://localhost:8083`

## Access URLs

| Service | Port | URL | Description |
|---------|------|-----|-------------|
| Landing Page | 8080 | https://localhost:8080 | Main landing page |
| Customer Portal | 8080 | https://localhost:8080/ckyc/customer | Customer login |
| Admin Portal | 8082 | https://localhost:8082/ckyc/admin | BFI, RE, Registry Admin login |
| NID Portal | 8083 | https://localhost:8083/nid/admin | NID Admin login |
| Backend API | 3000 | http://localhost:3000 | REST API server |

## Demo Accounts

All demo accounts use password: `demo123`

- **Customer**: `demo.customer@ckyc.local`
- **Reporting Entity**: `re01.user@ckyc.local`
- **Registry Admin**: `registry.admin@ckyc.local`
- **NID Admin**: `nid.admin@ckyc.local`
- **BFI**: `bfi.banka@ckyc.local` or `bfi.financeb@ckyc.local`

## Key Features

- **Multi-Portal Architecture**: Separate portals for different user roles
- **AI-Powered OCR**: Automated document processing and data extraction
- **Secure Authentication**: JWT-based auth with role-based access control
- **Privacy-First**: NID numbers never stored in plaintext
- **Data Encryption**: AES-256-GCM encryption for sensitive data
- **Audit Logging**: Comprehensive audit trail for compliance
- **KIN Management**: Unique KYC Identification Number generation

## Security Features

- AES-256-GCM encryption for sensitive data
- SHA-256 hashing with pepper for NID numbers
- JWT-based authentication
- Role-based access control (RBAC)
- Rate limiting on API endpoints
- Comprehensive audit logging
- Input validation with Zod schemas

## Project Structure

```
├── backend/           # Backend API server
│   ├── src/          # Source code
│   ├── prisma/       # Database schema and migrations
│   └── __tests__/    # Test files
├── src/              # Frontend source code
│   ├── components/   # React components
│   ├── pages/        # Page components
│   ├── routes/       # Route definitions
│   └── utils/        # Utility functions
└── public/           # Static assets
```

## Documentation

For detailed backend documentation, see [backend/README.md](./backend/README.md)

## License

ISC
