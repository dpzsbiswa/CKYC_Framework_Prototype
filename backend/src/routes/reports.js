import express from 'express';
import { prisma } from '../lib/prisma.js';
import { authenticate, requireRole } from '../middleware/auth.js';
import { getNepalTodayStart, getNepalTodayEnd, getNepalDayStart, getNepalDayEnd, getNepalDateString } from '../utils/nepalTimezone.js';
import { sendReportSummaryEmail } from '../utils/email.js';
import { config } from '../config/env.js';
import { logAudit } from '../utils/audit.js';

const router = express.Router();

/**
 * GET /api/registry/reports/summary
 * Get comprehensive summary statistics for CKYC Overall Report
 */
router.get(
  '/summary',
  authenticate,
  requireRole(['REGISTRY_ADMIN', 'NID_ADMIN']),
  async (req, res) => {
    try {
      const now = new Date();
      // Use Nepal timezone for all date calculations
      const todayStart = getNepalTodayStart();
      const todayEnd = getNepalTodayEnd();
      const thirtyDaysAgo = getNepalDayStart(now, 30);
      const sevenDaysAgo = getNepalDayStart(now, 7);

      const [
        totalApplications,
        pendingApplications,
        approvedApplications,
        rejectedApplications,
        kinIssued,
        bfiLookups,
        topReportingEntities,
        statusBreakdown,
        customerCount,
        reportingEntityCount,
        bfiCount,
        allApplications,
        recentApplications,
      ] = await Promise.all([
        prisma.application.count(),
        prisma.application.count({ where: { status: 'SENT_TO_REGISTRY' } }),
        prisma.application.count({ where: { status: 'KIN_ISSUED' } }),
        prisma.application.count({ where: { status: 'REJECTED' } }),
        prisma.registryRecord.count(),
        prisma.bfiAccessLog.count(),
        prisma.application.groupBy({
          by: ['reportingEntityId'],
          where: {
            reportingEntityId: { not: null },
          },
          _count: {
            id: true,
          },
          orderBy: {
            _count: {
              id: 'desc',
            },
          },
          take: 10,
        }),
        prisma.application.groupBy({
          by: ['status'],
          _count: {
            id: true,
          },
        }),
        prisma.user.count({ where: { role: 'CUSTOMER' } }),
        prisma.user.count({ where: { role: 'REPORTING_ENTITY' } }),
        prisma.user.count({ 
          where: { 
            role: 'BFI',
            email: { in: ['bfi.banka@ckyc.local', 'bfi.financeb@ckyc.local'] }
          } 
        }),
        prisma.application.findMany({
          select: {
            id: true,
            status: true,
            createdAt: true,
            updatedAt: true,
          },
          orderBy: { createdAt: 'desc' },
        }),
        prisma.application.findMany({
          where: {
            createdAt: { gte: todayStart, lte: todayEnd },
          },
          select: {
            id: true,
            status: true,
            createdAt: true,
            updatedAt: true,
          },
        }),
      ]);

      // Get reporting entity names for top RE
      const reIds = topReportingEntities.map(re => re.reportingEntityId).filter(Boolean);
      const reUsers = await prisma.user.findMany({
        where: { id: { in: reIds } },
        select: { id: true, email: true, name: true },
      });

      const reMap = new Map(reUsers.map(u => [u.id, u.name || u.email.split('@')[0]]));

      const topRE = topReportingEntities.map(re => ({
        reportingEntityId: re.reportingEntityId,
        reportingEntityName: reMap.get(re.reportingEntityId) || 'Unknown',
        applicationCount: re._count.id,
      }));

      // Calculate status breakdown
      const statusMap = {};
      statusBreakdown.forEach(item => {
        statusMap[item.status] = item._count.id;
      });

      // Calculate pending aging
      const pendingApps = allApplications.filter(app => app.status === 'SENT_TO_REGISTRY');
      const aging = {
        '0-3 days': 0,
        '4-7 days': 0,
        '8-14 days': 0,
        '15+ days': 0,
      };

      pendingApps.forEach(app => {
        const days = Math.floor((now - app.createdAt) / (1000 * 60 * 60 * 24));
        if (days <= 3) aging['0-3 days']++;
        else if (days <= 7) aging['4-7 days']++;
        else if (days <= 14) aging['8-14 days']++;
        else aging['15+ days']++;
      });

      // Calculate daily trends for last 30 days (using Nepal timezone)
      const dailyTrends = [];
      for (let i = 29; i >= 0; i--) {
        const dayStart = getNepalDayStart(now, i);
        const dayEnd = getNepalDayEnd(now, i);

        const dayApplications = allApplications.filter(app => {
          const appDate = new Date(app.createdAt);
          return appDate >= dayStart && appDate <= dayEnd;
        });

        const dayApproved = allApplications.filter(app => {
          if (app.status !== 'KIN_ISSUED') return false;
          const appDate = new Date(app.updatedAt);
          return appDate >= dayStart && appDate <= dayEnd;
        });

        dailyTrends.push({
          date: getNepalDateString(dayStart),
          applications: dayApplications.length,
          approved: dayApproved.length,
        });
      }

      // Calculate weekly trends (using Nepal timezone)
      const weeklyTrends = [];
      for (let i = 11; i >= 0; i--) {
        // Calculate week start (7 days ago from the end of the week)
        const weekEndDay = getNepalDayEnd(now, i * 7);
        const weekStart = getNepalDayStart(weekEndDay, 6); // 6 days before week end = week start
        const weekEnd = getNepalDayEnd(now, i * 7);

        const weekApplications = allApplications.filter(app => {
          const appDate = new Date(app.createdAt);
          return appDate >= weekStart && appDate <= weekEnd;
        });

        const weekApproved = allApplications.filter(app => {
          if (app.status !== 'KIN_ISSUED') return false;
          const appDate = new Date(app.updatedAt);
          return appDate >= weekStart && appDate <= weekEnd;
        });

        weeklyTrends.push({
          week: `Week ${12 - i}`,
          startDate: getNepalDateString(weekStart),
          applications: weekApplications.length,
          approved: weekApproved.length,
        });
      }

      // Calculate approval rate
      const approvalRate = totalApplications > 0 
        ? ((approvedApplications / totalApplications) * 100).toFixed(1)
        : 0;

      // Calculate approvedToday using Nepal timezone
      // Filter all applications that were approved (KIN_ISSUED) today in Nepal timezone
      const approvedToday = allApplications.filter(app => {
        if (app.status !== 'KIN_ISSUED') return false;
        const appDate = new Date(app.updatedAt);
        return appDate >= todayStart && appDate <= todayEnd;
      }).length;

      // Today's statistics
      const todayStats = {
        applications: recentApplications.length,
        approved: recentApplications.filter(app => app.status === 'KIN_ISSUED').length,
        pending: recentApplications.filter(app => app.status === 'SENT_TO_REGISTRY').length,
      };

      // Last 7 days statistics (using Nepal timezone)
      const last7DaysStart = getNepalDayStart(now, 7);
      const last7Days = allApplications.filter(app => {
        const appDate = new Date(app.createdAt);
        return appDate >= last7DaysStart;
      });

      const last7DaysStats = {
        applications: last7Days.length,
        approved: last7Days.filter(app => app.status === 'KIN_ISSUED').length,
      };

      res.json({
        totals: {
          applications: totalApplications,
          pending: pendingApplications,
          approved: approvedApplications,
          rejected: rejectedApplications,
          kinIssued,
          bfiLookups,
          customers: customerCount,
          reportingEntities: reportingEntityCount,
          bfi: bfiCount,
        },
        statusBreakdown: statusMap,
        pendingAging: aging,
        topReportingEntities: topRE,
        dailyTrends,
        weeklyTrends,
        approvalRate: parseFloat(approvalRate),
        approvedToday, // Add approvedToday to response
        todayStats,
        last7DaysStats,
      });
    } catch (error) {
      console.error('Get summary error:', error);
      res.status(500).json({ error: 'Failed to fetch summary' });
    }
  }
);

