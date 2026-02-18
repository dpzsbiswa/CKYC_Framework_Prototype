import express from 'express';
import { prisma } from '../lib/prisma.js';
import { authenticate, requireRole } from '../middleware/auth.js';
import { validate, schemas } from '../middleware/validation.js';
import { hashNid, maskNid, encryptPayload, decryptPayload } from '../utils/crypto.js';
import { logAudit } from '../utils/audit.js';

const router = express.Router();

/**
 * POST /api/nid/records
 * Create NID record (NID_ADMIN only)
 */
router.post(
  '/records',
  authenticate,
  requireRole(['NID_ADMIN']),
  validate(schemas.createNidRecord),
  async (req, res) => {
    try {
      const { nid, name, dob, email, contactNumber } = req.body;
      const adminId = req.user.id;

      const nidHash = hashNid(nid);
      const nidMasked = maskNid(nid);

      // Encrypt payload
      const payload = { name, dob, email, contactNumber };
      const encryptedPayload = encryptPayload(payload);

      // Create or update NID record
      const nidRecord = await prisma.nidRecord.upsert({
        where: { nidHash },
        update: {
          encryptedPayload,
          nidMasked,
        },
        create: {
          nidHash,
          nidMasked,
          encryptedPayload,
        },
      });

      await logAudit({
        actorUserId: adminId,
        action: 'NID_RECORD_CREATED',
        entityType: 'NID_RECORD',
        entityId: nidRecord.id,
        metadata: { nidMasked },
      });

      res.status(201).json({
        id: nidRecord.id,
        nidMasked: nidRecord.nidMasked,
        message: 'NID record created/updated successfully',
      });
    } catch (error) {
      console.error('Create NID record error:', error);
      res.status(500).json({ error: 'Failed to create NID record' });
    }
  }
);

/**
 * GET /api/nid/records
 * Get all NID records (NID_ADMIN only)
 */
router.get(
  '/records',
  authenticate,
  requireRole(['NID_ADMIN']),
  async (req, res) => {
    try {
      const records = await prisma.nidRecord.findMany({
        orderBy: { createdAt: 'desc' },
      });

      // Decrypt and format records
      const formattedRecords = records.map(record => {
        let decryptedData = null;
        try {
          decryptedData = decryptPayload(record.encryptedPayload);
        } catch (error) {
          console.error('Decryption error for record:', record.id, error);
        }

        return {
          id: record.id,
          nidMasked: record.nidMasked,
          name: decryptedData?.name || 'N/A',
          dob: decryptedData?.dob || 'N/A',
          email: decryptedData?.email || 'N/A',
          contactNumber: decryptedData?.contactNumber || 'N/A',
          createdAt: record.createdAt,
        };
      });

      res.json(formattedRecords);
    } catch (error) {
      console.error('Get NID records error:', error);
      res.status(500).json({ error: 'Failed to fetch NID records' });
    }
  }
);

/**
 * PUT /api/nid/records/:id
 * Update NID record (NID_ADMIN only)
 */
router.put(
  '/records/:id',
  authenticate,
  requireRole(['NID_ADMIN']),
  validate(schemas.updateNidRecord),
  async (req, res) => {
    try {
      const { id } = req.params;
      const { name, dob, email, contactNumber } = req.body;
      const adminId = req.user.id;

      // Find the record
      const nidRecord = await prisma.nidRecord.findUnique({
        where: { id },
      });

      if (!nidRecord) {
        return res.status(404).json({ error: 'NID record not found' });
      }

      // Encrypt updated payload (keep existing NID hash and masked NID)
      const payload = { name, dob, email, contactNumber };
      const encryptedPayload = encryptPayload(payload);

      // Update the record
      const updatedRecord = await prisma.nidRecord.update({
        where: { id },
        data: {
          encryptedPayload,
        },
      });

      await logAudit({
        actorUserId: adminId,
        action: 'NID_RECORD_UPDATED',
        entityType: 'NID_RECORD',
        entityId: updatedRecord.id,
        metadata: { nidMasked: updatedRecord.nidMasked },
      });

      res.json({
        id: updatedRecord.id,
        nidMasked: updatedRecord.nidMasked,
        message: 'NID record updated successfully',
      });
    } catch (error) {
      console.error('Update NID record error:', error);
      res.status(500).json({ error: 'Failed to update NID record' });
    }
  }
);

/**
 * DELETE /api/nid/records/:id
 * Delete NID record (NID_ADMIN only)
 */
