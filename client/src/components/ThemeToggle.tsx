import { Moon, Sun } from 'lucide-react';
import { useTheme } from '../hooks/useTheme';

export default function ThemeToggle() {
  const { theme, toggleTheme } = useTheme();

  return (
    <button
      onClick={toggleTheme}
      className="relative inline-flex items-center justify-center w-10 h-10 rounded-xl glass-panel hover:bg-mono-100 dark:hover:bg-mono-800 transition-all duration-200 group"
      aria-label="Toggle theme"
    >
      <Sun className="absolute w-5 h-5 text-mono-600 dark:text-mono-400 transition-all duration-300 rotate-0 scale-100 dark:rotate-90 dark:scale-0" />
      <Moon className="absolute w-5 h-5 text-mono-600 dark:text-mono-400 transition-all duration-300 rotate-90 scale-0 dark:rotate-0 dark:scale-100" />
    </button>
  );
}