/**
 * GET /api/registry/reports/export.csv
 * Export safe data as CSV
 */
router.get(
  '/export.csv',
  authenticate,
  requireRole(['REGISTRY_ADMIN', 'NID_ADMIN']),
  async (req, res) => {
    try {
      const applications = await prisma.application.findMany({
        include: {
          customerUser: {
            include: {
              customerProfile: {
                select: {
                  fullName: true,
                  nidMasked: true,
                  dob: true,
                },
              },
            },
          },
          registryRecord: {
            select: {
              kin: true,
              status: true,
            },
          },
        },
        orderBy: { createdAt: 'desc' },
      });

      // CSV header
      const headers = [
        'Application ID',
        'Status',
        'Customer Name',
        'NID Masked',
        'DOB',
        'KIN',
        'Created At',
        'Updated At',
      ];

      // CSV rows
      const rows = applications.map(app => [
        app.id,
        app.status,
        app.customerUser.customerProfile?.fullName || '',
        app.customerUser.customerProfile?.nidMasked || '',
        app.customerUser.customerProfile?.dob || '',
        app.registryRecord?.kin || '',
        app.createdAt.toISOString(),
        app.updatedAt.toISOString(),
      ]);

      // Escape CSV values
      const escapeCsv = (value) => {
        if (value === null || value === undefined) return '';
        const str = String(value);
        if (str.includes(',') || str.includes('"') || str.includes('\n')) {
          return `"${str.replace(/"/g, '""')}"`;
        }
        return str;
      };

      const csv = [
        headers.map(escapeCsv).join(','),
        ...rows.map(row => row.map(escapeCsv).join(',')),
      ].join('\n');

      res.setHeader('Content-Type', 'text/csv');
      res.setHeader('Content-Disposition', 'attachment; filename=ckyc-export.csv');
      res.send(csv);
    } catch (error) {
      console.error('Export CSV error:', error);
      res.status(500).json({ error: 'Failed to export CSV' });
    }
  }
);

