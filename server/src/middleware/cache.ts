import { Request, Response, NextFunction } from 'express';

// Simple in-memory cache (for production, use Redis)
interface CacheEntry {
  data: any;
  timestamp: number;
}

class Cache {
  private cache: Map<string, CacheEntry> = new Map();
  private readonly defaultTTL = 5 * 60 * 1000; // 5 minutes

  set(key: string, data: any, ttl: number = this.defaultTTL): void {
    this.cache.set(key, {
      data,
      timestamp: Date.now() + ttl,
    });
  }

  get(key: string): any | null {
    const entry = this.cache.get(key);
    if (!entry) return null;

    // Check if expired
    if (Date.now() > entry.timestamp) {
      this.cache.delete(key);
      return null;
    }

    return entry.data;
  }

  delete(key: string): void {
    this.cache.delete(key);
  }

  clear(): void {
    this.cache.clear();
  }

  // Clean up expired entries periodically
  cleanup(): void {
    const now = Date.now();
    for (const [key, entry] of this.cache.entries()) {
      if (now > entry.timestamp) {
        this.cache.delete(key);
      }
    }
  }
}

export const cache = new Cache();

// Clean up cache every 10 minutes
setInterval(() => cache.cleanup(), 10 * 60 * 1000);

// Cache middleware for GET requests
export const cacheMiddleware = (ttl: number = 5 * 60 * 1000) => {
  return (req: Request, res: Response, next: NextFunction) => {
    // Only cache GET requests
    if (req.method !== 'GET') {
      return next();
    }

    // Generate cache key from URL and user
    const userId = (req as any).userId || 'anonymous';
    const cacheKey = `${userId}:${req.originalUrl}`;

    // Check if cached
    const cachedData = cache.get(cacheKey);
    if (cachedData) {
      return res.json(cachedData);
    }

    // Store original send function
    const originalSend = res.json.bind(res);

    // Override send to cache response
    res.json = function(data: any) {
      cache.set(cacheKey, data, ttl);
      return originalSend(data);
    };

    next();
  };
};

// Invalidate cache for a user
export const invalidateUserCache = (userId: string): void => {
  // Simple implementation - in production, use a more sophisticated approach
  for (const key of Array.from(cache['cache'].keys())) {
    if (key.startsWith(`${userId}:`)) {
      cache.delete(key);
    }
  }
};

