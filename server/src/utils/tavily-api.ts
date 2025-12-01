import axios from 'axios';
import { env } from '../config';

// Rate limiting for Tavily API calls
let lastTavilyCall = 0;
const TAVILY_RATE_LIMIT_MS = 1000; // 1 second between calls

/**
 * Make a Tavily API request with retry logic and rate limiting
 */
export async function makeTavilyRequest(query: string, options: {
  search_depth?: 'basic' | 'advanced';
  include_answer?: boolean;
  include_raw_content?: boolean;
  max_results?: number;
  retries?: number;
} = {}): Promise<any> {
  const {
    search_depth = 'advanced',
    include_answer = true,
    include_raw_content = true,
    max_results = 5,
    retries = 3
  } = options;

  if (!env.TAVILY_API_KEY) {
    console.warn('Tavily API key not configured');
    return { results: [] };
  }

  // Rate limiting
  const now = Date.now();
  const timeSinceLastCall = now - lastTavilyCall;
  if (timeSinceLastCall < TAVILY_RATE_LIMIT_MS) {
    await new Promise(resolve => setTimeout(resolve, TAVILY_RATE_LIMIT_MS - timeSinceLastCall));
  }
  lastTavilyCall = Date.now();

  for (let attempt = 1; attempt <= retries; attempt++) {
    try {
      const response = await axios.post('https://api.tavily.com/search', {
        api_key: env.TAVILY_API_KEY,
        query,
        search_depth,
        include_answer,
        include_raw_content,
        max_results,
      });

      return response.data;
    } catch (error: any) {
      const isRateLimitError = error.response?.status === 432 || 
                              error.response?.status === 429 ||
                              error.code === 'ERR_BAD_REQUEST';
      
      if (isRateLimitError && attempt < retries) {
        // Exponential backoff: wait 2^attempt seconds
        const delay = Math.pow(2, attempt) * 1000;
        console.warn(`Tavily API rate limited, retrying in ${delay}ms (attempt ${attempt}/${retries})`);
        await new Promise(resolve => setTimeout(resolve, delay));
        continue;
      }
      
      // If it's a rate limit error on the last attempt, or any other error
      if (isRateLimitError) {
        console.warn(`Tavily API rate limit exceeded after ${retries} attempts. Skipping query: ${query}`);
        return { results: [] };
      }
      
      // For other errors, throw immediately
      throw error;
    }
  }
  
  return { results: [] };
}

/**
 * Search with Tavily API using basic settings (for general web search)
 */
export async function tavilySearch(query: string, site?: string): Promise<Array<{ url: string; title?: string; content?: string }>> {
  const searchQuery = site ? `site:${site} ${query}` : query;
  const response = await makeTavilyRequest(searchQuery, {
    search_depth: 'basic',
    include_answer: false,
    include_raw_content: false,
    max_results: 5,
  });
  return response.results || [];
}