/**
 * GET /api/registry/reports/ai-stats
 * Get AI/OCR processing statistics
 */
router.get(
  '/ai-stats',
  authenticate,
  requireRole(['REGISTRY_ADMIN', 'NID_ADMIN']),
  async (req, res) => {
    try {
      const now = new Date();
      // Use Nepal timezone for date calculations
      const thirtyDaysAgo = getNepalDayStart(now, 30);
      const sevenDaysAgo = getNepalDayStart(now, 7);

      // Get all OCR processing events (includes both validations and uploads)
      const allOcrEvents = await prisma.ocrProcessingEvent.findMany({
        select: {
          id: true,
          type: true,
          documentType: true,
          ocrConfidence: true,
          ocrJson: true,
          extractionSuccess: true,
          validationMatch: true,
          createdAt: true,
          applicationId: true,
          documentId: true,
        },
        orderBy: { createdAt: 'desc' },
      });

      // Also get documents for backward compatibility and to include any documents without events
      const allDocuments = await prisma.document.findMany({
        select: {
          id: true,
          type: true,
          ocrConfidence: true,
          ocrJson: true,
          createdAt: true,
          applicationId: true,
        },
        orderBy: { createdAt: 'desc' },
      });

      // Debug logging
      console.log(`[AI Stats] Total OCR events found: ${allOcrEvents.length}`);
      console.log(`[AI Stats] Total documents found: ${allDocuments.length}`);
      console.log(`[AI Stats] OCR events by type:`, {
        VALIDATION: allOcrEvents.filter(e => e.type === 'VALIDATION').length,
        UPLOAD: allOcrEvents.filter(e => e.type === 'UPLOAD').length,
      });

      // Combine OCR events and documents for comprehensive stats
      // Use OCR events as primary source (includes all processing), supplement with documents that don't have events
      const documentIdsWithEvents = new Set(allOcrEvents.map(e => e.documentId).filter(Boolean));
      const documentsWithoutEvents = allDocuments.filter(doc => !documentIdsWithEvents.has(doc.id));

      // Convert documents to OCR event format for unified processing
      const documentBasedEvents = documentsWithoutEvents
        .filter(doc => doc.ocrConfidence !== null && doc.ocrConfidence !== undefined)
        .map(doc => ({
          id: doc.id,
          type: 'UPLOAD',
          documentType: doc.type,
          ocrConfidence: doc.ocrConfidence,
          ocrJson: doc.ocrJson,
          extractionSuccess: null, // Unknown from document table alone
          validationMatch: null,
          createdAt: doc.createdAt,
          applicationId: doc.applicationId,
          documentId: doc.id,
        }));

      // Combine all OCR processing data
      const allOcrProcessing = [...allOcrEvents, ...documentBasedEvents];

      // Filter events with OCR confidence
      const eventsWithOcr = allOcrProcessing.filter(event => {
        const conf = event.ocrConfidence;
        return conf !== null && conf !== undefined;
      });
      const eventsWithoutOcr = allOcrProcessing.filter(event => event.ocrConfidence === null || event.ocrConfidence === undefined);

      // Calculate overall statistics
      const totalProcessed = eventsWithOcr.length;
      const totalOcrOperations = allOcrProcessing.length; // All OCR operations (events + documents)
      const processingRate = totalOcrOperations > 0 
        ? ((totalProcessed / totalOcrOperations) * 100).toFixed(1)
        : 0;

      // Calculate average confidence
      // Note: OCR confidence is stored as 0-100 percentage in database
      const avgConfidence = eventsWithOcr.length > 0
        ? eventsWithOcr.reduce((sum, event) => {
            const conf = event.ocrConfidence || 0;
            // If confidence appears to be in 0-1 format (unlikely but handle it), convert to percentage
            if (conf > 0 && conf <= 1) {
              console.warn(`[AI Stats] Event ${event.id} has confidence in 0-1 format: ${conf}`);
              return sum + (conf * 100);
            }
            return sum + Math.max(0, Math.min(100, conf));
          }, 0) / eventsWithOcr.length
        : 0;
      
      console.log(`[AI Stats] Average confidence: ${avgConfidence.toFixed(2)}%`);
      console.log(`[AI Stats] Total processed: ${totalProcessed}, Total OCR operations: ${totalOcrOperations}`);

      // Confidence distribution (buckets: 0-50, 50-70, 70-85, 85-95, 95-100)
      const confidenceBuckets = {
        '0-50%': 0,
        '50-70%': 0,
        '70-85%': 0,
        '85-95%': 0,
        '95-100%': 0,
      };

      eventsWithOcr.forEach(event => {
        let conf = event.ocrConfidence || 0;
        // Ensure confidence is in 0-100 range (should already be, but safety check)
        // If somehow stored as 0-1, convert it (though this shouldn't happen based on our code)
        if (conf > 0 && conf <= 1) {
          console.warn(`[AI Stats] Warning: Event ${event.id} has confidence ${conf} which looks like 0-1 format, converting to percentage`);
          conf = conf * 100;
        }
        conf = Math.max(0, Math.min(100, conf)); // Clamp to 0-100
        
        if (conf < 50) confidenceBuckets['0-50%']++;
        else if (conf < 70) confidenceBuckets['50-70%']++;
        else if (conf < 85) confidenceBuckets['70-85%']++;
        else if (conf < 95) confidenceBuckets['85-95%']++;
        else confidenceBuckets['95-100%']++;
      });

      // Document type breakdown (from OCR events and documents)
      const typeBreakdown = {
        NID: { total: 0, processed: 0, avgConfidence: 0 },
        SECONDARY: { total: 0, processed: 0, avgConfidence: 0 },
      };

      // Process OCR events
      allOcrProcessing.forEach(event => {
        const type = (event.documentType || 'UNKNOWN').toUpperCase();
        if (type === 'NID' || type === 'SECONDARY') {
          typeBreakdown[type].total++;
          if (event.ocrConfidence !== null && event.ocrConfidence !== undefined) {
            let conf = event.ocrConfidence;
            // Handle potential 0-1 format (shouldn't happen, but safety check)
            if (conf > 0 && conf <= 1) {
              console.warn(`[AI Stats] Event ${event.id} (${type}) has confidence in 0-1 format: ${conf}`);
              conf = conf * 100;
            }
            typeBreakdown[type].processed++;
            typeBreakdown[type].avgConfidence += Math.max(0, Math.min(100, conf));
          }
        }
      });

      // Calculate averages for each type
      Object.keys(typeBreakdown).forEach(type => {
        if (typeBreakdown[type].processed > 0) {
          typeBreakdown[type].avgConfidence = 
            typeBreakdown[type].avgConfidence / typeBreakdown[type].processed;
          console.log(`[AI Stats] ${type} - Total: ${typeBreakdown[type].total}, Processed: ${typeBreakdown[type].processed}, Avg Confidence: ${typeBreakdown[type].avgConfidence.toFixed(2)}%`);
        }
      });

      // Daily OCR trends (last 30 days) - from OCR events (using Nepal timezone)
      const dailyOcrTrends = [];
      for (let i = 29; i >= 0; i--) {
        const dayStart = getNepalDayStart(now, i);
        const dayEnd = getNepalDayEnd(now, i);

        const dayEvents = allOcrProcessing.filter(event => {
          const eventDate = new Date(event.createdAt);
          return eventDate >= dayStart && eventDate <= dayEnd;
        });

        const dayProcessed = dayEvents.filter(event => event.ocrConfidence !== null && event.ocrConfidence !== undefined);
        const dayAvgConfidence = dayProcessed.length > 0
          ? dayProcessed.reduce((sum, event) => {
              let conf = event.ocrConfidence || 0;
              // Handle potential 0-1 format (shouldn't happen, but safety check)
              if (conf > 0 && conf <= 1) conf = conf * 100;
              return sum + Math.max(0, Math.min(100, conf));
            }, 0) / dayProcessed.length
          : 0;

        dailyOcrTrends.push({
          date: getNepalDateString(dayStart),
          processed: dayProcessed.length,
          total: dayEvents.length,
          avgConfidence: parseFloat(dayAvgConfidence.toFixed(2)),
        });
      }

      // High confidence rate (>= 85%)
      const highConfidenceCount = eventsWithOcr.filter(event => {
        let conf = event.ocrConfidence || 0;
        if (conf > 0 && conf <= 1) conf = conf * 100;
        return conf >= 85;
      }).length;
      const highConfidenceRate = totalProcessed > 0
        ? ((highConfidenceCount / totalProcessed) * 100).toFixed(1)
        : 0;

      // Low confidence events (< 70%) - needs attention
      const lowConfidenceCount = eventsWithOcr.filter(event => {
        let conf = event.ocrConfidence || 0;
        if (conf > 0 && conf <= 1) conf = conf * 100;
        return conf < 70;
      }).length;
      const lowConfidenceRate = totalProcessed > 0
        ? ((lowConfidenceCount / totalProcessed) * 100).toFixed(1)
        : 0;

      // Recent OCR operations (last 7 days)
      const recentEvents = allOcrProcessing.filter(event => {
        const eventDate = new Date(event.createdAt);
        return eventDate >= sevenDaysAgo;
      });
      const recentProcessed = recentEvents.filter(event => event.ocrConfidence !== null && event.ocrConfidence !== undefined);
      const recentAvgConfidence = recentProcessed.length > 0
        ? recentProcessed.reduce((sum, event) => {
            let conf = event.ocrConfidence || 0;
            if (conf > 0 && conf <= 1) conf = conf * 100;
            return sum + Math.max(0, Math.min(100, conf));
          }, 0) / recentProcessed.length
        : 0;

      // Extract success rate (from OCR events - they have extractionSuccess flag)
      let extractionSuccessCount = allOcrEvents.filter(event => event.extractionSuccess === true).length;
      
      // Also check OCR JSON for documents/events that might not have the flag set
      eventsWithOcr.forEach(event => {
        if (event.extractionSuccess === null || event.extractionSuccess === undefined) {
          // Fallback: check OCR JSON
          if (event.ocrJson) {
            try {
              const ocrData = JSON.parse(event.ocrJson);
              if (ocrData.extracted && ocrData.extracted.nid) {
                const nidDigits = ocrData.extracted.nid.replace(/\D/g, '');
                if (nidDigits.length === 10) {
                  extractionSuccessCount++;
                }
              }
            } catch (e) {
              // Invalid JSON - skip
            }
          }
        }
      });
      
      console.log(`[AI Stats] Extraction success count: ${extractionSuccessCount} out of ${totalProcessed}`);
      console.log(`[AI Stats] Validation events: ${allOcrEvents.filter(e => e.type === 'VALIDATION').length}, Upload events: ${allOcrEvents.filter(e => e.type === 'UPLOAD').length}`);

      const extractionSuccessRate = totalProcessed > 0
        ? ((extractionSuccessCount / totalProcessed) * 100).toFixed(1)
        : 0;

      const response = {
        overview: {
          totalDocuments: totalOcrOperations, // Total OCR operations (events + documents)
          totalProcessed,
          processingRate: parseFloat(processingRate),
          avgConfidence: parseFloat(avgConfidence.toFixed(2)),
          highConfidenceCount,
          highConfidenceRate: parseFloat(highConfidenceRate),
          lowConfidenceCount,
          lowConfidenceRate: parseFloat(lowConfidenceRate),
          extractionSuccessCount,
          extractionSuccessRate: parseFloat(extractionSuccessRate),
          validationCount: allOcrEvents.filter(e => e.type === 'VALIDATION').length,
          uploadCount: allOcrEvents.filter(e => e.type === 'UPLOAD').length,
        },
        confidenceDistribution: confidenceBuckets,
        documentTypeBreakdown: typeBreakdown,
        dailyTrends: dailyOcrTrends,
        recentStats: {
          total: recentEvents.length,
          processed: recentProcessed.length,
          avgConfidence: parseFloat(recentAvgConfidence.toFixed(2)),
        },
      };

      console.log(`[AI Stats] Response summary:`, {
        totalOcrOperations: response.overview.totalDocuments,
        totalProcessed: response.overview.totalProcessed,
        avgConfidence: response.overview.avgConfidence,
        validationCount: response.overview.validationCount,
        uploadCount: response.overview.uploadCount,
        eventsWithoutOcr: eventsWithoutOcr.length,
      });

      // Add helpful message if no OCR processing found
      if (totalOcrOperations === 0) {
        console.warn('[AI Stats] No OCR processing events found. OCR processing happens during document validation and upload.');
      } else if (totalProcessed === 0) {
        console.warn(`[AI Stats] ${totalOcrOperations} OCR operations found but none have confidence data. This may indicate OCR processing failed.`);
      }

      res.json(response);
    } catch (error) {
      console.error('Get AI stats error:', error);
      res.status(500).json({ error: 'Failed to fetch AI statistics' });
    }
  }
);

