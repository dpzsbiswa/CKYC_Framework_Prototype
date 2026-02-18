import express from 'express';
import { prisma } from '../lib/prisma.js';
import { authenticate, requireRole } from '../middleware/auth.js';
import { validate, schemas } from '../middleware/validation.js';
import { createAndSendOtp, verifyOtp } from '../utils/otp.js';
import { logAudit } from '../utils/audit.js';

const router = express.Router();

/**
 * GET /api/re/applications
 * Get applications assigned to reporting entity
 */
router.get(
  '/applications',
  authenticate,
  requireRole(['REPORTING_ENTITY']),
  async (req, res) => {
    try {
      const reportingEntityId = req.user.id;

      const applications = await prisma.application.findMany({
        where: {
          reportingEntityId,
          status: {
            in: ['SUBMITTED', 'RE_VERIFIED', 'SENT_TO_REGISTRY', 'KIN_ISSUED', 'REJECTED', 'REJECTED_BY_RE'],
          },
        },
        include: {
          customerUser: {
            select: {
              email: true,
            },
          },
          documents: {
            select: {
              id: true,
              type: true,
              createdAt: true,
            },
          },
        },
        orderBy: { createdAt: 'desc' },
      });

      const result = applications.map(app => {
        let formData = null;
        if (app.formData) {
          try {
            formData = JSON.parse(app.formData);
          } catch (e) {
            console.error('Error parsing form data:', e);
          }
        }

        return {
          id: app.id,
          status: app.status,
          createdAt: app.createdAt,
          updatedAt: app.updatedAt,
          appointmentDate: app.appointmentDate,
          customerEmail: app.customerUser.email,
          formData: formData,
          documentCount: app.documents.length,
        };
      });

      res.json(result);
    } catch (error) {
      console.error('Get RE applications error:', error);
      res.status(500).json({ error: 'Failed to fetch applications' });
    }
  }
);

/**
 * GET /api/re/applications/:id
 * Get application details by ID
 */
