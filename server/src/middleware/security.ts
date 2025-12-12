import rateLimit from 'express-rate-limit';
import slowDown from 'express-slow-down';
import { Request, Response, NextFunction } from 'express';
import { body, validationResult, ValidationChain } from 'express-validator';
import validator from 'validator';

// Rate limiting for general API requests
export const apiLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 100, // Limit each IP to 100 requests per windowMs
  message: 'Too many requests from this IP, please try again later.',
  standardHeaders: true,
  legacyHeaders: false,
  // Skip successful requests from counting against the limit
  skipSuccessfulRequests: false,
  // Skip failed requests
  skipFailedRequests: false,
});

// Strict rate limiting for authentication endpoints
export const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 5, // Limit each IP to 5 login requests per windowMs
  message: 'Too many login attempts from this IP, please try again after 15 minutes.',
  standardHeaders: true,
  legacyHeaders: false,
});

// Rate limiting for file uploads
export const uploadLimiter = rateLimit({
  windowMs: 60 * 60 * 1000, // 1 hour
  max: 10, // Limit each IP to 10 uploads per hour
  message: 'Too many file uploads, please try again later.',
  standardHeaders: true,
  legacyHeaders: false,
});

// Rate limiting for AI-powered endpoints (more expensive)
export const aiLimiter = rateLimit({
  windowMs: 60 * 60 * 1000, // 1 hour
  max: 20, // Limit to 20 AI requests per hour
  message: 'AI request limit exceeded, please try again later.',
  standardHeaders: true,
  legacyHeaders: false,
});

// Slow down repeated requests
export const speedLimiter = slowDown({
  windowMs: 15 * 60 * 1000, // 15 minutes
  delayAfter: 50, // Allow 50 requests per 15 minutes at full speed
  delayMs: () => 500, // Add 500ms delay per request above delayAfter
  maxDelayMs: 20000, // Maximum delay of 20 seconds
});

// Input validation middleware factory
export const validate = (validations: ValidationChain[]) => {
  return async (req: Request, res: Response, next: NextFunction) => {
    // Run all validations
    await Promise.all(validations.map(validation => validation.run(req)));

    const errors = validationResult(req);
    if (errors.isEmpty()) {
      return next();
    }

    // Return validation errors
    res.status(400).json({
      error: 'Validation failed',
      details: errors.array().map(err => ({
        field: err.type === 'field' ? err.path : 'unknown',
        message: err.msg,
      })),
    });
  };
};

// Common validation rules
export const validations = {
  email: body('email')
    .trim()
    .isEmail()
    .normalizeEmail()
    .withMessage('Invalid email address'),

  jobPostId: body('job_post_id')
    .optional()
    .trim()
    .isUUID()
    .withMessage('Invalid job post ID'),

  style: body('style')
    .optional()
    .trim()
    .isIn(['formal', 'friendly', 'concise', 'enthusiastic'])
    .withMessage('Invalid style option'),

  query: body('query')
    .trim()
    .notEmpty()
    .withMessage('Query is required')
    .isLength({ min: 3, max: 500 })
    .withMessage('Query must be between 3 and 500 characters'),

  sources: body('sources')
    .optional()
    .isArray()
    .withMessage('Sources must be an array')
    .custom((value) => {
      const validSources = ['web', 'linkedin', 'twitter'];
      return Array.isArray(value) && value.every(s => validSources.includes(s));
    })
    .withMessage('Invalid source type'),

  toEmail: body('toEmail')
    .optional()
    .trim()
    .isEmail()
    .normalizeEmail()
    .withMessage('Invalid recipient email'),
};