/**
 * Helper function to fetch report summary data
 */
async function fetchReportSummaryData() {
  const now = new Date();
  const todayStart = getNepalTodayStart();
  const todayEnd = getNepalTodayEnd();

  const [
    totalApplications,
    pendingApplications,
    approvedApplications,
    rejectedApplications,
    kinIssued,
    bfiLookups,
    topReportingEntities,
    statusBreakdown,
    customerCount,
    reportingEntityCount,
    bfiCount,
    allApplications,
    recentApplications,
  ] = await Promise.all([
    prisma.application.count(),
    prisma.application.count({ where: { status: 'SENT_TO_REGISTRY' } }),
    prisma.application.count({ where: { status: 'KIN_ISSUED' } }),
    prisma.application.count({ where: { status: 'REJECTED' } }),
    prisma.registryRecord.count(),
    prisma.bfiAccessLog.count(),
    prisma.application.groupBy({
      by: ['reportingEntityId'],
      where: {
        reportingEntityId: { not: null },
      },
      _count: {
        id: true,
      },
      orderBy: {
        _count: {
          id: 'desc',
        },
      },
      take: 10,
    }),
    prisma.application.groupBy({
      by: ['status'],
      _count: {
        id: true,
      },
    }),
    prisma.user.count({ where: { role: 'CUSTOMER' } }),
    prisma.user.count({ where: { role: 'REPORTING_ENTITY' } }),
    prisma.user.count({ 
      where: { 
        role: 'BFI',
        email: { in: ['bfi.banka@ckyc.local', 'bfi.financeb@ckyc.local'] }
      } 
    }),
    prisma.application.findMany({
      select: {
        id: true,
        status: true,
        createdAt: true,
        updatedAt: true,
      },
      orderBy: { createdAt: 'desc' },
    }),
    prisma.application.findMany({
      where: {
        createdAt: { gte: todayStart, lte: todayEnd },
      },
      select: {
        id: true,
        status: true,
        createdAt: true,
        updatedAt: true,
      },
    }),
  ]);

  // Get reporting entity names for top RE
  const reIds = topReportingEntities.map(re => re.reportingEntityId).filter(Boolean);
  const reUsers = await prisma.user.findMany({
    where: { id: { in: reIds } },
    select: { id: true, email: true, name: true },
  });

  const reMap = new Map(reUsers.map(u => [u.id, u.name || u.email.split('@')[0]]));
  const topRE = topReportingEntities.map(re => ({
    reportingEntityId: re.reportingEntityId,
    reportingEntityName: reMap.get(re.reportingEntityId) || 'Unknown',
    applicationCount: re._count.id,
  }));

  // Calculate status breakdown
  const statusMap = {};
  statusBreakdown.forEach(item => {
    statusMap[item.status] = item._count.id;
  });

  // Calculate pending aging
  const pendingApps = allApplications.filter(app => app.status === 'SENT_TO_REGISTRY');
  const aging = {
    '0-3 days': 0,
    '4-7 days': 0,
    '8-14 days': 0,
    '15+ days': 0,
  };

  pendingApps.forEach(app => {
    const days = Math.floor((now - app.createdAt) / (1000 * 60 * 60 * 24));
    if (days <= 3) aging['0-3 days']++;
    else if (days <= 7) aging['4-7 days']++;
    else if (days <= 14) aging['8-14 days']++;
    else aging['15+ days']++;
  });

  // Calculate daily trends for last 30 days
  const dailyTrends = [];
  for (let i = 29; i >= 0; i--) {
    const dayStart = getNepalDayStart(now, i);
    const dayEnd = getNepalDayEnd(now, i);

    const dayApplications = allApplications.filter(app => {
      const appDate = new Date(app.createdAt);
      return appDate >= dayStart && appDate <= dayEnd;
    });

    const dayApproved = allApplications.filter(app => {
      if (app.status !== 'KIN_ISSUED') return false;
      const appDate = new Date(app.updatedAt);
      return appDate >= dayStart && appDate <= dayEnd;
    });

    dailyTrends.push({
      date: getNepalDateString(dayStart),
      applications: dayApplications.length,
      approved: dayApproved.length,
    });
  }

  // Calculate weekly trends
  const weeklyTrends = [];
  for (let i = 11; i >= 0; i--) {
    const weekEndDay = getNepalDayEnd(now, i * 7);
    const weekStart = getNepalDayStart(weekEndDay, 6);
    const weekEnd = getNepalDayEnd(now, i * 7);

    const weekApplications = allApplications.filter(app => {
      const appDate = new Date(app.createdAt);
      return appDate >= weekStart && appDate <= weekEnd;
    });

    const weekApproved = allApplications.filter(app => {
      if (app.status !== 'KIN_ISSUED') return false;
      const appDate = new Date(app.updatedAt);
      return appDate >= weekStart && appDate <= weekEnd;
    });

    weeklyTrends.push({
      week: `Week ${12 - i}`,
      startDate: getNepalDateString(weekStart),
      applications: weekApplications.length,
      approved: weekApproved.length,
    });
  }

  // Calculate approval rate
  const approvalRate = totalApplications > 0 
    ? ((approvedApplications / totalApplications) * 100).toFixed(1)
    : 0;

  // Today's statistics
  const todayStats = {
    applications: recentApplications.length,
    approved: recentApplications.filter(app => app.status === 'KIN_ISSUED').length,
    pending: recentApplications.filter(app => app.status === 'SENT_TO_REGISTRY').length,
  };

  // Last 7 days statistics
  const last7DaysStart = getNepalDayStart(now, 7);
  const last7Days = allApplications.filter(app => {
    const appDate = new Date(app.createdAt);
    return appDate >= last7DaysStart;
  });

  const last7DaysStats = {
    applications: last7Days.length,
    approved: last7Days.filter(app => app.status === 'KIN_ISSUED').length,
  };

  return {
    totals: {
      applications: totalApplications,
      pending: pendingApplications,
      approved: approvedApplications,
      rejected: rejectedApplications,
      kinIssued,
      bfiLookups,
      customers: customerCount,
      reportingEntities: reportingEntityCount,
      bfi: bfiCount,
    },
    statusBreakdown: statusMap,
    pendingAging: aging,
    topReportingEntities: topRE,
    dailyTrends,
    weeklyTrends,
    approvalRate: parseFloat(approvalRate),
    todayStats,
    last7DaysStats,
  };
}

