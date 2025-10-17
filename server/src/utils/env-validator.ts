/**
 * Environment variable validation
 * Ensures all required environment variables are present and valid
 */

interface EnvConfig {
  PORT: number;
  CORS_ORIGIN: string;
  MYSQL_HOST: string;
  MYSQL_PORT: number;
  MYSQL_USER: string;
  MYSQL_PASSWORD: string;
  MYSQL_DATABASE: string;
  MYSQL_SSL: boolean;
  APP_URL: string;
  SERVER_URL: string;
  OPENAI_API_KEY: string;
  OPENAI_MODEL: string;
  GOOGLE_CLIENT_ID: string;
  GOOGLE_CLIENT_SECRET: string;
  GOOGLE_REDIRECT_URI: string;
  // Optional
  TAVILY_API_KEY?: string;
  SERPAPI_API_KEY?: string;
  TWITTERAPI_IO_API_KEY?: string;
  NODE_ENV?: string;
  LOG_LEVEL?: string;
}

const required = [
  'MYSQL_HOST',
  'MYSQL_USER',
  'MYSQL_PASSWORD',
  'MYSQL_DATABASE',
  'OPENAI_API_KEY',
  'GOOGLE_CLIENT_ID',
  'GOOGLE_CLIENT_SECRET',
];

const optional = [
  'PORT',
  'CORS_ORIGIN',
  'MYSQL_PORT',
  'MYSQL_SSL',
  'APP_URL',
  'SERVER_URL',
  'OPENAI_MODEL',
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
  if (process.env.MYSQL_PORT && isNaN(parseInt(process.env.MYSQL_PORT))) {
    invalid.push('MYSQL_PORT must be a number');
  }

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
  console.log(`  - Database: ${process.env.MYSQL_DATABASE}`);
  console.log(`  - OpenAI Model: ${process.env.OPENAI_MODEL || 'gpt-4o'}`);
}

export function getEnv(): EnvConfig {
  return {
    PORT: parseInt(process.env.PORT || '5055', 10),
    CORS_ORIGIN: process.env.CORS_ORIGIN || 'http://localhost:5173',
    MYSQL_HOST: process.env.MYSQL_HOST!,
    MYSQL_PORT: parseInt(process.env.MYSQL_PORT || '3306', 10),
    MYSQL_USER: process.env.MYSQL_USER!,
    MYSQL_PASSWORD: process.env.MYSQL_PASSWORD!,
    MYSQL_DATABASE: process.env.MYSQL_DATABASE!,
    MYSQL_SSL: (process.env.MYSQL_SSL || 'false').toLowerCase() === 'true',
    APP_URL: process.env.APP_URL || 'http://localhost:5173',
    SERVER_URL: process.env.SERVER_URL || 'http://localhost:5055',
    OPENAI_API_KEY: process.env.OPENAI_API_KEY!,
    OPENAI_MODEL: process.env.OPENAI_MODEL || 'gpt-4o',
    GOOGLE_CLIENT_ID: process.env.GOOGLE_CLIENT_ID!,
    GOOGLE_CLIENT_SECRET: process.env.GOOGLE_CLIENT_SECRET!,
    GOOGLE_REDIRECT_URI: process.env.GOOGLE_REDIRECT_URI || 'http://localhost:5055/auth/google/callback',
    TAVILY_API_KEY: process.env.TAVILY_API_KEY,
    SERPAPI_API_KEY: process.env.SERPAPI_API_KEY,
    TWITTERAPI_IO_API_KEY: process.env.TWITTERAPI_IO_API_KEY,
    NODE_ENV: process.env.NODE_ENV,
    LOG_LEVEL: process.env.LOG_LEVEL,
  };
}

