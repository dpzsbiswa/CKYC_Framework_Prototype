import { describe, test, expect } from '@jest/globals';
import { requireRole } from '../src/middleware/auth.js';

describe('RBAC middleware', () => {
  test('requireRole should be a function', () => {
    expect(typeof requireRole).toBe('function');
  });

  test('requireRole should return a middleware function', () => {
    const middleware = requireRole(['CUSTOMER']);
    expect(typeof middleware).toBe('function');
    expect(middleware.length).toBe(3); // Express middleware signature
  });

  // Note: Full integration tests would require setting up Express app
  // and testing with supertest, which is more complex
  // This is a basic unit test to ensure the function exists and has correct signature
});
