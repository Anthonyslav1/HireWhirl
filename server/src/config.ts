import 'dotenv/config';

export const env = {
  PORT: parseInt(process.env.PORT || '5055', 10),
  CORS_ORIGIN: process.env.CORS_ORIGIN || 'http://localhost:5173',
  
  // MongoDB configuration
  MONGODB_URI: process.env.MONGODB_URI || 'mongodb://localhost:27017/hirewhirl',

  APP_URL: process.env.APP_URL || 'http://localhost:5173',
  SERVER_URL: process.env.SERVER_URL || 'http://localhost:5055',

  GEMINI_API_KEY: process.env.GEMINI_API_KEY || '',
  // Default to the latest experimental model; override with GEMINI_MODEL if needed.
  GEMINI_MODEL: process.env.GEMINI_MODEL || 'gemini-2.0-flash-exp',

  TAVILY_API_KEY: process.env.TAVILY_API_KEY || '',
  BRAVE_API_KEY: process.env.BRAVE_API_KEY || '',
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
