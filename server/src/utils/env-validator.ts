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

export function validateEnv(): void {
  const missing: string[] = [];
  const invalid: string[] = [];

  // Check required variables
  for (const key of required) {
    if (!process.env[key]) {
      missing.push(key);
    }
  }

  if (missing.length > 0) {
    throw new Error(
      `Missing required environment variables:\n${missing.map(k => `  - ${k}`).join('\n')}\n\n` +
      `Please create a .env file in the server directory with these variables.`
    );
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

  // Validate email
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

  if (invalid.length > 0) {
    throw new Error(
      `Invalid environment variable values:\n${invalid.map(msg => `  - ${msg}`).join('\n')}`
    );
  }

  // Log configuration (hide sensitive data)
  console.log('✓ Environment variables validated successfully');
  console.log(`  - Environment: ${process.env.NODE_ENV || 'development'}`);
  console.log(`  - Port: ${process.env.PORT || '5055'}`);
  console.log(`  - Database: ${process.env.MONGODB_URI}`);
  console.log(`  - Gemini Model: ${process.env.GEMINI_MODEL || 'gemini-2.0-flash-exp'}`);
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

