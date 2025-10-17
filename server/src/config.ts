import 'dotenv/config';

export const env = {
  PORT: parseInt(process.env.PORT || '5055', 10),
  CORS_ORIGIN: process.env.CORS_ORIGIN || 'http://localhost:5173',
  
  // MySQL configuration
  MYSQL_HOST: process.env.MYSQL_HOST || 'localhost',
  MYSQL_PORT: parseInt(process.env.MYSQL_PORT || '3306', 10),
  MYSQL_USER: process.env.MYSQL_USER || 'hirewhirl',
  MYSQL_PASSWORD: process.env.MYSQL_PASSWORD || 'password',
  MYSQL_DATABASE: process.env.MYSQL_DATABASE || 'hirewhirl',
  MYSQL_SSL: (process.env.MYSQL_SSL || 'false').toLowerCase() === 'true',

  APP_URL: process.env.APP_URL || 'http://localhost:5173',
  SERVER_URL: process.env.SERVER_URL || 'http://localhost:5055',

  OPENAI_API_KEY: process.env.OPENAI_API_KEY || '',
  // Default to a widely available model; override with OPENAI_MODEL (e.g., 'gpt-5') if you have access.
  OPENAI_MODEL: process.env.OPENAI_MODEL || 'gpt-4o',

  TAVILY_API_KEY: process.env.TAVILY_API_KEY || '',
  SERPAPI_API_KEY: process.env.SERPAPI_API_KEY || '',

  TWITTERAPI_IO_API_KEY: process.env.TWITTERAPI_IO_API_KEY || '',

  GOOGLE_CLIENT_ID: process.env.GOOGLE_CLIENT_ID || '',
  GOOGLE_CLIENT_SECRET: process.env.GOOGLE_CLIENT_SECRET || '',
  GOOGLE_REDIRECT_URI:
    process.env.GOOGLE_REDIRECT_URI || 'http://localhost:5055/auth/google/callback',
};

export const cookies = {
  sessionName: 'hw_session',
  secure: process.env.NODE_ENV === 'production',
  sameSite: 'lax' as const,
  domain: process.env.COOKIE_DOMAIN || undefined as string | undefined,
};
