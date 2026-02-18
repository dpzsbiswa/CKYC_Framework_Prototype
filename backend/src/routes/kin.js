import express from 'express';
import { redeemKinToken } from '../utils/kin.js';
import { validate, schemas } from '../middleware/validation.js';

const router = express.Router();

/**
 * GET /api/kin/redeem
 * Redeem one-time KIN token
 */
router.get(
  '/redeem',
  validate(schemas.redeemKin),
  async (req, res) => {
    try {
      const { token } = req.query;

      const result = await redeemKinToken(token);

      if (!result.valid) {
        return res.status(400).json({ error: result.reason });
      }

      res.json({
        kin: result.kin,
        message: 'KIN retrieved successfully',
      });
    } catch (error) {
      console.error('Redeem KIN error:', error);
      res.status(500).json({ error: 'Failed to redeem KIN' });
    }
  }
);

export default router;
