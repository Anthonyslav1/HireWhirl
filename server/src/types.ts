export type Provider = 'google';

export interface User {
  id: string;
  email: string;
  name?: string;
  provider?: Provider;
  created_at?: string;
}

export interface Session {
  id: string;
  user_id: string;
  created_at?: string;
}

export interface TokenRecord {
  user_id: string;
  provider: Provider;
  access_token: string;
  refresh_token?: string;
  expiry_date?: number;
  scope?: string;
  token_type?: string;
}

export interface Resume {
  id: string;
  user_id: string;
  original_filename?: string;
  mime_type?: string;
  path: string;
  text_content?: string;
  created_at?: string;
}

export interface JobRequirements {
  responsibilities?: string[];
  qualifications?: string[];
  skills?: string[];
  experience?: string[];
  nice_to_haves?: string[];
  location?: string;
}

export interface JobPost {
  id: string;
  user_id: string;
  source: 'linkedin' | 'twitter' | 'web';
  url?: string;
  title?: string;
  company?: string;
  location?: string;
  contact_email?: string | null;
  raw_text?: string;
  requirements_json?: JobRequirements;
  created_at?: string;
}

export interface Application {
  id: string;
  user_id: string;
  job_post_id: string;
  resume_id?: string;
  cover_letter: string;
  sent_via: 'email';
  status: 'sent' | 'failed';
  created_at?: string;
}
