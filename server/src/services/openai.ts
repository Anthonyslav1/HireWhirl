import OpenAI from 'openai';
import { env } from '../config';
import { JobRequirements } from '../types';

const client = new OpenAI({ apiKey: env.OPENAI_API_KEY });

export async function extractRequirements(rawText: string): Promise<JobRequirements> {
  const prompt = `You are an assistant that extracts structured job requirements from raw job descriptions or posts.
Return a compact JSON with fields: responsibilities, qualifications, skills, experience, nice_to_haves, location.
Only return valid JSON.`;

  const content = `${prompt}\n\nTEXT:\n${rawText}`;

  const res = await client.chat.completions.create({
    model: env.OPENAI_MODEL || 'gpt-4o-mini',
    messages: [
      { role: 'system', content: 'You are a helpful information extraction assistant.' },
      { role: 'user', content },
    ],
    temperature: 0.2,
  });
  const txt = res.choices[0]?.message?.content || '{}';
  try {
    const obj = JSON.parse(txt);
    return obj as JobRequirements;
  } catch {
    return {} as JobRequirements;
  }
}

export async function draftCoverLetter(params: {
  jobTitle?: string;
  company?: string;
  jobRequirements?: JobRequirements;
  jobText?: string;
  resumeText: string;
  applicant: { name?: string; email?: string; phone?: string; location?: string; headline?: string };
  style?: 'formal' | 'friendly' | 'concise' | 'enthusiastic';
}): Promise<string> {
  const { jobTitle, company, jobRequirements, jobText, resumeText, applicant, style = 'formal' } = params;

  const system = `You write professional, personalized cover letters. Keep to one page. Use the applicant's strengths and align to the role.`;

  const details = JSON.stringify({ jobTitle, company, jobRequirements, applicant, style });

  const user = `Write a tailored cover letter using:
- Job details: ${details}
- Job text (if any):\n${jobText || ''}
- Resume text: \n${resumeText}\n
Constraints:
- One page, crisp paragraphs.
- Reference a few key requirements explicitly.
- End with a confident call to action.
- Return ONLY the letter as plain text.`;

  const res = await client.chat.completions.create({
    model: env.OPENAI_MODEL || 'gpt-4o',
    messages: [
      { role: 'system', content: system },
      { role: 'user', content: user },
    ],
    temperature: 0.5,
  });
  return res.choices[0]?.message?.content?.trim() || '';
}

export async function generateSynonyms(phrases: string[], perTerm = 3): Promise<Record<string, string[]>> {
  if (!phrases || phrases.length === 0) return {};
  const prompt = `Given an array of phrases (usually job titles, skills, or technologies), return up to ${perTerm} common synonyms or closely related variations for EACH phrase.
Strictly return a compact JSON object mapping each input phrase to an array of synonyms. Do not include explanations.
Example input: ["software engineer", "data scientist"]
Example output: {"software engineer":["software developer","backend developer","full stack engineer"],"data scientist":["ML engineer","data analyst","AI researcher"]}`;

  const user = `Phrases: ${JSON.stringify(phrases)}`;
  try {
    const res = await client.chat.completions.create({
      model: env.OPENAI_MODEL || 'gpt-4o-mini',
      messages: [
        { role: 'system', content: prompt },
        { role: 'user', content: user },
      ],
      temperature: 0.2,
    });
    const txt = res.choices[0]?.message?.content || '{}';
    const obj = JSON.parse(txt);
    if (obj && typeof obj === 'object') return obj as Record<string, string[]>;
  } catch {}
  return {};
}