router.get(
  '/applications/:id',
  authenticate,
  requireRole(['REPORTING_ENTITY']),
  async (req, res) => {
    try {
      const { id } = req.params;
      const reportingEntityId = req.user.id;

      const application = await prisma.application.findUnique({
        where: { id },
        include: {
          customerUser: {
            select: {
              email: true,
            },
          },
          documents: {
            select: {
              id: true,
              type: true,
              createdAt: true,
            },
          },
        },
      });

      if (!application) {
        return res.status(404).json({ error: 'Application not found' });
      }

      if (application.reportingEntityId !== reportingEntityId) {
        return res.status(403).json({ error: 'Access denied' });
      }

      let formData = null;
      if (application.formData) {
        try {
          formData = JSON.parse(application.formData);
        } catch (e) {
          console.error('Error parsing form data:', e);
        }
      }

      // Parse updated fields if exists
      let updatedFields = [];
      if (application.updatedFields) {
        try {
          updatedFields = JSON.parse(application.updatedFields);
        } catch (e) {
          console.error('Error parsing updated fields:', e);
        }
      }

      // For KIN_ISSUED applications, check verification status from audit logs
      let emailVerified = false;
      let nidRecordVerified = false;
      let emailVerifiedAt = null;
      let nidRecordVerifiedAt = null;

      if (application.status === 'KIN_ISSUED') {
        // For KIN_ISSUED applications, email verification must have been done (status reached RE_VERIFIED)
        // Check for APPLICATION_RE_VERIFIED action for this application, or EMAIL_VERIFICATION_MARKED
        const emailVerificationMarkedLog = await prisma.auditLog.findFirst({
          where: {
            entityType: 'APPLICATION',
            entityId: id,
            action: 'EMAIL_VERIFICATION_MARKED',
            actorUserId: reportingEntityId,
          },
          orderBy: { timestamp: 'desc' },
        });

        const emailVerificationLog = await prisma.auditLog.findFirst({
          where: {
            entityType: 'APPLICATION',
            entityId: id,
            action: 'APPLICATION_RE_VERIFIED',
            actorUserId: reportingEntityId,
          },
          orderBy: { timestamp: 'desc' },
        });

        // Email verification is considered done if:
        // 1. It was manually marked, OR
        // 2. Application was RE_VERIFIED (which requires OTP email verification)
        if (emailVerificationMarkedLog) {
          emailVerified = true;
          emailVerifiedAt = emailVerificationMarkedLog.timestamp;
        } else if (emailVerificationLog) {
          emailVerified = true;
          emailVerifiedAt = emailVerificationLog.timestamp;
        } else {
          // Even if no log found, if status is KIN_ISSUED, it must have been verified
          // This is a fallback - the application couldn't reach KIN_ISSUED without RE_VERIFIED
          emailVerified = true;
          // Use application updatedAt as approximate time
          emailVerifiedAt = application.updatedAt;
        }

        // Check for NID validation - look for NID_VALIDATED logs with this applicationId in metadata
        // Also check for NID_RECORD_VERIFICATION_MARKED action
        const nidVerificationMarkedLog = await prisma.auditLog.findFirst({
          where: {
            entityType: 'APPLICATION',
            entityId: id,
            action: 'NID_RECORD_VERIFICATION_MARKED',
            actorUserId: reportingEntityId,
          },
          orderBy: { timestamp: 'desc' },
        });

        if (nidVerificationMarkedLog) {
          nidRecordVerified = true;
          nidRecordVerifiedAt = nidVerificationMarkedLog.timestamp;
        } else {
          // Fallback: Check for NID_VALIDATED logs and try to match by email
          const nidValidationLogs = await prisma.auditLog.findMany({
            where: {
              actorUserId: reportingEntityId,
              action: 'NID_VALIDATED',
              entityType: 'NID_RECORD',
            },
            orderBy: { timestamp: 'desc' },
          });

          // Check if any NID validation log has this applicationId in metadata
          for (const log of nidValidationLogs) {
            if (log.metadataJson) {
              try {
                const metadata = JSON.parse(log.metadataJson);
                if (metadata.applicationId === id) {
                  nidRecordVerified = true;
                  nidRecordVerifiedAt = log.timestamp;
                  break;
                }
                // Fallback: match by email
                if (metadata.validatedEmail?.toLowerCase() === application.customerUser.email?.toLowerCase()) {
                  nidRecordVerified = true;
                  nidRecordVerifiedAt = log.timestamp;
                  break;
                }
              } catch (e) {
                // Ignore parse errors
              }
            }
          }
        }
      }

      const responseData = {
        id: application.id,
        status: application.status,
        createdAt: application.createdAt,
        updatedAt: application.updatedAt,
        appointmentDate: application.appointmentDate,
        customerEmail: application.customerUser.email,
        formData: formData,
        updatedFields: updatedFields,
        documentCount: application.documents.length,
      };

      // Add verification status for KIN_ISSUED applications
      if (application.status === 'KIN_ISSUED') {
        responseData.verificationStatus = {
          emailVerified,
          emailVerifiedAt,
          nidRecordVerified,
          nidRecordVerifiedAt,
        };
      }

      res.json(responseData);
    } catch (error) {
      console.error('Get application error:', error);
      res.status(500).json({ error: 'Failed to fetch application' });
    }
  }
);

/**
 * POST /api/re/applications/:id/verify
 * Verify application (requires OTP)
 */
router.post(
  '/applications/:id/verify',
  authenticate,
  requireRole(['REPORTING_ENTITY']),
  async (req, res) => {
    try {
      const { id } = req.params;
      const { otp } = req.body;
      const reportingEntityId = req.user.id;

      if (!otp) {
        return res.status(400).json({ error: 'OTP is required' });
      }

      const application = await prisma.application.findUnique({
        where: { id },
        include: {
          customerUser: true,
        },
      });

      if (!application) {
        return res.status(404).json({ error: 'Application not found' });
      }

      if (application.reportingEntityId !== reportingEntityId) {
        return res.status(403).json({ error: 'Access denied' });
      }

      // Allow verifying OTP for SUBMITTED, RE_VERIFIED, or REJECTED statuses (after registry rejection, RE may need to re-verify)
      if (!['SUBMITTED', 'RE_VERIFIED', 'REJECTED'].includes(application.status)) {
        return res.status(400).json({ 
          error: 'Application must be in SUBMITTED, RE_VERIFIED, or REJECTED status to verify OTP' 
        });
      }

      // Verify OTP
      const verification = await verifyOtp(
        application.customerUser.email,
        otp,
        'RE_VERIFY',
        reportingEntityId
      );

      if (!verification.valid) {
        return res.status(400).json({ error: verification.reason });
      }

      // Update application status
      const updated = await prisma.application.update({
        where: { id },
        data: {
          status: 'RE_VERIFIED',
          updatedAt: new Date(),
        },
      });

      await logAudit({
        actorUserId: reportingEntityId,
        action: 'APPLICATION_RE_VERIFIED',
        entityType: 'APPLICATION',
        entityId: id,
      });

      res.json({
        id: updated.id,
        status: updated.status,
        message: 'Application verified successfully',
      });
    } catch (error) {
      console.error('Verify application error:', error);
      res.status(500).json({ error: 'Failed to verify application' });
    }
  }
);

