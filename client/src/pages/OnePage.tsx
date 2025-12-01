import { useEffect, useMemo, useState } from 'react';
import { api, uploadFile } from '../lib/api';
const API_BASE = (import.meta as any)?.env?.VITE_API_BASE || '';
import { toast } from 'sonner';
import {
  Loader2, Mail, Upload, Search as SearchIcon, Send, ExternalLink,
  LogOut, Sparkles, Briefcase, FileText, CheckCircle2, Twitter, Linkedin, Globe,
  Save, FolderOpen, Trash2, Edit3
} from 'lucide-react';
import ThemeToggle from '../components/ThemeToggle';
import logo from '../assets/logo.png';

type Me = { user?: any; emailConnected?: boolean } | null;

type JobPost = {
  id: string;
  title?: string;
  company?: string;
  source: 'linkedin' | 'twitter' | 'web';
  url?: string;
  raw_text?: string;
  requirements_json?: string | string[];
  contact_email?: string | null;
  created_at?: string;
};

type Sources = { web: boolean; linkedin: boolean; twitter: boolean };

type ActiveApply = {
  jobId: string;
  toEmail: string;
  style: 'formal' | 'friendly' | 'concise' | 'enthusiastic';
  coverText: string;
  generating: boolean;
  sending: boolean;
};

type Draft = {
  id: string;
  title: string;
  to_email?: string;
  style: 'formal' | 'friendly' | 'concise' | 'enthusiastic';
  cover_letter?: string;
  job_title?: string;
  job_company?: string;
  created_at: string;
  updated_at: string;
};