// Sanitize user input to prevent XSS and injection attacks
export const sanitizeInput = (req: Request, res: Response, next: NextFunction) => {
  // Remove any potentially dangerous characters from string inputs
  const sanitize = (obj: any): any => {
    if (typeof obj === 'string') {
      // Security Fix: Escape HTML entities to prevent XSS (OWASP Recommendation)
      // Removes null bytes and escapes <, >, &, ', "
      return validator.escape(obj.replace(/\0/g, ''));
    }
    if (Array.isArray(obj)) {
      return obj.map(sanitize);
    }
    if (obj && typeof obj === 'object') {
      const sanitized: any = {};
      for (const key in obj) {
        if (Object.prototype.hasOwnProperty.call(obj, key)) {
          sanitized[key] = sanitize(obj[key]);
        }
      }
      return sanitized;
    }
    return obj;
  };

  if (req.body) {
    req.body = sanitize(req.body);
  }
  if (req.query) {
    req.query = sanitize(req.query);
  }
  if (req.params) {
    req.params = sanitize(req.params);
  }

  next();
};

// Prevent parameter pollution
export const preventParameterPollution = (req: Request, res: Response, next: NextFunction) => {
  // Ensure query parameters are not arrays unless expected
  const safeParams = ['sources', 'synonymsTerms'];

  for (const key in req.query) {
    if (Array.isArray(req.query[key]) && !safeParams.includes(key)) {
      req.query[key] = (req.query[key] as string[])[0];
    }
  }

  next();
};

// Validate file uploads
export const validateFileUpload = (req: Request, res: Response, next: NextFunction) => {
  if (!req.file) {
    return next();
  }

  const file = req.file;
  const allowedMimeTypes = [
    'application/pdf',
    'application/msword',
    'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    'text/plain',
  ];

  const allowedExtensions = ['.pdf', '.doc', '.docx', '.txt'];
  const fileExtension = file.originalname.toLowerCase().slice(file.originalname.lastIndexOf('.'));

  // Security Fix: Strict MIME-Exteions Mapping
  const mimeToExt: Record<string, string[]> = {
    'application/pdf': ['.pdf'],
    'application/msword': ['.doc'],
    'application/vnd.openxmlformats-officedocument.wordprocessingml.document': ['.docx'],
    'text/plain': ['.txt'],
  };

  // Check mime type presence
  if (!allowedMimeTypes.includes(file.mimetype)) {
    return res.status(400).json({
      error: 'Invalid file type. Only PDF, DOC, DOCX, and TXT files are allowed.',
    });
  }

  // Check extension presence
  if (!allowedExtensions.includes(fileExtension)) {
    return res.status(400).json({
      error: 'Invalid file extension. Only .pdf, .doc, .docx, and .txt files are allowed.',
    });
  }

  // Strict Mismatch Check (prevent 'test.pdf' with 'text/plain')
  if (!mimeToExt[file.mimetype] || !mimeToExt[file.mimetype].includes(fileExtension)) {
    return res.status(400).json({
      error: 'File type mismatch. The file extension does not match its content type.',
    });
  }

  // Check file size (max 5MB)
  const maxSize = 5 * 1024 * 1024; // 5MB
  if (file.size > maxSize) {
    return res.status(400).json({
      error: 'File too large. Maximum size is 5MB.',
    });
  }

  // Check for double extensions (e.g., file.pdf.exe)
  // Security Fix: Prevent double extension tricks
  const nameParts = file.originalname.split('.');
  if (nameParts.length > 2) {
    return res.status(400).json({
      error: 'Invalid file name. Multiple extensions are not allowed.',
    });
  }

  // TODO: Add magic byte verification using 'file-type' library for robust security

  next();
};

// Error handler that doesn't leak sensitive information
export const errorHandler = (err: any, req: Request, res: Response, next: NextFunction) => {
  // Log error for debugging (in production, use proper logging service)
  console.error('Error:', {
    message: err.message,
    stack: process.env.NODE_ENV === 'development' ? err.stack : undefined,
    url: req.url,
    method: req.method,
    ip: req.ip,
  });

  // Don't leak error details in production
  const statusCode = err.status || err.statusCode || 500;
  const message = process.env.NODE_ENV === 'production'
    ? 'An error occurred processing your request'
    : err.message || 'Internal server error';

  res.status(statusCode).json({
    error: message,
    ...(process.env.NODE_ENV === 'development' && { stack: err.stack }),
  });
};

// Async handler wrapper to catch errors
export const asyncHandler = (fn: Function) => {
  return (req: Request, res: Response, next: NextFunction) => {
    Promise.resolve(fn(req, res, next)).catch(next);
  };
};