/**
 * POST /api/re/applications/:id/send-otp
 * Send OTP to customer for verification
 */
router.post(
  '/applications/:id/send-otp',
  authenticate,
  requireRole(['REPORTING_ENTITY']),
  async (req, res) => {
    try {
      const { id } = req.params;
      const reportingEntityId = req.user.id;

      const application = await prisma.application.findUnique({
        where: { id },
        include: {
          customerUser: true,
        },
      });

      if (!application) {
        return res.status(404).json({ error: 'Application not found' });
      }

      if (application.reportingEntityId !== reportingEntityId) {
        return res.status(403).json({ error: 'Access denied' });
      }

      // Allow sending OTP for SUBMITTED status, or for RE_VERIFIED/REJECTED statuses (after registry rejection, RE may need to re-verify)
      if (!['SUBMITTED', 'RE_VERIFIED', 'REJECTED'].includes(application.status)) {
        return res.status(400).json({ 
          error: 'Application must be in SUBMITTED, RE_VERIFIED, or REJECTED status to send OTP' 
        });
      }

      // Send OTP
      await createAndSendOtp(application.customerUser.email, 'RE_VERIFY', reportingEntityId);

      res.json({
        message: 'OTP sent to customer email for verification',
      });
    } catch (error) {
      console.error('Send OTP error:', error);
      res.status(500).json({ error: 'Failed to send OTP' });
    }
  }
);

/**
 * POST /api/re/applications/:id/forward
 * Forward application to registry
 */
