import { z } from 'zod';

/**
 * Validation middleware factory
 */
export function validate(schema) {
  return (req, res, next) => {
    try {
      schema.parse({
        body: req.body,
        query: req.query,
        params: req.params,
      });
      next();
    } catch (error) {
      if (error instanceof z.ZodError) {
        return res.status(400).json({
          error: 'Validation error',
          details: error.errors,
        });
      }
      next(error);
    }
  };
}

// Common validation schemas
export const schemas = {
  register: z.object({
    body: z.object({
      email: z.string().email(),
      password: z.string().min(8),
    }),
  }),

  verifyOtp: z.object({
    body: z.object({
      email: z.string().email(),
      code: z.string().length(6),
      password: z.string().min(8),
      fullName: z.string().min(2).max(100).optional(),
    }),
  }),

  login: z.object({
    body: z.object({
      email: z.string().email(),
      password: z.string().min(1),
    }),
  }),

  createApplication: z.object({
    body: z.object({
      fullName: z.string().min(1),
      dob: z.string(),
      phone: z.string().min(1),
      address: z.string().min(1),
      nid: z.string().min(1),
    }),
  }),

  submitApplication: z.object({
    params: z.object({
      id: z.string(),
    }),
  }),

  verifyOtpRe: z.object({
    body: z.object({
      applicationId: z.string(),
      otp: z.string().length(6),
    }),
  }),

  forwardApplication: z.object({
    params: z.object({
      id: z.string(),
    }),
  }),

  approveApplication: z.object({
    params: z.object({
      appId: z.string(),
    }),
  }),

  rejectApplication: z.object({
    params: z.object({
      appId: z.string(),
    }),
    body: z.object({
      reason: z.string().optional(),
    }),
  }),

  verifyKin: z.object({
    body: z.object({
      kin: z.string().min(1),
    }),
  }),

  sendBfiSaveKycOtp: z.object({
    body: z.object({
      kin: z.string().min(1),
    }),
  }),

  saveBfiKyc: z.object({
    body: z.object({
      kin: z.string().min(1),
      otp: z.string().length(6),
      kycData: z.any(),
    }),
  }),

  createNidRecord: z.object({
    body: z.object({
      nid: z.string().min(1),
      name: z.string().min(1),
      dob: z.string().min(1),
      email: z.string().email(),
      contactNumber: z.string().regex(/^[0-9]{10}$/, 'Contact number must be 10 digits'),
    }),
  }),

  validateNid: z.object({
    body: z.object({
      nid: z.string().min(1),
      name: z.string().min(1),
      dob: z.string().min(1),
      email: z.string().email(),
      contactNumber: z.string().regex(/^[0-9]{10}$/, 'Contact number must be 10 digits'),
      applicationId: z.string().optional(), // Optional: for tracking which application this validation is for
    }),
  }),

  updateNidRecord: z.object({
    params: z.object({
      id: z.string().min(1),
    }),
    body: z.object({
      name: z.string().min(1),
      dob: z.string().min(1),
      email: z.string().email(),
      contactNumber: z.string().regex(/^[0-9]{10}$/, 'Contact number must be 10 digits'),
    }),
  }),

  deleteNidRecord: z.object({
    params: z.object({
      id: z.string().min(1),
    }),
  }),

  redeemKin: z.object({
    query: z.object({
      token: z.string().min(1),
    }),
  }),

  blockUser: z.object({
    params: z.object({
      id: z.string().min(1),
    }),
    body: z.object({
      remarks: z.string().min(1, 'Remarks are required'),
    }),
  }),

  unblockUser: z.object({
    params: z.object({
      id: z.string().min(1),
    }),
    body: z.object({
      remarks: z.string().min(1, 'Remarks are required for unblocking'),
    }),
  }),
};
