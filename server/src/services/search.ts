import axios from 'axios';
import { env } from '../config';
import { extractRequirements, generateSynonyms } from './openai';
import { extractEmails } from '../utils';
import { JobPost, JobRequirements } from '../types';
import { uid } from '../utils';

export interface SearchResult extends JobPost {}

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
    parts.push(`"${loc}"`);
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
    } catch {}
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
        const emails = extractEmails(raw);
        let requirements: JobRequirements | undefined;
        try { requirements = await extractRequirements(raw); } catch {}
        return {
          id: uid(),
          user_id,
          source: 'twitter',
          url: t.url || (t.id ? `https://twitter.com/i/web/status/${t.id}` : undefined),
          title: undefined,
          company: undefined,
          location: requirements?.location,
          contact_email: emails[0] || null,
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
  return normalizeWebResults(results, user_id, 'web');
}

export async function searchLinkedIn(query: string, user_id: string): Promise<SearchResult[]> {
  // Use web search constrained to LinkedIn posts
  const results = await tavilySearch(query, { site: 'linkedin.com' });
  return normalizeWebResults(results, user_id, 'linkedin');
}

export async function searchTwitter(query: string, user_id: string): Promise<SearchResult[]> {
  const { results } = await searchTwitterAdvanced({
    user_id,
    query,
    queryType: 'Latest',
    includeJobFilters: true,
    lang: 'en',
  });
  return results;
}

function normalizeWebResults(results: Array<{ url: string; title?: string; content?: string }>, user_id: string, source: 'web' | 'linkedin'): SearchResult[] {
  return results.map((r) => {
    const raw = r.content || '';
    const emails = extractEmails(raw);
    return {
      id: uid(),
      user_id,
      source,
      url: r.url,
      title: r.title,
      company: undefined,
      location: undefined,
      contact_email: emails[0] || null,
      raw_text: raw,
      requirements_json: undefined,
    } as SearchResult;
  });
}