router.post(
  '/applications/:id/forward',
  authenticate,
  requireRole(['REPORTING_ENTITY']),
  // Note: No validation schema needed - just forward verified application
  async (req, res) => {
    try {
      const { id } = req.params;
      const reportingEntityId = req.user.id;

      const application = await prisma.application.findUnique({
        where: { id },
      });

      if (!application) {
        return res.status(404).json({ error: 'Application not found' });
      }

      if (application.reportingEntityId !== reportingEntityId) {
        return res.status(403).json({ error: 'Access denied' });
      }

      // Allow forwarding from RE_VERIFIED status (includes rejected applications that were reset to RE_VERIFIED)
      if (application.status !== 'RE_VERIFIED') {
        return res.status(400).json({ error: 'Application must be RE_VERIFIED before forwarding' });
      }

      // Check that OTP verification was done (application reached RE_VERIFIED status)
      const emailVerificationLog = await prisma.auditLog.findFirst({
        where: {
          entityType: 'APPLICATION',
          entityId: id,
          action: 'APPLICATION_RE_VERIFIED',
          actorUserId: reportingEntityId,
        },
        orderBy: { timestamp: 'desc' },
      });

      if (!emailVerificationLog) {
        // Also check for manually marked email verification
        const emailVerificationMarkedLog = await prisma.auditLog.findFirst({
          where: {
            entityType: 'APPLICATION',
            entityId: id,
            action: 'EMAIL_VERIFICATION_MARKED',
            actorUserId: reportingEntityId,
          },
          orderBy: { timestamp: 'desc' },
        });

        if (!emailVerificationMarkedLog) {
          return res.status(400).json({ 
            error: 'Application must be verified with OTP before forwarding to CKYC Registry' 
          });
        }
      }

      // Check that NID database validation was done
      // Look for NID_VALIDATED logs with this applicationId in metadata or NID_RECORD_VERIFICATION_MARKED
      const nidVerificationMarkedLog = await prisma.auditLog.findFirst({
        where: {
          entityType: 'APPLICATION',
          entityId: id,
          action: 'NID_RECORD_VERIFICATION_MARKED',
          actorUserId: reportingEntityId,
        },
        orderBy: { timestamp: 'desc' },
      });

      // Also check for NID_VALIDATED logs
      const nidValidationLogs = await prisma.auditLog.findMany({
        where: {
          actorUserId: reportingEntityId,
          action: 'NID_VALIDATED',
          entityType: 'NID_RECORD',
        },
        orderBy: { timestamp: 'desc' },
      });

      let nidValidated = false;
      if (nidVerificationMarkedLog) {
        nidValidated = true;
      } else {
        // Check if any NID validation log has this applicationId in metadata
        for (const log of nidValidationLogs) {
          if (log.metadataJson) {
            try {
              const metadata = JSON.parse(log.metadataJson);
              if (metadata.applicationId === id) {
                // Check if validation was successful (match: true)
                if (metadata.match === true) {
                  nidValidated = true;
                  break;
                }
              }
            } catch (e) {
              // Ignore parse errors
            }
          }
        }
      }

      if (!nidValidated) {
        return res.status(400).json({ 
          error: 'NID database validation must be completed and successful before forwarding to CKYC Registry' 
        });
      }

      const updated = await prisma.application.update({
        where: { id },
        data: {
          status: 'SENT_TO_REGISTRY',
          updatedAt: new Date(),
        },
      });

      await logAudit({
        actorUserId: reportingEntityId,
        action: 'APPLICATION_FORWARDED',
        entityType: 'APPLICATION',
        entityId: id,
      });

      res.json({
        id: updated.id,
        status: updated.status,
        message: 'Application forwarded to registry',
      });
    } catch (error) {
      console.error('Forward application error:', error);
      res.status(500).json({ error: 'Failed to forward application' });
    }
  }
);

/**
 * GET /api/re/kin/:kin
 * Lookup KYC details by KIN (Reporting Entity only)
 */
router.get(
  '/kin/:kin',
  authenticate,
  requireRole(['REPORTING_ENTITY']),
  async (req, res) => {
    try {
      const { kin } = req.params;
      const reportingEntityId = req.user.id;

      const registryRecord = await prisma.registryRecord.findUnique({
        where: { kin },
        include: {
          customerUser: {
            include: {
              customerProfile: true,
            },
          },
          application: {
            include: {
              reportingEntity: {
                select: {
                  id: true,
                  email: true,
                },
              },
            },
          },
        },
      });

      if (!registryRecord) {
        return res.status(404).json({ error: 'KIN not found' });
      }

      // Verify that the application was verified by this reporting entity
      if (registryRecord.application?.reportingEntityId !== reportingEntityId) {
        return res.status(403).json({ error: 'Access denied. This KIN was not verified by your entity.' });
      }

      let formData = null;
      if (registryRecord.application?.formData) {
        try {
          formData = JSON.parse(registryRecord.application.formData);
        } catch (e) {
          console.error('Error parsing form data:', e);
        }
      }

      await logAudit({
        actorUserId: reportingEntityId,
        action: 'RE_KIN_LOOKUP',
        entityType: 'REGISTRY_RECORD',
        entityId: registryRecord.id,
        metadata: { kin },
      });

      res.json({
        kin: registryRecord.kin,
        status: registryRecord.status,
        verifiedAt: registryRecord.verifiedAt,
        customer: {
          fullName: registryRecord.customerUser.customerProfile?.fullName,
          nidMasked: registryRecord.customerUser.customerProfile?.nidMasked,
          dob: registryRecord.customerUser.customerProfile?.dob,
          address: registryRecord.customerUser.customerProfile?.address,
        },
        application: registryRecord.application ? {
          id: registryRecord.application.id,
          status: registryRecord.application.status,
          formData: formData,
        } : null,
      });
    } catch (error) {
      console.error('KIN lookup error:', error);
      res.status(500).json({ error: 'Failed to lookup KIN' });
    }
  }
);