router.delete(
  '/records/:id',
  authenticate,
  requireRole(['NID_ADMIN']),
  validate(schemas.deleteNidRecord),
  async (req, res) => {
    try {
      const { id } = req.params;
      const adminId = req.user.id;

      // Find the record
      const nidRecord = await prisma.nidRecord.findUnique({
        where: { id },
      });

      if (!nidRecord) {
        return res.status(404).json({ error: 'NID record not found' });
      }

      const nidMasked = nidRecord.nidMasked;

      // Delete the record
      await prisma.nidRecord.delete({
        where: { id },
      });

      await logAudit({
        actorUserId: adminId,
        action: 'NID_RECORD_DELETED',
        entityType: 'NID_RECORD',
        entityId: id,
        metadata: { nidMasked },
      });

      res.json({
        message: 'NID record deleted successfully',
      });
    } catch (error) {
      console.error('Delete NID record error:', error);
      res.status(500).json({ error: 'Failed to delete NID record' });
    }
  }
);

/**
 * POST /api/nid/validate
 * Validate NID data
 */
router.post(
  '/validate',
  authenticate,
  validate(schemas.validateNid),
  async (req, res) => {
    try {
      const { nid, name, dob, email, contactNumber, applicationId } = req.body;

      const nidHash = hashNid(nid);
      const nidMasked = maskNid(nid);

      const nidRecord = await prisma.nidRecord.findUnique({
        where: { nidHash },
      });

      if (!nidRecord) {
        // Log audit event even when NID is not found
        const notFoundMetadata = { 
          match: false,
          mismatches: ['NID not found in registry'],
          nidMasked: nidMasked,
          validatedName: name,
          validatedDob: dob,
          validatedEmail: email,
          validatedContactNumber: contactNumber,
        };

        // Include applicationId if provided
        if (applicationId) {
          notFoundMetadata.applicationId = applicationId;
        } else if (req.user.role === 'REPORTING_ENTITY') {
          // Try to find related application
          const customerUser = await prisma.user.findFirst({
            where: { email: email, role: 'CUSTOMER' },
            include: { customerProfile: true },
          });

          if (customerUser?.customerProfile?.nidHash === nidHash) {
            const relatedApplication = await prisma.application.findFirst({
              where: {
                customerUserId: customerUser.id,
                reportingEntityId: req.user.id,
                status: { in: ['RE_VERIFIED', 'SENT_TO_REGISTRY', 'KIN_ISSUED'] },
              },
              orderBy: { updatedAt: 'desc' },
            });

            if (relatedApplication) {
              notFoundMetadata.applicationId = relatedApplication.id;
            }
          }
        }

        await logAudit({
          actorUserId: req.user.id,
          action: 'NID_VALIDATED',
          entityType: 'NID_RECORD',
          entityId: null, // No entityId since NID doesn't exist
          metadata: notFoundMetadata,
        });

        return res.json({
          match: false,
          mismatches: ['NID not found in registry'],
        });
      }

      // Decrypt payload
      let storedData;
      try {
        storedData = decryptPayload(nidRecord.encryptedPayload);
      } catch (error) {
        console.error('Decryption error:', error);
        return res.status(500).json({ error: 'Failed to decrypt NID data' });
      }

      // Compare fields
      const mismatches = [];

      if (storedData.name?.toLowerCase().trim() !== name?.toLowerCase().trim()) {
        mismatches.push('Name mismatch');
      }

      if (storedData.dob?.replace(/\D/g, '') !== dob?.replace(/\D/g, '')) {
        mismatches.push('Date of Birth mismatch');
      }

      if (storedData.email?.toLowerCase().trim() !== email?.toLowerCase().trim()) {
        mismatches.push('Email mismatch');
      }

      if (storedData.contactNumber?.replace(/\D/g, '') !== contactNumber?.replace(/\D/g, '')) {
        mismatches.push('Contact Number mismatch');
      }

      // Include applicationId in metadata if provided (for RE validation tracking)
      const metadata = { 
        match: mismatches.length === 0,
        mismatches: mismatches,
        nidMasked: nidRecord.nidMasked,
        validatedName: name,
        validatedDob: dob,
        validatedEmail: email,
        validatedContactNumber: contactNumber,
      };

      // Use provided applicationId if available, otherwise try to find it
      let applicationIdToStore = applicationId;

      if (!applicationIdToStore && req.user.role === 'REPORTING_ENTITY') {
        // Try to find application by matching email and NID hash
        const customerUser = await prisma.user.findFirst({
          where: {
            email: email,
            role: 'CUSTOMER',
          },
          include: {
            customerProfile: true,
          },
        });

        if (customerUser?.customerProfile?.nidHash === nidHash) {
          // Find application for this customer that's assigned to this RE
          const relatedApplication = await prisma.application.findFirst({
            where: {
              customerUserId: customerUser.id,
              reportingEntityId: req.user.id,
              status: { in: ['RE_VERIFIED', 'SENT_TO_REGISTRY', 'KIN_ISSUED'] },
            },
            orderBy: { updatedAt: 'desc' },
          });

          if (relatedApplication) {
            applicationIdToStore = relatedApplication.id;
          }
        }
      }

      if (applicationIdToStore) {
        metadata.applicationId = applicationIdToStore;
      }

      await logAudit({
        actorUserId: req.user.id,
        action: 'NID_VALIDATED',
        entityType: 'NID_RECORD',
        entityId: nidRecord.id,
        metadata: metadata,
      });

      res.json({
        match: mismatches.length === 0,
        mismatches,
        nidMasked: nidRecord.nidMasked,
      });
    } catch (error) {
      console.error('Validate NID error:', error);
      res.status(500).json({ error: 'Failed to validate NID' });
    }
  }
);

