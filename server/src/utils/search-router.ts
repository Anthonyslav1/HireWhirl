import { braveSearch } from './brave-api';
import { tavilySearch } from './tavily-api';

export type SearchType = 'basic' | 'advanced';

/**
 * Smart search router that chooses the appropriate API based on search type
 * Basic searches use Brave (cheaper, faster)
 * Advanced searches use Tavily (more features, raw content)
 */
export async function smartSearch(
  query: string, 
  type: SearchType,
  site?: string
): Promise<Array<{ url: string; title?: string; content?: string; description?: string }>> {
  try {
    if (type === 'basic') {
      console.log(`Using Brave API for basic search: ${query}`);
      const results = await braveSearch(query, site);
      
      // Convert Brave results to match Tavily format
      return results.map(result => ({
        url: result.url,
        title: result.title,
        content: result.description, // Use description as content for basic searches
        description: result.description,
      }));
    } else {
      console.log(`Using Tavily API for advanced search: ${query}`);
      const results = await tavilySearch(query, site);
      return results;
    }
  } catch (error) {
    console.warn(`Primary search API failed for query: ${query}, type: ${type}`, error);
    
    // Fallback to secondary API
    try {
      if (type === 'basic') {
        console.log(`Falling back to Tavily API for basic search: ${query}`);
        const results = await tavilySearch(query, site);
        return results;
      } else {
        console.log(`Falling back to Brave API for advanced search: ${query}`);
        const results = await braveSearch(query, site);
        return results.map(result => ({
          url: result.url,
          title: result.title,
          content: result.description,
          description: result.description,
        }));
      }
    } catch (fallbackError) {
      console.error(`Both search APIs failed for query: ${query}`, fallbackError);
      return [];
    }
  }
}

/**
 * Determine search type based on query characteristics
 */
export function determineSearchType(query: string): SearchType {
  // Advanced search indicators (need deep content extraction)
  const advancedKeywords = [
    'email', 'contact', 'careers', 'hiring', 'recruitment', 
    'talent acquisition', 'HR', 'jobs page', 'careers page'
  ];
  
  const hasAdvancedKeywords = advancedKeywords.some(keyword => 
    query.toLowerCase().includes(keyword.toLowerCase())
  );
  
  return hasAdvancedKeywords ? 'advanced' : 'basic';
}

/**
 * Smart search with automatic type detection
 */
export async function autoSmartSearch(
  query: string,
  site?: string
): Promise<Array<{ url: string; title?: string; content?: string; description?: string }>> {
  const searchType = determineSearchType(query);
  return smartSearch(query, searchType, site);
}