/**
 * GET /api/re/activity-logs
 * Get all activity logs for the logged-in Reporting Entity
 */
router.get(
  '/activity-logs',
  authenticate,
  requireRole(['REPORTING_ENTITY']),
  async (req, res) => {
    try {
      const reportingEntityId = req.user.id;

      // Get all audit logs performed by this reporting entity
      const logs = await prisma.auditLog.findMany({
        where: {
          actorUserId: reportingEntityId,
          action: {
            in: [
              'APPLICATION_RE_VERIFIED',
              'APPLICATION_FORWARDED',
              'NID_VALIDATED',
              'RE_KIN_LOOKUP',
              'EMAIL_VERIFICATION_MARKED',
              'NID_RECORD_VERIFICATION_MARKED',
            ],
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

      // Format the logs with metadata
      const result = logs.map(log => {
        let metadata = {};
        try {
          if (log.metadataJson) {
            metadata = JSON.parse(log.metadataJson);
          }
        } catch (e) {
          // Ignore parse errors
        }

        // Map action to user-friendly message
        const actionMessages = {
          'APPLICATION_RE_VERIFIED': 'Application Verified',
          'APPLICATION_FORWARDED': 'Application Forwarded to Registry',
          'NID_VALIDATED': 'NID Validated',
          'RE_KIN_LOOKUP': 'KIN Lookup',
          'EMAIL_VERIFICATION_MARKED': 'Email Verification Marked',
          'NID_RECORD_VERIFICATION_MARKED': 'NID Record Verification Marked',
        };

        return {
          id: log.id,
          action: actionMessages[log.action] || log.action,
          actionCode: log.action,
          entityType: log.entityType,
          entityId: log.entityId,
          timestamp: log.timestamp,
          metadata: metadata,
        };
      });

      res.json(result);
    } catch (error) {
      console.error('Get RE activity logs error:', error);
      res.status(500).json({ error: 'Failed to fetch activity logs' });
    }
  }
);

/**
 * POST /api/re/applications/:id/mark-email-verified
 * Mark email verification as completed for KIN-issued application
 */
router.post(
  '/applications/:id/mark-email-verified',
  authenticate,
  requireRole(['REPORTING_ENTITY']),
  async (req, res) => {
    try {
      const { id } = req.params;
      const reportingEntityId = req.user.id;

      const application = await prisma.application.findUnique({
        where: { id },
      });

      if (!application) {
        return res.status(404).json({ error: 'Application not found' });
      }

      if (application.reportingEntityId !== reportingEntityId) {
        return res.status(403).json({ error: 'Access denied' });
      }

      if (application.status !== 'KIN_ISSUED') {
        return res.status(400).json({ error: 'Can only mark verification for KIN-issued applications' });
      }

      // Log the email verification mark (even if already verified via OTP, this is a manual confirmation)
      await logAudit({
        actorUserId: reportingEntityId,
        action: 'EMAIL_VERIFICATION_MARKED',
        entityType: 'APPLICATION',
        entityId: id,
        metadata: { markedAsVerified: true },
      });

      res.json({
        message: 'Email verification marked as completed',
        emailVerified: true,
      });
    } catch (error) {
      console.error('Mark email verified error:', error);
      res.status(500).json({ error: 'Failed to mark email verification' });
    }
  }
);

/**
 * POST /api/re/applications/:id/mark-nid-verified
 * Mark NID Record validation as completed for KIN-issued application
 */
router.post(
  '/applications/:id/mark-nid-verified',
  authenticate,
  requireRole(['REPORTING_ENTITY']),
  async (req, res) => {
    try {
      const { id } = req.params;
      const reportingEntityId = req.user.id;

      const application = await prisma.application.findUnique({
        where: { id },
      });

      if (!application) {
        return res.status(404).json({ error: 'Application not found' });
      }

      if (application.reportingEntityId !== reportingEntityId) {
        return res.status(403).json({ error: 'Access denied' });
      }

      if (application.status !== 'KIN_ISSUED') {
        return res.status(400).json({ error: 'Can only mark verification for KIN-issued applications' });
      }

      // Log the NID verification mark
      await logAudit({
        actorUserId: reportingEntityId,
        action: 'NID_RECORD_VERIFICATION_MARKED',
        entityType: 'APPLICATION',
        entityId: id,
        metadata: { markedAsVerified: true, applicationId: id },
      });

      res.json({
        message: 'NID Record validation marked as completed',
        nidRecordVerified: true,
      });
    } catch (error) {
      console.error('Mark NID verified error:', error);
      res.status(500).json({ error: 'Failed to mark NID record verification' });
    }
  }
);

/**
 * PUT /api/re/applications/:id
 * Update application details by Reporting Entity
 */
router.put(
  '/applications/:id',
  authenticate,
  requireRole(['REPORTING_ENTITY']),
  async (req, res) => {
    try {
      const { id } = req.params;
      const reportingEntityId = req.user.id;
      const { formData } = req.body;

      const application = await prisma.application.findUnique({
        where: { id },
      });

      if (!application) {
        return res.status(404).json({ error: 'Application not found' });
      }

      if (application.reportingEntityId !== reportingEntityId) {
        return res.status(403).json({ error: 'Access denied' });
      }

      // Allow editing when status is SUBMITTED, RE_VERIFIED, or REJECTED (by Registry)
      if (!['SUBMITTED', 'RE_VERIFIED', 'REJECTED'].includes(application.status)) {
        return res.status(400).json({ 
          error: 'Can only edit applications in SUBMITTED, RE_VERIFIED, or REJECTED status' 
        });
      }

      // Prepare update data
      const updateData = {
        updatedAt: new Date(),
      };

      if (formData) {
        updateData.formData = JSON.stringify(formData);
      }

      const updated = await prisma.application.update({
        where: { id },
        data: updateData,
      });

      let parsedFormData = null;
      if (updated.formData) {
        try {
          parsedFormData = JSON.parse(updated.formData);
        } catch (e) {
          console.error('Error parsing form data:', e);
        }
      }

      await logAudit({
        actorUserId: reportingEntityId,
        action: 'APPLICATION_EDITED_BY_RE',
        entityType: 'APPLICATION',
        entityId: id,
        metadata: { editedFields: formData ? Object.keys(formData) : [] },
      });

      res.json({
        id: updated.id,
        status: updated.status,
        formData: parsedFormData,
        updatedAt: updated.updatedAt,
        message: 'Application updated successfully',
      });
    } catch (error) {
      console.error('Update application error:', error);
      res.status(500).json({ error: 'Failed to update application' });
    }
  }
);

/**
 * POST /api/re/applications/:id/reject
 * Reject application by Reporting Entity
 */
router.post(
  '/applications/:id/reject',
  authenticate,
  requireRole(['REPORTING_ENTITY']),
  async (req, res) => {
    try {
      const { id } = req.params;
      const { reason } = req.body;
      const reportingEntityId = req.user.id;

      const application = await prisma.application.findUnique({
        where: { id },
      });

      if (!application) {
        return res.status(404).json({ error: 'Application not found' });
      }

      if (application.reportingEntityId !== reportingEntityId) {
        return res.status(403).json({ error: 'Access denied' });
      }

      // Allow rejecting when status is SUBMITTED or RE_VERIFIED
      if (!['SUBMITTED', 'RE_VERIFIED'].includes(application.status)) {
        return res.status(400).json({ 
          error: 'Can only reject applications in SUBMITTED or RE_VERIFIED status' 
        });
      }

      // Set status to REJECTED_BY_RE so customer can update and reapply
      const updated = await prisma.application.update({
        where: { id },
        data: {
          status: 'REJECTED_BY_RE',
          updatedAt: new Date(),
        },
      });

      await logAudit({
        actorUserId: reportingEntityId,
        action: 'APPLICATION_REJECTED_BY_RE',
        entityType: 'APPLICATION',
        entityId: id,
        metadata: { reason: reason || 'No reason provided' },
      });

      res.json({
        id: updated.id,
        status: updated.status,
        message: 'Application rejected. Customer can update and resubmit.',
      });
    } catch (error) {
      console.error('Reject application error:', error);
      res.status(500).json({ error: 'Failed to reject application' });
    }
  }
);

export default router;