/**
 * GET /api/nid/activity-logs
 * Get NID validation activity logs (NID_ADMIN only)
 */
router.get(
  '/activity-logs',
  authenticate,
  requireRole(['NID_ADMIN']),
  async (req, res) => {
    try {
      // Get the default Reporting Entity (there's only one in the system)
      const defaultReportingEntity = await prisma.user.findFirst({
        where: {
          role: 'REPORTING_ENTITY',
        },
        select: {
          id: true,
          email: true,
          role: true,
        },
        orderBy: {
          createdAt: 'asc', // Get the first/oldest one
        },
      });

      // Get all NID_VALIDATED audit logs
      const logs = await prisma.auditLog.findMany({
        where: {
          action: 'NID_VALIDATED',
          entityType: 'NID_RECORD',
        },
        include: {
          actorUser: {
            select: {
              id: true,
              email: true,
              role: true,
            },
          },
        },
        orderBy: { timestamp: 'desc' },
      });

      // Get NID records with decrypted data to show stored details
      // Filter out null entityIds (these are for "NID not found" cases)
      const nidRecordIds = [...new Set(logs.map(log => log.entityId).filter(Boolean))];
      const nidRecords = nidRecordIds.length > 0 ? await prisma.nidRecord.findMany({
        where: {
          id: { in: nidRecordIds },
        },
      }) : [];

      // Create a map with decrypted stored data
      const nidRecordMap = new Map();
      for (const record of nidRecords) {
        let storedData = null;
        try {
          storedData = decryptPayload(record.encryptedPayload);
        } catch (error) {
          console.error('Decryption error for record:', record.id, error);
        }

        nidRecordMap.set(record.id, {
          nidMasked: record.nidMasked,
          storedName: storedData?.name || 'N/A',
          storedDob: storedData?.dob || 'N/A',
          storedEmail: storedData?.email || 'N/A',
          storedContactNumber: storedData?.contactNumber || 'N/A',
        });
      }

      // Format the logs
      const result = logs.map(log => {
        let metadata = {};
        try {
          if (log.metadataJson) {
            metadata = JSON.parse(log.metadataJson);
          }
        } catch (e) {
          console.error('Error parsing metadata:', e);
        }

        // Get stored record if entityId exists, otherwise use metadata for nidMasked
        const storedRecord = log.entityId ? nidRecordMap.get(log.entityId) : null;
        const storedDetails = storedRecord || {
          nidMasked: metadata.nidMasked || 'N/A',
          storedName: 'N/A (NID not found)',
          storedDob: 'N/A (NID not found)',
          storedEmail: 'N/A (NID not found)',
          storedContactNumber: 'N/A (NID not found)',
        };

        // Use actorUser if available, otherwise fallback to default Reporting Entity
        const reportingEntityUser = log.actorUser || defaultReportingEntity;
        
        // Format reporting entity name
        let reportingEntityName = 'RE 01'; // Default name
        let reportingEntityEmail = 're01.user@ckyc.local'; // Default email
        let reportingEntityRole = 'REPORTING_ENTITY'; // Default role
        
        if (reportingEntityUser?.email) {
          reportingEntityEmail = reportingEntityUser.email;
          reportingEntityRole = reportingEntityUser.role || 'REPORTING_ENTITY';
          
          // Special handling for known reporting entities
          if (reportingEntityEmail === 're01.user@ckyc.local' || reportingEntityEmail === 're.user@ckyc.local') {
            reportingEntityName = 'RE 01';
          } else if (reportingEntityEmail.includes('@')) {
            // Format email prefix as name
            const emailPrefix = reportingEntityEmail.split('@')[0];
            reportingEntityName = emailPrefix
              .replace(/\./g, ' ')
              .replace(/\b\w/g, l => l.toUpperCase());
          } else {
            reportingEntityName = reportingEntityEmail;
          }
        } else if (defaultReportingEntity) {
          // Fallback to default if no actorUser and default exists
          reportingEntityEmail = defaultReportingEntity.email;
          reportingEntityRole = defaultReportingEntity.role;
          if (defaultReportingEntity.email === 're01.user@ckyc.local' || defaultReportingEntity.email === 're.user@ckyc.local') {
            reportingEntityName = 'RE 01';
          } else {
            const emailPrefix = defaultReportingEntity.email.split('@')[0];
            reportingEntityName = emailPrefix
              .replace(/\./g, ' ')
              .replace(/\b\w/g, l => l.toUpperCase());
          }
        }

        // For old logs without validated details, use stored details as fallback
        // This handles logs created before we added validated details to metadata
        // For "NID not found" cases, always use validated details from metadata
        const validatedName = metadata.validatedName || (log.entityId && metadata.match === true ? storedDetails.storedName : 'N/A');
        const validatedDob = metadata.validatedDob || (log.entityId && metadata.match === true ? storedDetails.storedDob : 'N/A');
        const validatedEmail = metadata.validatedEmail || (log.entityId && metadata.match === true ? storedDetails.storedEmail : 'N/A');
        const validatedContactNumber = metadata.validatedContactNumber || (log.entityId && metadata.match === true ? storedDetails.storedContactNumber : 'N/A');

        return {
          id: log.id,
          timestamp: log.timestamp,
          reportingEntity: {
            name: reportingEntityName,
            email: reportingEntityEmail,
            role: reportingEntityRole,
          },
          nidDetails: {
            nidMasked: storedDetails.nidMasked,
          },
          storedDetails: {
            name: storedDetails.storedName,
            dob: storedDetails.storedDob,
            email: storedDetails.storedEmail,
            contactNumber: storedDetails.storedContactNumber,
          },
          validatedDetails: {
            name: validatedName,
            dob: validatedDob,
            email: validatedEmail,
            contactNumber: validatedContactNumber,
          },
          validationResult: {
            validated: metadata.match === true,
            mismatches: metadata.mismatches || [],
          },
        };
      });

      res.json(result);
    } catch (error) {
      console.error('Get NID activity logs error:', error);
      res.status(500).json({ error: 'Failed to fetch NID activity logs' });
    }
  }
);

