import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import cookieParser from 'cookie-parser';
import compression from 'compression';
import mongoSanitize from 'express-mongo-sanitize';
import hpp from 'hpp';
import path from 'path';
import os from 'os';

import { env } from './config';
import { initDb } from './db';
import { validateEnv } from './utils/env-validator';

// Middleware
import { requestLogger } from './middleware/logger';
import {
  apiLimiter,
  speedLimiter,
  sanitizeInput,
  preventParameterPollution,
  errorHandler,
} from './middleware/security';

// Routes
import authRouter from './routes/auth';
import cvRouter from './routes/cv';
import jobsRouter from './routes/jobs';
import applyRouter from './routes/apply';
import userRouter from './routes/user';
import draftsRouter from './routes/drafts';

const app = express();

// Store validation result (for serverless debugging via /env-check)
import type { ValidationResult } from './utils/env-validator';
let envValidationResult: ValidationResult | null = null;

// Validate environment variables on startup
try {
  envValidationResult = validateEnv();
} catch (error: any) {
  // This only happens in non-serverless mode
  console.error('❌ Environment validation failed:');
  console.error(error.message);
  process.exit(1);
}

// Export for use in routes
export { envValidationResult };

// Trust proxy - required for rate limiting behind reverse proxy
// Security Fix: Explicitly trust only local networks to prevent IP spoofing via X-Forwarded-For
app.set('trust proxy', ['loopback', 'linklocal', 'uniquelocal']);

// Security headers
app.use(helmet({
  contentSecurityPolicy: {
    directives: {
      defaultSrc: ["'self'"],
      styleSrc: ["'self'", "'unsafe-inline'"],
      scriptSrc: ["'self'"],
      imgSrc: ["'self'", 'data:', 'https:'],
      connectSrc: ["'self'"],
      fontSrc: ["'self'"],
      objectSrc: ["'none'"],
      mediaSrc: ["'self'"],
      frameSrc: ["'none'"],
    },
  },
  crossOriginEmbedderPolicy: false,
  crossOriginResourcePolicy: { policy: 'cross-origin' },
}));

// Compression for better performance
app.use(compression());

// Request logging
if (process.env.NODE_ENV !== 'test') {
  app.use(requestLogger);
}

// Body parsing with size limits
app.use(express.json({ limit: '1mb' })); // Reduced from 10mb for security
app.use(express.urlencoded({ extended: true, limit: '1mb' }));
app.use(cookieParser());

// CORS configuration
const corsOrigins = env.CORS_ORIGIN.split(',').map((o) => o.trim()).filter(Boolean);
app.use(
  cors({
    origin: (origin, callback) => {
      // Allow requests with no origin (mobile apps, Postman, etc.)
      if (!origin) return callback(null, true);

      if (corsOrigins.includes(origin) || corsOrigins.includes('*')) {
        callback(null, true);
      } else {
        callback(new Error('Not allowed by CORS'));
      }
    },
    credentials: true,
    methods: ['GET', 'POST', 'PUT', 'DELETE', 'PATCH', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization', 'X-Requested-With'],
    exposedHeaders: ['X-RateLimit-Limit', 'X-RateLimit-Remaining', 'X-RateLimit-Reset'],
    maxAge: 86400, // 24 hours
  })
);

// Data sanitization against NoSQL injection
app.use(mongoSanitize());

// Prevent HTTP Parameter Pollution
app.use(hpp({
  whitelist: ['sources', 'synonymsTerms'], // Allow these params to be arrays
}));

// Custom sanitization
app.use(sanitizeInput);
app.use(preventParameterPollution);

// Rate limiting (applied to all routes)
if (process.env.NODE_ENV === 'production') {
  app.use(apiLimiter);
  app.use(speedLimiter);
}

// Health
app.get('/health', (_req, res) => res.json({ ok: true }));

// Environment check endpoint for debugging
app.get('/env-check', (_req, res) => {
  const requiredVars = ['MONGODB_URI', 'GEMINI_API_KEY', 'GOOGLE_CLIENT_ID', 'GOOGLE_CLIENT_SECRET'];
  const optionalVars = ['PORT', 'CORS_ORIGIN', 'APP_URL', 'SERVER_URL', 'GEMINI_MODEL',
    'GOOGLE_REDIRECT_URI', 'TAVILY_API_KEY', 'SERPAPI_API_KEY', 'TWITTERAPI_IO_API_KEY', 'NODE_ENV'];

  const checkVar = (key: string) => ({
    key,
    available: !!process.env[key],
    length: process.env[key]?.length || 0
  });

  res.json({
    status: envValidationResult?.valid ? 'ok' : 'env_validation_failed',
    validationResult: envValidationResult,
    platform: process.env.VERCEL ? 'Vercel' : process.env.AWS_LAMBDA_FUNCTION_NAME ? 'AWS Lambda' : 'Standard',
    nodeVersion: process.version,
    environment: process.env.NODE_ENV || 'development',
    required: requiredVars.map(checkVar),
    optional: optionalVars.map(checkVar)
  });
});

// Static for uploaded CVs (dev and serverless tmp)
// REMOVED: Unsafe public access to uploads. Files are served via authenticated routes.
// const isServerless = !!process.env.VERCEL || !!process.env.AWS_LAMBDA_FUNCTION_NAME || process.env.SERVERLESS === '1';
// const uploadsDir = isServerless ? path.join(os.tmpdir(), 'uploads') : path.join(process.cwd(), 'uploads');
// app.use('/uploads', express.static(uploadsDir));

// API Routes
app.use('/auth', authRouter);
app.use('/cv', cvRouter);
app.use('/jobs', jobsRouter);
app.use('/apply', applyRouter);
app.use('/user', userRouter);
app.use('/drafts', draftsRouter);

// 404 handler
app.use((req, res) => {
  res.status(404).json({
    error: 'Not found',
    message: `Route ${req.method} ${req.path} not found`,
  });
});

// Global error handler (must be last)
app.use(errorHandler);

let initPromise: Promise<void> | null = null;
export async function ensureInit() {
  if (!initPromise) {
    initPromise = initDb();
  }
  return initPromise;
}

export default app;
