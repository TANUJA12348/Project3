import rateLimit from 'express-rate-limit';

export function createRateLimiters() {
  const isTest = process.env.NODE_ENV === 'test';

  const reportLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    max: isTest ? 200 : 12,
    standardHeaders: true,
    legacyHeaders: false,
    message: { error: 'Too many hazard reports submitted from this client. Please wait before trying again.' }
  });

  const loginLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    max: isTest ? 200 : 15,
    standardHeaders: true,
    legacyHeaders: false,
    message: { error: 'Too many sign-in attempts. Please wait a few minutes and try again.' }
  });

  const apiLimiter = rateLimit({
    windowMs: 1 * 60 * 1000,
    max: isTest ? 1000 : 180,
    standardHeaders: true,
    legacyHeaders: false,
    message: { error: 'Request rate limit exceeded. Please try again shortly.' }
  });

  return { reportLimiter, loginLimiter, apiLimiter };
}
