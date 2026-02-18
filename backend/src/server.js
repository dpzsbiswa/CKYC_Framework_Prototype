// Set timezone to Nepal (GMT+5:45) before any other imports
// This ensures all Date operations use Nepal timezone
process.env.TZ = 'Asia/Kathmandu';

import express from 'express';
import cors from 'cors';
import { config } from './config/env.js';
import { apiLimiter } from './middleware/rateLimit.js';
import { prisma } from './lib/prisma.js';

// Routes
import authRoutes from './routes/auth.js';
import applicationRoutes from './routes/applications.js';
import documentRoutes from './routes/documents.js';
import reportingEntityRoutes from './routes/reportingEntity.js';
import registryRoutes from './routes/registry.js';
import kinRoutes from './routes/kin.js';
import bfiRoutes from './routes/bfi.js';
import nidRoutes from './routes/nid.js';
import reportRoutes from './routes/reports.js';
import notificationRoutes from './routes/notifications.js';

const app = express();

// Middleware
// CORS: KIN links route through port 8080 only
app.use(cors({
  origin: process.env.FRONTEND_URL || [
    'http://localhost:8080',
    'https://localhost:8080',
  ],
  credentials: true,
}));
// Increase body size limit to handle base64 image data in form submissions
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true, limit: '10mb' }));
app.use(apiLimiter);

// Root route - API information
app.get('/', (req, res) => {
  res.json({
    message: 'CKYC Nepal API Server',
    version: '1.0.0',
    endpoints: {
      health: '/health',
      auth: '/api/auth',
      applications: '/api/applications',
      documents: '/api/documents',
      reportingEntities: '/api/re',
      registry: '/api/registry',
      bfi: '/api/bfi',
      nid: '/api/nid',
      kin: '/api/kin',
    },
    documentation: 'See README.md for API documentation',
  });
});

// Health check
app.get('/health', (req, res) => {
  const now = new Date();
  res.json({ 
    status: 'ok', 
    timestamp: now.toISOString(),
    timezone: Intl.DateTimeFormat().resolvedOptions().timeZone,
    localTime: now.toString(),
    utcOffset: now.getTimezoneOffset() * -1, // Minutes offset from UTC (negative because getTimezoneOffset returns opposite)
  });
});

// API Routes
app.use('/api/auth', authRoutes);
app.use('/api/applications', applicationRoutes);
app.use('/api/documents', documentRoutes);
app.use('/api/re', reportingEntityRoutes);
app.use('/api/registry', registryRoutes);
app.use('/api/kin', kinRoutes);
app.use('/api/bfi', bfiRoutes);
app.use('/api/nid', nidRoutes);
app.use('/api/registry/reports', reportRoutes);
app.use('/api/notifications', notificationRoutes);

// Reporting entities list (public endpoint for customer registration)
app.get('/api/reporting-entities', async (req, res) => {
  try {
    const reportingEntities = await prisma.user.findMany({
      where: { 
        role: 'REPORTING_ENTITY',
        // Filter out the old re.user@ckyc.local, only include re01.user@ckyc.local
        email: {
          not: 're.user@ckyc.local'
        }
      },
      select: {
        id: true,
        email: true,
      },
    });

    // Map to ReportingEntity format
    const result = reportingEntities.map(re => {
      // Special handling for re01.user@ckyc.local
      let name;
      if (re.email === 're01.user@ckyc.local') {
        name = 'RE 01';
      } else {
        name = re.email.split('@')[0].replace(/\./g, ' ').replace(/\b\w/g, l => l.toUpperCase());
      }
      
      return {
        id: re.id,
        name: name,
        address: '', // Remove Nepal from address
      };
    });

    res.json(result);
  } catch (error) {
    console.error('Get reporting entities error:', error);
    res.status(500).json({ error: 'Failed to fetch reporting entities' });
  }
});

// Error handling middleware
app.use((err, req, res, next) => {
  console.error('Error:', err);

  res.status(err.status || 500).json({
    error: err.message || 'Internal server error',
  });
});

// 404 handler
app.use((req, res) => {
  // Only log non-root path 404s to reduce noise
  if (req.originalUrl !== '/') {
    console.error(`404 - Route not found: ${req.method} ${req.originalUrl}`);
  }
  res.status(404).json({ 
    error: 'Route not found',
    method: req.method,
    path: req.originalUrl,
    message: 'This is an API server. All endpoints are under /api/*',
  });
});

// Start server
const PORT = config.app.port;
app.listen(PORT, () => {
  console.log(`Server running on port ${PORT}`);
  console.log(`Environment: ${config.nodeEnv}`);
  console.log(`Timezone: ${Intl.DateTimeFormat().resolvedOptions().timeZone} (${new Date().toString()})`);
});
