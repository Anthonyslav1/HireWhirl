/**
 * Environment variable validation
 * Ensures all required environment variables are present and valid
 */

interface EnvConfig {
  PORT: number;
  CORS_ORIGIN: string;
  MONGODB_URI: string;
  APP_URL: string;
  SERVER_URL: string;
  GEMINI_API_KEY: string;
  GEMINI_MODEL: string;
  GOOGLE_CLIENT_ID: string;
  GOOGLE_CLIENT_SECRET: string;
  GOOGLE_REDIRECT_URI: string;
  // Optional
  TAVILY_API_KEY?: string;
  BRAVE_API_KEY?: string;
  SERPAPI_API_KEY?: string;
  TWITTERAPI_IO_API_KEY?: string;
  NODE_ENV?: string;
  LOG_LEVEL?: string;
}

const required = [
  'MONGODB_URI',
  'GEMINI_API_KEY',
  'GOOGLE_CLIENT_ID',
  'GOOGLE_CLIENT_SECRET',
];

const optional = [
  'PORT',
  'CORS_ORIGIN',
  'APP_URL',
  'SERVER_URL',
  'GEMINI_MODEL',
  'GOOGLE_REDIRECT_URI',
  'TAVILY_API_KEY',
  'SERPAPI_API_KEY',
  'TWITTERAPI_IO_API_KEY',
  'NODE_ENV',
  'LOG_LEVEL',
  'COOKIE_DOMAIN',
];

/**
 * Logs the status of all environment variables
 * Shows which required and optional vars are available
 */
export function logEnvStatus(): void {
  console.log('\n📋 Environment Variables Status:');
  console.log('================================');

  console.log('\n🔐 Required Variables:');
  for (const key of required) {
    const value = process.env[key];
    const status = value ? '✅' : '❌';
    const preview = value ? maskSensitiveValue(key, value) : '(not set)';
    console.log(`  ${status} ${key}: ${preview}`);
  }

  console.log('\n📦 Optional Variables:');
  for (const key of optional) {
    const value = process.env[key];
    const status = value ? '✅' : '⚪';
    const preview = value ? maskSensitiveValue(key, value) : '(not set)';
    console.log(`  ${status} ${key}: ${preview}`);
  }

  console.log('\n🌍 Runtime Info:');
  console.log(`  - Platform: ${process.env.VERCEL ? 'Vercel' : process.env.AWS_LAMBDA_FUNCTION_NAME ? 'AWS Lambda' : 'Standard'}`);
  console.log(`  - Node Version: ${process.version}`);
  console.log(`  - Environment: ${process.env.NODE_ENV || 'development'}`);
  console.log('================================\n');
}

/**
 * Masks sensitive values for logging
 */
function maskSensitiveValue(key: string, value: string): string {
  const sensitiveKeys = ['SECRET', 'KEY', 'PASSWORD', 'TOKEN', 'URI'];
  const isSensitive = sensitiveKeys.some(s => key.toUpperCase().includes(s));

  if (isSensitive && value.length > 8) {
    return `${value.substring(0, 4)}...${value.substring(value.length - 4)} (${value.length} chars)`;
  }

  if (value.length > 50) {
    return `${value.substring(0, 30)}... (${value.length} chars)`;
  }

  return value;
}

export interface ValidationResult {
  valid: boolean;
  missing: string[];
  invalid: string[];
  error?: string;
}

export function validateEnv(): ValidationResult {
  const missing: string[] = [];
  const invalid: string[] = [];
  const isServerless = !!process.env.VERCEL || !!process.env.AWS_LAMBDA_FUNCTION_NAME;

  // Check required variables
  for (const key of required) {
    if (!process.env[key]) {
      missing.push(key);
    }
  }

  // Validate formats
  if (process.env.PORT && isNaN(parseInt(process.env.PORT))) {
    invalid.push('PORT must be a number');
  }

  // Validate URLs
  const urlFields = ['APP_URL', 'SERVER_URL', 'GOOGLE_REDIRECT_URI'];
  for (const field of urlFields) {
    if (process.env[field]) {
      try {
        new URL(process.env[field]!);
      } catch {
        invalid.push(`${field} must be a valid URL`);
      }
    }
  }

  // Validate CORS origins
  if (process.env.CORS_ORIGIN) {
    const origins = process.env.CORS_ORIGIN.split(',');
    for (const origin of origins) {
      const trimmed = origin.trim();
      if (trimmed && !trimmed.startsWith('http://') && !trimmed.startsWith('https://')) {
        invalid.push(`CORS_ORIGIN must contain valid URLs (http:// or https://)`);
        break;
      }
    }
  }

  const valid = missing.length === 0 && invalid.length === 0;
  const errorMessages: string[] = [];

  if (missing.length > 0) {
    errorMessages.push(`Missing required environment variables:\n${missing.map(k => `  - ${k}`).join('\n')}`);
  }
  if (invalid.length > 0) {
    errorMessages.push(`Invalid environment variable values:\n${invalid.map(msg => `  - ${msg}`).join('\n')}`);
  }

  const result: ValidationResult = {
    valid,
    missing,
    invalid,
    error: errorMessages.length > 0 ? errorMessages.join('\n\n') : undefined
  };

  // Log status
  logEnvStatus();

  // In non-serverless mode, throw if invalid
  if (!valid && !isServerless) {
    throw new Error(result.error);
  }

  // In serverless mode, just return the result (don't throw)
  if (!valid) {
    console.error('❌ Environment validation failed:');
    console.error(result.error);
  }

  return result;
}

export function getEnv(): EnvConfig {
  return {
    PORT: parseInt(process.env.PORT || '5055', 10),
    CORS_ORIGIN: process.env.CORS_ORIGIN || 'http://localhost:5173',
    MONGODB_URI: process.env.MONGODB_URI!,
    APP_URL: process.env.APP_URL || 'http://localhost:5173',
    SERVER_URL: process.env.SERVER_URL || 'http://localhost:5055',
    GEMINI_API_KEY: process.env.GEMINI_API_KEY!,
    GEMINI_MODEL: process.env.GEMINI_MODEL || 'gemini-2.0-flash-exp',
    GOOGLE_CLIENT_ID: process.env.GOOGLE_CLIENT_ID!,
    GOOGLE_CLIENT_SECRET: process.env.GOOGLE_CLIENT_SECRET!,
    GOOGLE_REDIRECT_URI: process.env.GOOGLE_REDIRECT_URI || 'http://localhost:5055/auth/google/callback',
    TAVILY_API_KEY: process.env.TAVILY_API_KEY,
    BRAVE_API_KEY: process.env.BRAVE_API_KEY,
    SERPAPI_API_KEY: process.env.SERPAPI_API_KEY,
    TWITTERAPI_IO_API_KEY: process.env.TWITTERAPI_IO_API_KEY,
    NODE_ENV: process.env.NODE_ENV,
    LOG_LEVEL: process.env.LOG_LEVEL,
  };
}