export default function OnePage({ me }: { me: Me }) {
  // Resume state
  const [file, setFile] = useState<File | null>(null);
  const [uploading, setUploading] = useState(false);
  const [latest, setLatest] = useState<any>(null);
  const [preview, setPreview] = useState('');

  // Search state
  const [query, setQuery] = useState('Senior full-stack TypeScript roles in AI startups, remote-friendly.');
  const [sources, setSources] = useState<Sources>({ web: true, linkedin: true, twitter: true });
  const [loading, setLoading] = useState(false);
  const [results, setResults] = useState<JobPost[]>([]);
  const [ranOnce, setRanOnce] = useState(false);

  // Twitter Advanced state
  const [showAdvanced, setShowAdvanced] = useState(false);
  const [twQueryType, setTwQueryType] = useState<'Latest' | 'Top'>('Latest');
  const [twLang, setTwLang] = useState('en');
  const [twSince, setTwSince] = useState('');
  const [twUntil, setTwUntil] = useState('');
  const [twMinLikes, setTwMinLikes] = useState<number>(0);
  const [twMinRetweets, setTwMinRetweets] = useState<number>(0);
  const [twMinReplies, setTwMinReplies] = useState<number>(0);
  const [twLocation, setTwLocation] = useState('');
  const [twRadius, setTwRadius] = useState('');
  const [twSynonymsTerms, setTwSynonymsTerms] = useState('');
  const [twSynonymsPerTerm, setTwSynonymsPerTerm] = useState<number>(3);
  const [twIncludeJobFilters, setTwIncludeJobFilters] = useState<boolean>(true);
  const [twLoading, setTwLoading] = useState(false);
  const [twNextCursor, setTwNextCursor] = useState<string | undefined>(undefined);

  // Apply state
  const [active, setActive] = useState<ActiveApply | null>(null);

  // Draft state
  const [drafts, setDrafts] = useState<Draft[]>([]);
  const [showDrafts, setShowDrafts] = useState(false);
  const [draftTitle, setDraftTitle] = useState('');
  const [savingDraft, setSavingDraft] = useState(false);
  const [loadingDrafts, setLoadingDrafts] = useState(false);

  // Cursor spotlight state
  const [mousePos, setMousePos] = useState({ x: 0, y: 0 });

  useEffect(() => {
    api('/cv/latest')
      .then((r) => setLatest((r as any).resume))
      .catch(() => { });

    // Load drafts on mount
    loadDrafts();

    // Mouse move handler for cursor spotlight
    const handleMouseMove = (e: MouseEvent) => {
      setMousePos({ x: e.clientX, y: e.clientY });
    };

    window.addEventListener('mousemove', handleMouseMove);
    return () => window.removeEventListener('mousemove', handleMouseMove);
  }, []);

  const selectedSources = useMemo(() => Object.entries(sources).filter(([, v]) => v).map(([k]) => k), [sources]);

  async function onUpload() {
    if (!file) return;
    try {
      setUploading(true);
      const res = await uploadFile('/cv/upload', file);
      setPreview((res as any).text_preview || '');
      setLatest(res);
      toast.success('CV uploaded successfully');
    } catch (e: any) {
      toast.error(e.message || 'Upload failed');
    } finally {
      setUploading(false);
    }
  }

  async function onSearch() {
    if (!query.trim()) return;
    setLoading(true);
    try {
      const res = await api<{ results: JobPost[] }>('/jobs/search', {
        method: 'POST',
        body: JSON.stringify({ query, sources: selectedSources }),
      });
      setResults(res.results || []);
      setRanOnce(true);
      toast.success(`Found ${res.results?.length || 0} results`);
    } catch (e: any) {
      toast.error(e.message || 'Search failed');
    } finally {
      setLoading(false);
    }
  }

  async function onTwitterAdvancedSearch(nextPage = false) {
    if (!query.trim()) return;
    try {
      setTwLoading(true);
      const body: any = {
        query,
        queryType: twQueryType,
        lang: twLang || undefined,
        since: twSince || undefined,
        until: twUntil || undefined,
        minLikes: Number.isFinite(twMinLikes) ? twMinLikes : undefined,
        minRetweets: Number.isFinite(twMinRetweets) ? twMinRetweets : undefined,
        minReplies: Number.isFinite(twMinReplies) ? twMinReplies : undefined,
        location: twLocation || undefined,
        radius: twRadius || undefined,
        synonymsTerms: twSynonymsTerms
          .split(',')
          .map((s) => s.trim())
          .filter((s) => s.length > 0),
        synonymsPerTerm: Number.isFinite(twSynonymsPerTerm) ? twSynonymsPerTerm : undefined,
        includeJobFilters: !!twIncludeJobFilters,
      };
      if (nextPage && twNextCursor) body.cursor = twNextCursor;

      const res = await api<{ results: JobPost[]; nextCursor?: string }>(
        '/jobs/twitter/advanced',
        { method: 'POST', body: JSON.stringify(body) }
      );

      setResults((prev) => (nextPage ? [...prev, ...(res.results || [])] : (res.results || [])));
      setRanOnce(true);
      setTwNextCursor(res.nextCursor);
      toast.success(`X ${nextPage ? 'loaded more' : 'found'} ${(res.results?.length || 0)} result(s)`);
    } catch (e: any) {
      toast.error(e.message || 'X search failed');
    } finally {
      setTwLoading(false);
    }
  }

  function toggleSource(key: 'web' | 'linkedin' | 'twitter') {
    setSources((s) => ({ ...s, [key]: !s[key] }));
  }

  function startApply(job: JobPost) {
    setActive({
      jobId: job.id,
      toEmail: job.contact_email || '',
      style: 'formal',
      coverText: '',
      generating: false,
      sending: false,
    });
  }

  async function generateDraft() {
    if (!active) return;
    try {
      setActive({ ...active, generating: true });
      const res = await api<{ coverText: string }>(`/apply/preview`, {
        method: 'POST',
        body: JSON.stringify({ job_post_id: active.jobId, style: active.style }),
      });
      setActive({ ...active, coverText: res.coverText || '', generating: false });
      toast.success('Draft generated');
    } catch (e: any) {
      toast.error(e.message || 'Generation failed');
      setActive({ ...active, generating: false });
    }
  }

  async function sendApplication() {
    if (!active) return;
    if (!active.toEmail.trim()) {
      toast.error('Provide a recipient email');
      return;
    }
    try {
      setActive({ ...active, sending: true });
      const res = await api<{ ok: boolean; to: string; subject: string }>(`/apply`, {
        method: 'POST',
        body: JSON.stringify({ job_post_id: active.jobId, toEmail: active.toEmail, style: active.style }),
      });
      toast.success(`Sent to ${res.to}`);
      setActive(null);
    } catch (e: any) {
      toast.error(e.message || 'Send failed');
      setActive({ ...active, sending: false });
    }
  }

  // Draft management functions
  async function loadDrafts() {
    try {
      setLoadingDrafts(true);
      const res = await api<{ drafts: Draft[] }>('/drafts');
      setDrafts(res.drafts || []);
    } catch (e: any) {
      toast.error(e.message || 'Failed to load drafts');
    } finally {
      setLoadingDrafts(false);
    }
  }

  async function saveDraft() {
    if (!active || !draftTitle.trim()) {
      toast.error('Please provide a title for the draft');
      return;
    }
    if (!active.coverText.trim()) {
      toast.error('Please generate a cover letter before saving as draft');
      return;
    }
    try {
      setSavingDraft(true);
      const res = await api<{ draft: Draft }>('/drafts', {
        method: 'POST',
        body: JSON.stringify({
          job_post_id: active.jobId,
          title: draftTitle.trim(),
          to_email: active.toEmail,
          style: active.style,
          cover_letter: active.coverText,
        }),
      });
      setDrafts(prev => [res.draft, ...prev]);
      setDraftTitle('');
      toast.success('Draft saved successfully');
    } catch (e: any) {
      toast.error(e.message || 'Failed to save draft');
    } finally {
      setSavingDraft(false);
    }
  }

  async function loadDraft(draft: Draft) {
    if (!active) return;
    setActive({
      ...active,
      toEmail: draft.to_email || '',
      style: draft.style,
      coverText: draft.cover_letter || '',
    });
    setShowDrafts(false);
    toast.success('Draft loaded');
  }

  async function deleteDraft(draftId: string) {
    if (!confirm('Are you sure you want to delete this draft? This action cannot be undone.')) {
      return;
    }
    try {
      await api(`/drafts/${draftId}`, { method: 'DELETE' });
      setDrafts(prev => prev.filter(d => d.id !== draftId));
      toast.success('Draft deleted');
    } catch (e: any) {
      toast.error(e.message || 'Failed to delete draft');
    }
  }

  return (
    <>
      {/* Cursor Spotlight */}
      <div
        className="pointer-events-none fixed inset-0 z-30 transition-opacity duration-300"
        style={{
          background: `radial-gradient(450px circle at ${mousePos.x}px ${mousePos.y}px, rgba(14, 165, 233, 0.19), transparent 40%)`
        }}
      />

      {/* Header */}
      <header className="fixed top-0 left-0 right-0 z-50 bg-background-light/80 dark:bg-black/80 backdrop-blur-md py-4 transition-all duration-300 shadow-sm">
        <div className="px-6">
          <div className="flex items-center justify-between flex-wrap gap-4">
            <div className="flex items-center gap-4">
              <div className="relative w-14 h-14 rounded-xl glass-panel p-2.5 shadow-sm animate-float">
                <img
                  src={logo}
                  alt="HireWhirl Logo"
                  className="w-full h-full object-contain drop-shadow-sm"
                />
              </div>
              <div>
                <h1 className="text-3xl font-bold text-gradient">HireWhirl</h1>
                <p className="text-sm text-mono-500 font-medium tracking-wide">AI-Powered Job Applications</p>
              </div>
            </div>
            <div className="flex items-center gap-3">
              <ThemeToggle />
              {drafts.length > 0 && (
                <div className="flex items-center gap-2 px-3 py-2 rounded-xl text-sm font-medium badge-primary">
                  <FolderOpen className="w-4 h-4" />
                  {drafts.length} Draft{drafts.length !== 1 ? 's' : ''}
                </div>
              )}
              {me?.user ? (
                <>
                  <div className={`flex items-center gap-2 px-3 py-2 rounded-xl text-sm font-medium ${me?.emailConnected
                    ? 'badge-success'
                    : 'badge-warning'
                    }`}>
                    <Mail className="w-4 h-4" />
                    {me?.emailConnected ? 'Gmail Connected' : 'Connect Gmail'}
                  </div>
                  <form action={`${API_BASE}/auth/logout`} method="post">
                    <button className="btn-ghost">
                      <LogOut className="w-4 h-4" /> Logout
                    </button>
                  </form>
                </>
              ) : (
                <a href={`${API_BASE}/auth/google`} className="btn-primary">
                  <Mail className="w-4 h-4" /> Connect Gmail
                </a>
              )}
            </div>
          </div>
        </div>
      </header>

      <div className="pt-24 py-6 space-y-8 animate-in">
        {/* Resume Upload Section */}
        <section className="card p-6 space-y-4 animate-slide-up" style={{ animationDelay: '0.1s' }}>
          <div className="flex items-center gap-3 mb-2">
            <div className="w-12 h-12 rounded-xl bg-mono-100 dark:bg-mono-900 border border-mono-200 dark:border-mono-800 grid place-items-center">
              <FileText className="w-6 h-6 text-brand-600 dark:text-brand-400" />
            </div>
            <div>
              <h2 className="text-xl font-semibold text-primary">Upload Your CV</h2>
              <p className="text-sm text-secondary">PDF or DOCX preferred. We parse your CV to tailor applications.</p>
            </div>
          </div>

          <div className="flex items-center gap-3 flex-wrap">
            <label className="btn-secondary cursor-pointer">
              <Upload className="w-4 h-4" />
              <span>Select File</span>
              <input
                type="file"
                accept=".pdf,.doc,.docx,.txt"
                className="hidden"
                onChange={(e) => setFile(e.target.files?.[0] || null)}
              />
            </label>
            <div className="text-sm text-secondary truncate max-w-[40ch] flex items-center gap-2">
              {file ? (
                <>
                  <CheckCircle2 className="w-4 h-4 text-green-500" />
                  {file.name}
                </>
              ) : (
                'No file selected'
              )}
            </div>
            <div className="flex-1" />
            <button disabled={!file || uploading} onClick={onUpload} className="btn-primary min-w-[140px]">
              {uploading ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" /> Uploading…
                </>
              ) : (
                <>
                  <Upload className="w-4 h-4" /> Upload
                </>
              )}
            </button>
          </div>

          {latest && (
            <div className="mt-6 space-y-3 p-4 rounded-xl bg-secondary border border-primary">
              <div className="flex items-center gap-2 text-sm text-secondary">
                <CheckCircle2 className="w-4 h-4 text-green-500" />
                <span className="font-medium">Latest uploaded:</span>
                <span>{latest.original_filename}</span>
              </div>
              <pre className="p-4 rounded-xl bg-primary border border-primary text-sm text-primary whitespace-pre-wrap max-h-80 overflow-auto scrollbar-thin">
                {preview || latest.text_preview}
              </pre>
            </div>
          )}
        </section>

        {/* Search Section */}
        <section className="card p-6 space-y-5 animate-slide-up" style={{ animationDelay: '0.2s' }}>
          <div className="flex items-center gap-3">
            <div className="w-12 h-12 rounded-xl bg-mono-100 dark:bg-mono-900 border border-mono-200 dark:border-mono-800 grid place-items-center">
              <SearchIcon className="w-6 h-6 text-brand-600 dark:text-brand-400" />
            </div>
            <div>
              <h2 className="text-xl font-semibold text-primary">Search for Jobs</h2>
              <p className="text-sm text-secondary">Describe your ideal role and we'll find matches across platforms</p>
            </div>
          </div>

          <textarea
            className="textarea scrollbar-thin"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="e.g., Entry-level data analyst roles in fintech in London, hybrid"
          />

          <div className="flex flex-wrap items-center gap-3">
            <div className="flex items-center gap-2">
              <span className="text-sm font-medium text-secondary">Sources:</span>
              <button
                onClick={() => toggleSource('web')}
                className={`${sources.web ? 'btn-primary' : 'btn-ghost'} btn-sm`}
              >
                <Globe className="w-4 h-4" />
                Web
              </button>
              <button
                onClick={() => toggleSource('linkedin')}
                className={`${sources.linkedin ? 'btn-primary' : 'btn-ghost'} btn-sm`}
              >
                <Linkedin className="w-4 h-4" />
                LinkedIn
              </button>
              <button
                onClick={() => toggleSource('twitter')}
                className={`${sources.twitter ? 'btn-primary' : 'btn-ghost'} btn-sm`}
              >
                <svg className="w-4 h-4" viewBox="0 0 24 24" fill="currentColor">
                  <path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z" />
                </svg>
                X
              </button>
            </div>
            <div className="flex-1" />
            <button disabled={loading} onClick={onSearch} className="btn-primary min-w-[160px]">
              {loading ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" /> Searching…
                </>
              ) : (
                <>
                  <SearchIcon className="w-4 h-4" /> Search Jobs
                </>
              )}
            </button>
          </div>
        </section>

        {/* Twitter Advanced */}
        <section className="card p-6 space-y-5 animate-slide-up" style={{ animationDelay: '0.3s' }}>
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="w-12 h-12 rounded-xl bg-mono-100 dark:bg-mono-900 border border-mono-200 dark:border-mono-800 grid place-items-center">
                <svg className="w-6 h-6 text-brand-600 dark:text-brand-400" viewBox="0 0 24 24" fill="currentColor">
                  <path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z" />
                </svg>
              </div>
              <div>
                <h2 className="text-xl font-semibold text-primary">X Advanced Search</h2>
                <p className="text-sm text-secondary">Fine-tune your X job search with advanced filters</p>
              </div>
            </div>
            <button
              onClick={() => setShowAdvanced(!showAdvanced)}
              className="btn-ghost text-sm"
            >
              {showAdvanced ? 'Hide Filters' : 'Show Filters'}
            </button>
          </div>

          {showAdvanced && (
            <div className="space-y-4 p-4 rounded-xl bg-secondary border border-primary">
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div>
                  <label className="block text-sm font-medium text-secondary mb-2">Query Type</label>
                  <select value={twQueryType} onChange={(e) => setTwQueryType(e.target.value as 'Latest' | 'Top')} className="select">
                    <option value="Latest">Latest</option>
                    <option value="Top">Top</option>
                  </select>
                </div>
                <div>
                  <label className="block text-sm font-medium text-secondary mb-2">Language</label>
                  <input value={twLang} onChange={(e) => setTwLang(e.target.value)} placeholder="en" className="input" />
                </div>
                <div className="flex items-end">
                  <label className="inline-flex items-center gap-2 text-sm text-primary cursor-pointer">
                    <input type="checkbox" checked={twIncludeJobFilters} onChange={(e) => setTwIncludeJobFilters(e.target.checked)} className="rounded" />
                    Include job filters
                  </label>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div>
                  <label className="block text-sm font-medium text-secondary mb-2">Since</label>
                  <input type="date" value={twSince} onChange={(e) => setTwSince(e.target.value)} className="input" />
                </div>
                <div>
                  <label className="block text-sm font-medium text-secondary mb-2">Until</label>
                  <input type="date" value={twUntil} onChange={(e) => setTwUntil(e.target.value)} className="input" />
                </div>
                <div>
                  <label className="block text-sm font-medium text-secondary mb-2">Location</label>
                  <input value={twLocation} onChange={(e) => setTwLocation(e.target.value)} placeholder="City or keyword" className="input" />
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
                <div>
                  <label className="block text-sm font-medium text-secondary mb-2">Min Likes</label>
                  <input type="number" value={twMinLikes} onChange={(e) => setTwMinLikes(parseInt(e.target.value || '0', 10))} className="input" />
                </div>
                <div>
                  <label className="block text-sm font-medium text-secondary mb-2">Min Retweets</label>
                  <input type="number" value={twMinRetweets} onChange={(e) => setTwMinRetweets(parseInt(e.target.value || '0', 10))} className="input" />
                </div>
                <div>
                  <label className="block text-sm font-medium text-secondary mb-2">Min Replies</label>
                  <input type="number" value={twMinReplies} onChange={(e) => setTwMinReplies(parseInt(e.target.value || '0', 10))} className="input" />
                </div>
                <div>
                  <label className="block text-sm font-medium text-secondary mb-2">Radius</label>
                  <input value={twRadius} onChange={(e) => setTwRadius(e.target.value)} placeholder="e.g., 50km" className="input" />
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-secondary mb-2">Synonyms (comma-separated)</label>
                  <input value={twSynonymsTerms} onChange={(e) => setTwSynonymsTerms(e.target.value)} placeholder="e.g., frontend engineer, react" className="input" />
                </div>
                <div>
                  <label className="block text-sm font-medium text-secondary mb-2">Synonyms per term</label>
                  <input type="number" value={twSynonymsPerTerm} onChange={(e) => setTwSynonymsPerTerm(parseInt(e.target.value || '0', 10))} className="input" />
                </div>
              </div>
            </div>
          )}

          <div className="flex items-center gap-3 flex-wrap">
            <button onClick={() => onTwitterAdvancedSearch(false)} disabled={twLoading} className="btn-primary min-w-[180px]">
              {twLoading ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" /> Searching…
                </>
              ) : (
                <>
                  <svg className="w-4 h-4" viewBox="0 0 24 24" fill="currentColor">
                    <path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z" />
                  </svg> X Search
                </>
              )}
            </button>
            <button onClick={() => onTwitterAdvancedSearch(true)} disabled={twLoading || !twNextCursor} className="btn-secondary">
              Load More
            </button>
            {twNextCursor && <span className="text-xs badge-primary">More results available</span>}
          </div>
        </section>

        {/* Results */}
        {results.length > 0 && (
          <section className="space-y-4 animate-slide-up" style={{ animationDelay: '0.4s' }}>
            <div className="flex items-center gap-3">
              <Briefcase className="w-5 h-5 text-accent" />
              <h3 className="text-lg font-semibold text-primary">
                {results.length} Job{results.length !== 1 ? 's' : ''} Found
              </h3>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
              {results.map((job) => {
                const reqs = Array.isArray(job.requirements_json)
                  ? job.requirements_json
                  : (typeof job.requirements_json === 'string' ? safeParseArray(job.requirements_json) : []);
                const isActive = active?.jobId === job.id;

                return (
                  <div key={job.id} className={`card p-6 space-y-4 ${isActive ? 'ring-2 ring-brand-500 dark:ring-brand-400' : ''}`}>
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex-1">
                        <h4 className="font-semibold text-lg text-primary mb-1">{job.title || 'Untitled Role'}</h4>
                        <p className="text-sm text-secondary flex items-center gap-2">
                          <Briefcase className="w-4 h-4" />
                          {job.company || 'Unknown Company'}
                        </p>
                        <div className="mt-2 flex flex-wrap gap-2">
                          <span className={`badge ${job.source === 'linkedin' ? 'badge-primary' :
                            job.source === 'twitter' ? 'badge-success' :
                              'badge-warning'
                            }`}>
                            {job.source === 'linkedin' && <Linkedin className="w-3 h-3" />}
                            {job.source === 'twitter' && <svg className="w-3 h-3" viewBox="0 0 24 24" fill="currentColor"><path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z" /></svg>}
                            {job.source === 'web' && <Globe className="w-3 h-3" />}
                            {job.source}
                          </span>
                          {(job.title?.includes('Job Post by') || job.title?.includes('Job Post at')) && (
                            <span className="badge badge-secondary text-xs">
                              👤 Personal Post
                            </span>
                          )}
                          {job.contact_email && (
                            <span className="badge badge-success text-xs">
                              ✉️ Contact Found
                            </span>
                          )}
                        </div>
                      </div>
                      {job.url && (
                        <a href={job.url} target="_blank" rel="noopener noreferrer" className="btn-ghost p-2">
                          <ExternalLink className="w-4 h-4" />
                        </a>
                      )}
                    </div>

                    {!!reqs?.length && (
                      <ul className="space-y-1.5 text-sm text-secondary">
                        {reqs.slice(0, 4).map((r, i) => (
                          <li key={i} className="flex items-start gap-2">
                            <CheckCircle2 className="w-4 h-4 mt-0.5 text-green-500 flex-shrink-0" />
                            <span>{r}</span>
                          </li>
                        ))}
                        {reqs.length > 4 && (
                          <li className="text-xs text-tertiary ml-6">+{reqs.length - 4} more requirements</li>
                        )}
                      </ul>
                    )}

                    {job.contact_email && (
                      <div className="flex items-center gap-2 text-sm text-secondary p-2 rounded-lg bg-secondary">
                        <Mail className="w-4 h-4" />
                        {job.contact_email}
                      </div>
                    )}

                    <div className="flex gap-2 pt-2 border-t border-primary">
                      {!isActive ? (
                        <button className="btn-primary flex-1" onClick={() => startApply(job)}>
                          <Send className="w-4 h-4" /> Apply
                        </button>
                      ) : (
                        <button className="btn-ghost flex-1" onClick={() => setActive(null)}>Close</button>
                      )}
                    </div>

                    {isActive && (
                      <div className="space-y-4 p-4 rounded-xl bg-secondary border border-primary animate-scale-in">
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                          <div>
                            <label className="block text-sm font-medium text-secondary mb-2">
                              Recipient Email
                              {active.toEmail && (
                                <span className="ml-2 text-xs badge-success">
                                  ✓ Auto-detected
                                </span>
                              )}
                            </label>
                            <input
                              value={active.toEmail}
                              onChange={(e) => setActive({ ...active, toEmail: e.target.value })}
                              placeholder="email@example.com"
                              className="input"
                            />
                            {active.toEmail && (
                              <p className="text-xs text-tertiary mt-1">
                                Email automatically found from job posting. You can edit if needed.
                              </p>
                            )}
                          </div>
                          <div>
                            <label className="block text-sm font-medium text-secondary mb-2">Style</label>
                            <select
                              value={active.style}
                              onChange={(e) => setActive({ ...active, style: e.target.value as any })}
                              className="select"
                            >
                              <option value="formal">Formal</option>
                              <option value="friendly">Friendly</option>
                              <option value="concise">Concise</option>
                              <option value="enthusiastic">Enthusiastic</option>
                            </select>
                          </div>
                        </div>

                        <div className="flex gap-2">
                          <button onClick={generateDraft} disabled={active.generating} className="btn-primary flex-1">
                            {active.generating ? (
                              <>
                                <Loader2 className="w-4 h-4 animate-spin" /> Generating…
                              </>
                            ) : (
                              <>
                                <Sparkles className="w-4 h-4" /> Generate Cover Letter
                              </>
                            )}
                          </button>
                          <button
                            onClick={() => setShowDrafts(!showDrafts)}
                            className="btn-secondary"
                            title="Manage Drafts"
                          >
                            <FolderOpen className="w-4 h-4" />
                          </button>
                        </div>

                        {active.coverText && (
                          <div className="space-y-2">
                            <label className="block text-sm font-medium text-secondary">Cover Letter Preview</label>
                            <pre className="p-4 rounded-xl bg-primary border border-primary text-sm text-primary whitespace-pre-wrap max-h-72 overflow-auto scrollbar-thin">
                              {active.coverText}
                            </pre>
                          </div>
                        )}

                        {/* Draft Management */}
                        {showDrafts && (
                          <div className="space-y-4 p-4 rounded-xl bg-secondary border border-primary animate-scale-in">
                            <div className="flex items-center justify-between">
                              <h4 className="text-lg font-semibold text-primary">Draft Management</h4>
                              <button
                                onClick={loadDrafts}
                                disabled={loadingDrafts}
                                className="btn-ghost btn-sm"
                              >
                                {loadingDrafts ? (
                                  <Loader2 className="w-4 h-4 animate-spin" />
                                ) : (
                                  <Edit3 className="w-4 h-4" />
                                )}
                                Refresh
                              </button>
                            </div>

                            {/* Save Draft Form */}
                            {active.coverText && (
                              <div className="space-y-3 p-3 rounded-lg bg-primary border border-primary">
                                <label className="block text-sm font-medium text-secondary">Save Current Draft</label>
                                <div className="flex gap-2">
                                  <input
                                    type="text"
                                    value={draftTitle}
                                    onChange={(e) => setDraftTitle(e.target.value)}
                                    placeholder="Draft title..."
                                    className="input flex-1"
                                  />
                                  <button
                                    onClick={saveDraft}
                                    disabled={savingDraft || !draftTitle.trim()}
                                    className="btn-primary"
                                  >
                                    {savingDraft ? (
                                      <Loader2 className="w-4 h-4 animate-spin" />
                                    ) : (
                                      <Save className="w-4 h-4" />
                                    )}
                                    Save
                                  </button>
                                </div>
                              </div>
                            )}

                            {/* Drafts List */}
                            <div className="space-y-2 max-h-64 overflow-auto scrollbar-thin">
                              {drafts.length === 0 ? (
                                <p className="text-sm text-secondary text-center py-4">No drafts saved yet</p>
                              ) : (
                                drafts.map((draft) => (
                                  <div key={draft.id} className="flex items-center justify-between p-3 rounded-lg bg-primary border border-primary">
                                    <div className="flex-1 min-w-0">
                                      <div className="flex items-center gap-2 mb-1">
                                        <h5 className="font-medium text-primary truncate">{draft.title}</h5>
                                        <span className={`badge badge-sm ${draft.style === 'formal' ? 'badge-primary' :
                                          draft.style === 'friendly' ? 'badge-success' :
                                            draft.style === 'concise' ? 'badge-warning' :
                                              'badge-secondary'
                                          }`}>
                                          {draft.style}
                                        </span>
                                      </div>
                                      <div className="text-xs text-secondary">
                                        {draft.job_title && draft.job_company && (
                                          <span>{draft.job_title} at {draft.job_company}</span>
                                        )}
                                        {draft.to_email && (
                                          <span className="ml-2">→ {draft.to_email}</span>
                                        )}
                                      </div>
                                      <div className="text-xs text-tertiary">
                                        Updated: {new Date(draft.updated_at).toLocaleDateString()}
                                      </div>
                                    </div>
                                    <div className="flex gap-1 ml-2">
                                      <button
                                        onClick={() => loadDraft(draft)}
                                        className="btn-ghost btn-sm p-1"
                                        title="Load Draft"
                                      >
                                        <FolderOpen className="w-4 h-4" />
                                      </button>
                                      <button
                                        onClick={() => deleteDraft(draft.id)}
                                        className="btn-ghost btn-sm p-1 text-red-500 hover:text-red-700"
                                        title="Delete Draft"
                                      >
                                        <Trash2 className="w-4 h-4" />
                                      </button>
                                    </div>
                                  </div>
                                ))
                              )}
                            </div>
                          </div>
                        )}

                        <div className="space-y-2">
                          {latest && (
                            <div className="flex items-center gap-2 text-sm text-secondary p-2 rounded-lg bg-secondary">
                              <FileText className="w-4 h-4" />
                              <span>Resume will be attached: {latest.original_filename}</span>
                            </div>
                          )}
                          <div className="flex gap-2">
                            <button onClick={sendApplication} disabled={active.sending || !active.coverText} className="btn-primary flex-1">
                              {active.sending ? (
                                <>
                                  <Loader2 className="w-4 h-4 animate-spin" /> Sending…
                                </>
                              ) : (
                                <>
                                  <Send className="w-4 h-4" /> Send Application
                                </>
                              )}
                            </button>
                            {active.coverText && (
                              <button
                                onClick={() => setShowDrafts(!showDrafts)}
                                className="btn-secondary"
                                title="Save as Draft"
                              >
                                <Save className="w-4 h-4" />
                              </button>
                            )}
                          </div>
                        </div>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </section>
        )}

        {ranOnce && !loading && results.length === 0 && (
          <div className="text-center py-12 card">
            <SearchIcon className="w-12 h-12 mx-auto text-tertiary mb-4" />
            <p className="text-secondary">No results found. Try refining your query or switching sources.</p>
          </div>
        )}
      </div>
    </>
  );
}

function safeParseArray(x?: string): string[] {
  try {
    const y = JSON.parse(x || '[]');
    return Array.isArray(y) ? y : [];
  } catch {
    return [];
  }
}
