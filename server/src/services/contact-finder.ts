import { env } from '../config';
import { extractEmails } from '../utils';
import { makeTavilyRequest } from '../utils/tavily-api';

export interface ContactInfo {
  email?: string;
  company?: string;
  confidence: 'high' | 'medium' | 'low';
  source: 'job_posting' | 'web_search' | 'pattern_guess';
}


/**
 * Extract company name from job posting text
 */
export function extractCompanyName(text: string): string | null {
  // Common patterns for company names in job postings
  const patterns = [
    /(?:at|@|from|join|work at|working at)\s+([A-Z][a-zA-Z\s&.,-]+?)(?:\s|$|,|\.|!|\?|is|are|looking|hiring)/i,
    /(?:company|organization|startup|firm|corp|inc|ltd|llc):\s*([A-Z][a-zA-Z\s&.,-]+?)(?:\s|$|,|\.|!|\?)/i,
    /(?:we are|we're)\s+([A-Z][a-zA-Z\s&.,-]+?)(?:\s|$|,|\.|!|\?)/i,
    /(?:hiring at|jobs at|careers at)\s+([A-Z][a-zA-Z\s&.,-]+?)(?:\s|$|,|\.|!|\?)/i,
  ];

  for (const pattern of patterns) {
    const match = text.match(pattern);
    if (match && match[1]) {
      let company = match[1].trim();
      // Clean up common suffixes
      company = company.replace(/\s+(inc|ltd|llc|corp|corporation|company|co\.?)$/i, '').trim();
      if (company.length > 2 && company.length < 100) {
        return company;
      }
    }
  }

  return null;
}

// Removed pattern generation to avoid sending emails to incorrect addresses

/**
 * Search for company career pages directly
 */
export async function searchCompanyCareerPages(company: string): Promise<ContactInfo[]> {
  if (!env.TAVILY_API_KEY) {
    return [];
  }

  try {
    const careerPageQueries = [
      `site:${company.toLowerCase().replace(/\s+/g, '')}.com careers`,
      `site:${company.toLowerCase().replace(/\s+/g, '')}.com jobs`,
      `"${company}" careers page`,
      `"${company}" jobs page`,
    ];

    const results: ContactInfo[] = [];

    for (const query of careerPageQueries) {
      try {
        const response = await makeTavilyRequest(query);
        const searchResults = response?.results || [];
        
        for (const result of searchResults) {
          const content = result.content || '';
          const emails = extractEmails(content);
          
          for (const email of emails) {
            if (isValidHiringEmail(email)) {
              results.push({
                email,
                company,
                confidence: 'high',
                source: 'web_search',
              });
            }
          }
        }
      } catch (error) {
        console.warn(`Career page search failed for query: ${query}`, error);
      }
    }

    return results;
  } catch (error) {
    console.warn('Career page search failed:', error);
    return [];
  }
}

/**
 * Search for company contact information using web search with retry logic
 */
export async function searchCompanyContact(company: string): Promise<ContactInfo[]> {
  if (!env.TAVILY_API_KEY) {
    return [];
  }

  try {
    const searchQueries = [
      `"${company}" careers contact email address`,
      `"${company}" hiring email recruitment`,
      `"${company}" jobs contact information email`,
      `"${company}" talent acquisition email`,
      `"${company}" HR contact email`,
      `"${company}" careers page contact`,
      `"${company}" jobs page email`,
      `"${company}" recruitment contact`,
    ];

    const results: ContactInfo[] = [];

    for (const query of searchQueries) {
      try {
        const response = await makeTavilyRequest(query);
        const searchResults = response?.results || [];
        
        for (const result of searchResults) {
          const content = result.content || '';
          const emails = extractEmails(content);
          
          for (const email of emails) {
            if (isValidHiringEmail(email)) {
              // Check if this is from a company careers page
              const isFromCareersPage = result.url && (
                result.url.includes('/careers') ||
                result.url.includes('/jobs') ||
                result.url.includes('/hiring') ||
                result.url.includes('/work-with-us') ||
                result.url.includes('/join-us')
              );
              
              results.push({
                email,
                company,
                confidence: isFromCareersPage ? 'high' : 'medium',
                source: 'web_search',
              });
            }
          }
        }
      } catch (error) {
        console.warn(`Search failed for query: ${query}`, error);
        // Continue with other queries even if one fails
      }
    }

    return results;
  } catch (error) {
    console.warn('Company contact search failed:', error);
    return [];
  }
}

/**
 * Check if an email looks like a hiring/recruitment email
 */
function isValidHiringEmail(email: string): boolean {
  const hiringKeywords = [
    'hiring', 'jobs', 'careers', 'hr', 'recruiting', 'talent', 
    'apply', 'resume', 'candidate', 'employment', 'work',
    'recruitment', 'acquisition', 'people', 'staff'
  ];
  
  // Exclude common non-hiring emails
  const excludeKeywords = [
    'noreply', 'no-reply', 'donotreply', 'do-not-reply',
    'support', 'help', 'info', 'contact', 'general',
    'marketing', 'sales', 'newsletter', 'admin'
  ];
  
  const emailLower = email.toLowerCase();
  
  // Must contain at least one hiring keyword
  const hasHiringKeyword = hiringKeywords.some(keyword => emailLower.includes(keyword));
  
  // Must not contain excluded keywords
  const hasExcludedKeyword = excludeKeywords.some(keyword => emailLower.includes(keyword));
  
  return hasHiringKeyword && !hasExcludedKeyword;
}

/**
 * Find the best contact email for a job posting
 */
export async function findContactEmail(jobText: string, company?: string): Promise<ContactInfo | null> {
  // First, try to extract email directly from job posting
  const directEmails = extractEmails(jobText);
  for (const email of directEmails) {
    if (isValidHiringEmail(email)) {
      return {
        email,
        company: company || extractCompanyName(jobText),
        confidence: 'high',
        source: 'job_posting',
      };
    }
  }

  // Extract company name if not provided
  const extractedCompany = company || extractCompanyName(jobText);
  if (!extractedCompany) {
    return null;
  }

  // First try to find career pages directly
  const careerPageResults = await searchCompanyCareerPages(extractedCompany);
  if (careerPageResults.length > 0) {
    return careerPageResults[0]; // Return the first (most relevant) result
  }

  // If no career pages found, try general search
  const searchResults = await searchCompanyContact(extractedCompany);
  if (searchResults.length > 0) {
    return searchResults[0]; // Return the first (most relevant) result
  }

  // No contact information found - return null instead of guessing
  return null;
}

/**
 * Enhanced contact finding with multiple strategies
 */
export async function findBestContactInfo(jobText: string, company?: string): Promise<ContactInfo | null> {
  try {
    const contactInfo = await findContactEmail(jobText, company);
    
    if (contactInfo && contactInfo.confidence === 'high') {
      return contactInfo;
    }

    // If we have a low-confidence result, try to validate it
    if (contactInfo && contactInfo.confidence === 'low') {
      // For now, return it as-is, but in production you might want to validate
      return contactInfo;
    }

    return contactInfo;
  } catch (error) {
    console.warn('Contact finding failed:', error);
    return null;
  }
}
