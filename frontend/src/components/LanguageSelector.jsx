import { Globe } from 'lucide-react';
import { useI18n } from '../context/I18nContext.jsx';

const LANGUAGES = [
  { code: 'en', label: 'English' },
  { code: 'kok', label: 'कोंकणी (Konkani)' },
  { code: 'hi', label: 'हिन्दी (Hindi)' },
  { code: 'mr', label: 'मराठी (Marathi)' },
];

export default function LanguageSelector({ compact = false }) {
  const { lang, changeLanguage } = useI18n();

  return (
    <div className="inline-flex items-center gap-1.5 rounded-xl border border-pink-200 bg-white px-2.5 py-1.5 text-xs font-medium text-gray-700">
      <Globe className="h-3.5 w-3.5 text-pinkride-pink" />
      <select
        aria-label="Select language"
        value={lang}
        onChange={(e) => changeLanguage(e.target.value)}
        className="bg-transparent text-xs font-medium text-gray-700 outline-none cursor-pointer"
      >
        {LANGUAGES.map((l) => (
          <option key={l.code} value={l.code}>
            {compact ? l.code.toUpperCase() : l.label}
          </option>
        ))}
      </select>
    </div>
  );
}
