import axios from 'axios';
import { env } from '../config';
import { extractRequirements, generateSynonyms } from './gemini';
import { extractEmails } from '../utils';
import { JobPost, JobRequirements } from '../types';
import { uid } from '../utils';
import { findBestContactInfo, extractCompanyName } from './contact-finder';

export interface SearchResult extends JobPost { }

export async function searchTwitterAdvanced(params: {
  user_id: string;
  query: string;
  queryType?: 'Latest' | 'Top';
  since?: string; // ISO string or YYYY-MM-DD
  until?: string; // ISO string or YYYY-MM-DD
  lang?: string;
  minLikes?: number;
  minRetweets?: number;
  minReplies?: number;
  location?: string; // free text, appended to query
  radius?: string; // e.g. 50km (optional; not guaranteed supported)
  synonymsTerms?: string[]; // phrases to expand
  synonymsPerTerm?: number; // default 3
  includeJobFilters?: boolean; // default true -> adds (hiring OR job OR role OR opening)
  cursor?: string;
}): Promise<{ results: SearchResult[]; nextCursor?: string }> {
  if (!env.TWITTERAPI_IO_API_KEY) return { results: [] };

  const {
    user_id,
    query,
    queryType = 'Latest',
    since,
    until,
    lang,
    minLikes,
    minRetweets,
    minReplies,
    location,
    radius,
    synonymsTerms,
    synonymsPerTerm = 3,
    includeJobFilters = true,
    cursor,
  } = params;

  function formatDate(d?: string): string | undefined {
    if (!d) return undefined;
    const dt = new Date(d);
    if (isNaN(dt.getTime())) return d; // assume already in accepted format
    const iso = dt.toISOString(); // 2025-08-14T12:34:56.789Z
    const core = iso.replace('T', '_').replace('Z', '_UTC').replace(/\..+_UTC$/, '_UTC'); // 2025-08-14_12:34:56_UTC
    return core;
  }

  const parts: string[] = [];
  if (query && query.trim()) parts.push(query.trim());
  if (includeJobFilters) parts.push('(hiring OR job OR role OR opening)');
  if (since) parts.push(`since:${formatDate(since)}`);
  if (until) parts.push(`until:${formatDate(until)}`);
  if (lang) parts.push(`lang:${lang}`);
  if (typeof minLikes === 'number') parts.push(`min_faves:${Math.max(0, Math.floor(minLikes))}`);
  if (typeof minRetweets === 'number') parts.push(`min_retweets:${Math.max(0, Math.floor(minRetweets))}`);
  if (typeof minReplies === 'number') parts.push(`min_replies:${Math.max(0, Math.floor(minReplies))}`);
  // Location handling is best-effort as operators may vary
  if (location && location.trim()) {
    const loc = location.trim();
    // Prefer a plain quoted term to avoid unsupported operators
    // Security Fix: Escape quotes to prevent query injection
    const safeLoc = loc.replace(/"/g, '\\"');
    parts.push(`"${safeLoc}"`);
    if (radius) parts.push(`within:${radius}`); // might be ignored if unsupported
  }
  parts.push('-is:retweet');

  // Synonym expansion
  if (synonymsTerms && synonymsTerms.length > 0) {
    try {
      const synMap = await generateSynonyms(synonymsTerms, synonymsPerTerm);
      const groups = Object.entries(synMap)
        .map(([term, syns]) => [term, ...syns].filter(Boolean))
        .filter((arr) => arr.length > 1)
        .map((arr) => `(${arr.map((t) => `"${t}"`).join(' OR ')})`);
      if (groups.length) parts.push(groups.join(' '));
    } catch { }
  }

  const builtQuery = parts.join(' ').replace(/\s+/g, ' ').trim();

  try {
    const res = await axios.get('https://api.twitterapi.io/twitter/tweet/advanced_search', {
      headers: { 'X-API-Key': env.TWITTERAPI_IO_API_KEY },
      params: { query: builtQuery, queryType, ...(cursor ? { cursor } : {}) },
    });
    const tweets = res.data?.tweets || [];
    const nextCursor = res.data?.next_cursor || undefined;
    const results: SearchResult[] = await Promise.all(
      tweets.map(async (t: any) => {
        const raw: string = t.text || '';
        let requirements: JobRequirements | undefined;
        try { requirements = await extractRequirements(raw); } catch { }

        // Extract company name and find best contact
        const company = extractCompanyName(raw);
        const contactInfo = await findBestContactInfo(raw, company);

        // Generate proper Twitter post URL
        let postUrl = t.url;
        if (!postUrl && t.id) {
          // Try to get the username if available
          const username = t.user?.username || t.author?.username;
          if (username) {
            postUrl = `https://twitter.com/${username}/status/${t.id}`;
          } else {
            postUrl = `https://twitter.com/i/web/status/${t.id}`;
          }
        }

        return {
          id: uid(),
          user_id,
          source: 'twitter',
          url: postUrl,
          title: `Job Post by ${t.user?.name || t.author?.name || 'User'}`,
          company: company || undefined,
          location: requirements?.location,
          contact_email: contactInfo?.email || null,
          raw_text: raw,
          requirements_json: requirements,
        } as SearchResult;
      })
    );
    return { results, nextCursor };
  } catch {
    return { results: [] };
  }
}

async function tavilySearch(query: string, options?: { site?: string }) {
  if (!env.TAVILY_API_KEY) return [] as any[];
  const q = options?.site ? `site:${options.site} ${query}` : query;
  const res = await axios.post('https://api.tavily.com/search', {
    api_key: env.TAVILY_API_KEY,
    query: q,
    include_answer: false,
    include_images: false,
    max_results: 5,
  });
  return res.data.results as Array<{ url: string; title?: string; content?: string }>; // tavily
}

export async function searchWeb(query: string, user_id: string): Promise<SearchResult[]> {
  const results = await tavilySearch(query);
  return await normalizeWebResults(results, user_id, 'web');
}

export async function searchLinkedIn(query: string, user_id: string): Promise<SearchResult[]> {
  // Search for personal LinkedIn posts about jobs/hiring
  const personalPostQueries = [
    `${query} site:linkedin.com "I'm hiring" OR "we're hiring" OR "looking for" OR "join our team"`,
    `${query} site:linkedin.com "open position" OR "job opening" OR "career opportunity"`,
    `${query} site:linkedin.com "hiring" OR "recruiting" OR "talent"`,
  ];

  const allResults: SearchResult[] = [];

  for (const searchQuery of personalPostQueries) {
    try {
      const results = await tavilySearch(searchQuery);
      const normalizedResults = await normalizeWebResults(results, user_id, 'linkedin');
      allResults.push(...normalizedResults);
    } catch (error) {
      console.warn(`LinkedIn personal post search failed for query: ${searchQuery}`, error);
    }
  }

  // Remove duplicates based on URL
  const uniqueResults = allResults.filter((result, index, self) =>
    index === self.findIndex(r => r.url === result.url)
  );

  return uniqueResults;
}

export async function searchTwitter(query: string, user_id: string): Promise<SearchResult[]> {
  // Search for personal Twitter posts about jobs/hiring
  const personalPostQueries = [
    `${query} (hiring OR "we're hiring" OR "I'm hiring" OR "looking for" OR "join our team")`,
    `${query} (job OR position OR opportunity OR career) (hiring OR recruiting OR talent)`,
    `${query} (open position OR job opening OR career opportunity)`,
  ];

  const allResults: SearchResult[] = [];

  for (const searchQuery of personalPostQueries) {
    try {
      const { results } = await searchTwitterAdvanced({
        user_id,
        query: searchQuery,
        queryType: 'Latest',
        includeJobFilters: false, // We're already including job terms in our query
        lang: 'en',
      });
      allResults.push(...results);
    } catch (error) {
      console.warn(`Twitter personal post search failed for query: ${searchQuery}`, error);
    }
  }

  // Remove duplicates based on URL
  const uniqueResults = allResults.filter((result, index, self) =>
    index === self.findIndex(r => r.url === result.url)
  );

  return uniqueResults;
}

/**
 * Search for personal posts from individuals on LinkedIn and Twitter
 */
export async function searchPersonalPosts(query: string, user_id: string): Promise<SearchResult[]> {
  const allResults: SearchResult[] = [];

  // Search LinkedIn personal posts
  try {
    const linkedinResults = await searchLinkedIn(query, user_id);
    allResults.push(...linkedinResults);
  } catch (error) {
    console.warn('LinkedIn personal post search failed:', error);
  }

  // Search Twitter personal posts
  try {
    const twitterResults = await searchTwitter(query, user_id);
    allResults.push(...twitterResults);
  } catch (error) {
    console.warn('Twitter personal post search failed:', error);
  }

  // Remove duplicates and sort by relevance
  const uniqueResults = allResults.filter((result, index, self) =>
    index === self.findIndex(r => r.url === result.url)
  );

  // Sort by source priority (LinkedIn first, then Twitter)
  return uniqueResults.sort((a, b) => {
    if (a.source === 'linkedin' && b.source !== 'linkedin') return -1;
    if (a.source !== 'linkedin' && b.source === 'linkedin') return 1;
    return 0;
  });
}

async function normalizeWebResults(results: Array<{ url: string; title?: string; content?: string }>, user_id: string, source: 'web' | 'linkedin'): Promise<SearchResult[]> {
  return Promise.all(results.map(async (r) => {
    const raw = r.content || '';
    const company = extractCompanyName(raw);
    const contactInfo = await findBestContactInfo(raw, company);

    // Enhance title for personal posts
    let enhancedTitle = r.title;
    if (source === 'linkedin' && raw.includes('hiring') || raw.includes('looking for')) {
      // Try to extract the person's name or company from the content
      // Security Fix: ReDoS Prevention - Use bounded quantifiers and avoid nested backtracking
      const nameMatch = raw.match(/(?:I'm|We're|I am|We are)\s+([A-Z][\w\s&.,-]{1,50})(?=[.,!?]|$)/i);
      if (nameMatch) {
        enhancedTitle = `Job Post by ${nameMatch[1].trim()}`;
      } else if (company) {
        enhancedTitle = `Job Post at ${company}`;
      }
    }

    return {
      id: uid(),
      user_id,
      source,
      url: r.url,
      title: enhancedTitle,
      company: company || undefined,
      location: undefined,
      contact_email: contactInfo?.email || null,
      raw_text: raw,
      requirements_json: undefined,
    } as SearchResult;
  }));
}