/**
 * GET /api/nid/user-activity-logs
 * Get NID_ADMIN user activity logs (NID_RECORD_CREATED, NID_RECORD_UPDATED, NID_RECORD_DELETED)
 */
router.get(
  '/user-activity-logs',
  authenticate,
  requireRole(['NID_ADMIN']),
  async (req, res) => {
    try {
      // Get NID_ADMIN user activity logs
      const logs = await prisma.auditLog.findMany({
        where: {
          action: {
            in: ['NID_RECORD_CREATED', 'NID_RECORD_UPDATED', 'NID_RECORD_DELETED'],
          },
          entityType: 'NID_RECORD',
          actorUser: {
            role: 'NID_ADMIN',
          },
        },
        include: {
          actorUser: {
            select: {
              id: true,
              email: true,
              role: true,
            },
          },
        },
        orderBy: { timestamp: 'desc' },
      });

      // Format the logs
      const result = logs.map(log => {
        let metadata = {};
        try {
          if (log.metadataJson) {
            metadata = JSON.parse(log.metadataJson);
          }
        } catch (e) {
          console.error('Error parsing metadata:', e);
        }

        const actorUser = log.actorUser;
        let userName = 'NID Admin';
        let userEmail = actorUser?.email || 'N/A';
        
        if (actorUser?.email) {
          const emailPrefix = actorUser.email.split('@')[0];
          userName = emailPrefix
            .replace(/\./g, ' ')
            .replace(/\b\w/g, l => l.toUpperCase());
        }

        const actionMessages = {
          'NID_RECORD_CREATED': 'NID Record Created',
          'NID_RECORD_UPDATED': 'NID Record Updated',
          'NID_RECORD_DELETED': 'NID Record Deleted',
        };

        return {
          id: log.id,
          timestamp: log.timestamp,
          action: actionMessages[log.action] || log.action,
          actionCode: log.action,
          user: {
            name: userName,
            email: userEmail,
            role: 'NID_ADMIN',
          },
          nidDetails: {
            nidMasked: metadata.nidMasked || 'N/A',
          },
          entityId: log.entityId,
        };
      });

      res.json(result);
    } catch (error) {
      console.error('Get NID user activity logs error:', error);
      res.status(500).json({ error: 'Failed to fetch NID user activity logs' });
    }
  }
);

export default router;
