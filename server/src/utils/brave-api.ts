import axios from 'axios';
import { env } from '../config';

// Rate limiting for Brave API calls
let lastBraveCall = 0;
const BRAVE_RATE_LIMIT_MS = 1000; // 1 second between calls

/**
 * Make a Brave Search API request with retry logic and rate limiting
 */
export async function makeBraveRequest(query: string, retries = 3): Promise<any> {
  if (!env.BRAVE_API_KEY) {
    console.warn('Brave API key not configured');
    return { web: { results: [] } };
  }

  // Rate limiting
  const now = Date.now();
  const timeSinceLastCall = now - lastBraveCall;
  if (timeSinceLastCall < BRAVE_RATE_LIMIT_MS) {
    await new Promise(resolve => setTimeout(resolve, BRAVE_RATE_LIMIT_MS - timeSinceLastCall));
  }
  lastBraveCall = Date.now();

  for (let attempt = 1; attempt <= retries; attempt++) {
    try {
      const response = await axios.get('https://api.search.brave.com/res/v1/web/search', {
        headers: {
          'X-Subscription-Token': env.BRAVE_API_KEY,
          'Accept': 'application/json',
        },
        params: {
          q: query,
          count: 10, // Maximum results per request
          offset: 0,
          mkt: 'en-US',
          safeSearch: 'moderate',
        },
      });

      return response.data;
    } catch (error: any) {
      const isRateLimitError = error.response?.status === 429 || 
                              error.response?.status === 403 ||
                              error.code === 'ERR_BAD_REQUEST';
      
      if (isRateLimitError && attempt < retries) {
        // Exponential backoff: wait 2^attempt seconds
        const delay = Math.pow(2, attempt) * 1000;
        console.warn(`Brave API rate limited, retrying in ${delay}ms (attempt ${attempt}/${retries})`);
        await new Promise(resolve => setTimeout(resolve, delay));
        continue;
      }
      
      // If it's a rate limit error on the last attempt, or any other error
      if (isRateLimitError) {
        console.warn(`Brave API rate limit exceeded after ${retries} attempts. Skipping query: ${query}`);
        return { web: { results: [] } };
      }
      
      // For other errors, throw immediately
      throw error;
    }
  }
  
  return { web: { results: [] } };
}

/**
 * Search with Brave API and return normalized results
 */
export async function braveSearch(query: string, site?: string): Promise<Array<{ url: string; title?: string; description?: string }>> {
  const searchQuery = site ? `site:${site} ${query}` : query;
  const response = await makeBraveRequest(searchQuery);
  
  const results = response.web?.results || [];
  
  return results.map((result: any) => ({
    url: result.url || '',
    title: result.title || '',
    description: result.description || '',
  }));
}