/**
 * Helper function to fetch AI statistics
 */
async function fetchAIStatistics() {
  try {
    const allOcrEvents = await prisma.ocrProcessingEvent.findMany({
      select: {
        id: true,
        type: true,
        documentType: true,
        ocrConfidence: true,
        ocrJson: true,
        extractionSuccess: true,
        validationMatch: true,
        createdAt: true,
        applicationId: true,
        documentId: true,
      },
    });

    const allDocuments = await prisma.document.findMany({
      select: {
        id: true,
        type: true,
        ocrConfidence: true,
        ocrJson: true,
        createdAt: true,
        applicationId: true,
      },
    });

    const documentIdsWithEvents = new Set(allOcrEvents.map(e => e.documentId).filter(Boolean));
    const documentsWithoutEvents = allDocuments.filter(doc => !documentIdsWithEvents.has(doc.id));

    const documentBasedEvents = documentsWithoutEvents
      .filter(doc => doc.ocrConfidence !== null && doc.ocrConfidence !== undefined)
      .map(doc => ({
        id: doc.id,
        type: 'UPLOAD',
        documentType: doc.type,
        ocrConfidence: doc.ocrConfidence,
        ocrJson: doc.ocrJson,
        extractionSuccess: null,
        validationMatch: null,
        createdAt: doc.createdAt,
        applicationId: doc.applicationId,
        documentId: doc.id,
      }));

    const allOcrProcessing = [...allOcrEvents, ...documentBasedEvents];
    const eventsWithOcr = allOcrProcessing.filter(event => {
      const conf = event.ocrConfidence;
      return conf !== null && conf !== undefined;
    });

    const totalProcessed = eventsWithOcr.length;
    const totalOcrOperations = allOcrProcessing.length;
    const processingRate = totalOcrOperations > 0 
      ? ((totalProcessed / totalOcrOperations) * 100).toFixed(1)
      : 0;

    const avgConfidence = eventsWithOcr.length > 0
      ? eventsWithOcr.reduce((sum, event) => {
          const conf = event.ocrConfidence || 0;
          if (conf > 0 && conf <= 1) return sum + (conf * 100);
          return sum + Math.max(0, Math.min(100, conf));
        }, 0) / eventsWithOcr.length
      : 0;

    const highConfidenceCount = eventsWithOcr.filter(event => {
      let conf = event.ocrConfidence || 0;
      if (conf > 0 && conf <= 1) conf = conf * 100;
      return conf >= 85;
    }).length;

    const highConfidenceRate = totalProcessed > 0
      ? ((highConfidenceCount / totalProcessed) * 100).toFixed(1)
      : 0;

    const lowConfidenceCount = eventsWithOcr.filter(event => {
      let conf = event.ocrConfidence || 0;
      if (conf > 0 && conf <= 1) conf = conf * 100;
      return conf < 70;
    }).length;

    const lowConfidenceRate = totalProcessed > 0
      ? ((lowConfidenceCount / totalProcessed) * 100).toFixed(1)
      : 0;

    let extractionSuccessCount = allOcrEvents.filter(event => event.extractionSuccess === true).length;
    eventsWithOcr.forEach(event => {
      if (event.extractionSuccess === null || event.extractionSuccess === undefined) {
        if (event.ocrJson) {
          try {
            const ocrData = JSON.parse(event.ocrJson);
            if (ocrData.extracted && ocrData.extracted.nid) {
              const nidDigits = ocrData.extracted.nid.replace(/\D/g, '');
              if (nidDigits.length === 10) {
                extractionSuccessCount++;
              }
            }
          } catch (e) {
            // Invalid JSON - skip
          }
        }
      }
    });

    const extractionSuccessRate = totalProcessed > 0
      ? ((extractionSuccessCount / totalProcessed) * 100).toFixed(1)
      : 0;

    return {
      overview: {
        totalDocuments: totalOcrOperations,
        totalProcessed,
        processingRate: parseFloat(processingRate),
        avgConfidence: parseFloat(avgConfidence.toFixed(2)),
        highConfidenceCount,
        highConfidenceRate: parseFloat(highConfidenceRate),
        lowConfidenceCount,
        lowConfidenceRate: parseFloat(lowConfidenceRate),
        extractionSuccessCount,
        extractionSuccessRate: parseFloat(extractionSuccessRate),
        validationCount: allOcrEvents.filter(e => e.type === 'VALIDATION').length,
        uploadCount: allOcrEvents.filter(e => e.type === 'UPLOAD').length,
      },
    };
  } catch (error) {
    console.warn('Failed to fetch AI stats:', error);
    return null;
  }
}

