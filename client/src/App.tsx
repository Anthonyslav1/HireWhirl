import { useEffect, useState } from 'react';
import { ThemeProvider } from './hooks/useTheme';
import OnePage from './pages/OnePage';

export default function App() {
  const [me, setMe] = useState<{ user?: any; emailConnected?: boolean } | null>(null);

  useEffect(() => {
    fetch('/auth/me', { credentials: 'include' })
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => setMe(data))
      .catch(() => setMe(null));
  }, []);

  return (
    <ThemeProvider>
      <div className="min-h-screen gradient-hero">
        <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pb-16">
          <OnePage me={me} />
        </main>
      </div>
    </ThemeProvider>
  );
}