/**
 * POST /api/registry/reports/send-email
 * Send CKYC Overall Report summary email with PDF attachment to the Gmail account configured in .env (SMTP_USER)
 */
router.post(
  '/send-email',
  authenticate,
  requireRole(['REGISTRY_ADMIN', 'NID_ADMIN']),
  async (req, res) => {
    try {
      const recipientEmail = config.smtp.user;
      
      if (!recipientEmail) {
        return res.status(400).json({ error: 'SMTP_USER not configured in environment variables' });
      }

      // Fetch report summary data
      const reportData = await fetchReportSummaryData();
      
      // Fetch AI stats if available
      const aiStats = await fetchAIStatistics();

      // Send email with PDF attachment
      await sendReportSummaryEmail(reportData, aiStats);

      // Log activity
      await logAudit({
        actorUserId: req.user.id,
        action: 'REPORT_EMAIL_SENT',
        entityType: 'REPORT',
        metadata: {
          recipientEmail: recipientEmail,
          reportType: 'CKYC Overall Report Summary',
          includesPDF: true,
        },
      });

      res.json({ 
        success: true, 
        message: `Report summary email with PDF sent successfully to ${recipientEmail}` 
      });
    } catch (error) {
      console.error('Send report email error:', error);
      res.status(500).json({ error: 'Failed to send report email' });
    }
  }
);

export default router;
