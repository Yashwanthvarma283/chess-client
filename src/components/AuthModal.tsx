import { useEffect, useRef, useState } from 'react';
import { Loader2, Lock, Mail, User as UserIcon, X } from 'lucide-react';
import { useAuth } from '../context/AuthContext';

declare global {
  interface Window {
    google?: {
      accounts?: {
        id?: {
          initialize: (config: {
            client_id: string;
            callback: (response: { credential?: string }) => void;
          }) => void;
          renderButton: (
            parent: HTMLElement,
            options: Record<string, unknown>,
          ) => void;
        };
      };
    };
  }
}

let gsiScriptPromise: Promise<void> | null = null;

function loadGoogleIdentityScript(): Promise<void> {
  if (window.google?.accounts?.id) return Promise.resolve();
  if (gsiScriptPromise) return gsiScriptPromise;

  gsiScriptPromise = new Promise((resolve, reject) => {
    const existing = document.querySelector<HTMLScriptElement>('script[data-gsi-client="true"]');
    if (existing) {
      existing.addEventListener('load', () => resolve());
      existing.addEventListener('error', () => reject(new Error('Failed to load Google Sign-In')));
      return;
    }
    const script = document.createElement('script');
    script.src = 'https://accounts.google.com/gsi/client';
    script.async = true;
    script.defer = true;
    script.dataset.gsiClient = 'true';
    script.onload = () => resolve();
    script.onerror = () => reject(new Error('Failed to load Google Sign-In'));
    document.head.appendChild(script);
  });

  return gsiScriptPromise;
}

export function AuthModal() {
  const {
    authModalOpen,
    authModalTab,
    authError,
    clearAuthError,
    closeAuthModal,
    googleClientId,
    googleOAuthCodeFlowEnabled,
    loginWithEmail,
    signupWithEmail,
    loginWithGoogle,
    startGoogleRedirectLogin,
  } = useAuth();

  const [tab, setTab] = useState<'login' | 'signup'>(authModalTab);
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [gsiReady, setGsiReady] = useState(false);
  const googleBtnRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    setTab(authModalTab);
    setError(authError);
  }, [authError, authModalTab, authModalOpen]);

  useEffect(() => {
    if (!authModalOpen || !googleClientId) {
      setGsiReady(false);
      return;
    }

    let cancelled = false;
    loadGoogleIdentityScript()
      .then(() => {
        if (cancelled || !window.google?.accounts?.id || !googleBtnRef.current) return;
        window.google.accounts.id.initialize({
          client_id: googleClientId,
          callback: async (response) => {
            if (!response.credential) return;
            setError(null);
            setSubmitting(true);
            try {
              await loginWithGoogle({ credential: response.credential });
            } catch (err) {
              setError(err instanceof Error ? err.message : 'Google sign-in failed');
            } finally {
              setSubmitting(false);
            }
          },
        });
        googleBtnRef.current.innerHTML = '';
        window.google.accounts.id.renderButton(googleBtnRef.current, {
          theme: 'outline',
          size: 'large',
          shape: 'rectangular',
          width: 340,
          text: tab === 'signup' ? 'signup_with' : 'continue_with',
        });
        setGsiReady(true);
      })
      .catch(() => {
        if (!cancelled) setGsiReady(false);
      });

    return () => {
      cancelled = true;
    };
  }, [authModalOpen, googleClientId, loginWithGoogle, tab]);

  if (!authModalOpen) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      if (tab === 'signup') {
        await signupWithEmail(name, email, password);
      } else {
        await loginWithEmail(email, password);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Authentication failed');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 p-4 backdrop-blur-[2px]"
      onClick={closeAuthModal}
    >
      <div
        className="w-full max-w-md rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-container)] p-6 shadow-2xl space-y-5"
        onClick={(e) => e.stopPropagation()}
        role="dialog"
        aria-modal="true"
        aria-label="Account authentication"
      >
        <div className="flex items-start justify-between gap-3">
          <div>
            <h2 className="font-headline text-xl font-bold text-[var(--text-primary)]">
              {tab === 'signup' ? 'Create your account' : 'Sign in to GambitAI'}
            </h2>
            <p className="text-xs text-[var(--text-secondary)] mt-0.5">
              Connect your Chess.com profile, import your games, and analyze them with Stockfish &amp; AI.
            </p>
          </div>
          <button
            type="button"
            onClick={closeAuthModal}
            aria-label="Close authentication modal"
            className="p-1.5 rounded text-[var(--text-secondary)] hover:bg-[var(--bg-container-high)] hover:text-[var(--text-primary)]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Tabs */}
        <div className="grid grid-cols-2 rounded-lg bg-[var(--bg-container-low)] border border-[var(--border-subtle)] p-1">
          <button
            type="button"
            onClick={() => {
              setTab('login');
              setError(null);
            }}
            className={`rounded-md py-1.5 text-xs font-semibold transition ${
              tab === 'login'
                ? 'bg-[var(--accent-primary)] text-[var(--accent-on-primary)]'
                : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
            }`}
          >
            Sign In
          </button>
          <button
            type="button"
            onClick={() => {
              setTab('signup');
              setError(null);
            }}
            className={`rounded-md py-1.5 text-xs font-semibold transition ${
              tab === 'signup'
                ? 'bg-[var(--accent-primary)] text-[var(--accent-on-primary)]'
                : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
            }`}
          >
            Sign Up
          </button>
        </div>

        {/* Google Sign-In Section */}
        <div className="space-y-2">
          {googleClientId && (
            <div className="flex flex-col items-center">
              <div ref={googleBtnRef} className="min-h-[42px] flex items-center justify-center" />
              {!gsiReady && (
                <div className="text-xs text-[var(--text-muted)] py-1">
                  Loading Google Sign-In...
                </div>
              )}
            </div>
          )}

          {(!googleClientId || !gsiReady || googleOAuthCodeFlowEnabled) && (
            <button
              type="button"
              disabled={submitting}
              onClick={async () => {
                clearAuthError();
                setError(null);
                if (googleOAuthCodeFlowEnabled) {
                  setSubmitting(true);
                  try {
                    await startGoogleRedirectLogin();
                  } catch (err) {
                    setError(
                      err instanceof Error ? err.message : 'Unable to start Google Sign-In',
                    );
                    setSubmitting(false);
                  }
                } else {
                  setError(
                    'Google OAuth Client ID is not configured yet. Add GOOGLE_CLIENT_ID and GOOGLE_CLIENT_SECRET in server/.env (and VITE_GOOGLE_CLIENT_ID in client/.env).',
                  );
                }
              }}
              className="w-full inline-flex items-center justify-center gap-2.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-container-high)] px-4 py-2 text-xs font-semibold text-[var(--text-primary)] hover:border-[var(--accent-primary)] disabled:opacity-50 transition"
            >
              <svg className="h-4 w-4" viewBox="0 0 24 24" aria-hidden="true">
                <path
                  fill="#4285F4"
                  d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17Z"
                />
                <path
                  fill="#34A853"
                  d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.11-6.72-4.96H1.29v3.14C3.26 21.3 7.31 24 12 24Z"
                />
                <path
                  fill="#FBBC05"
                  d="M5.28 14.24c-.24-.72-.38-1.49-.38-2.24s.14-1.52.38-2.24V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.99-3.14Z"
                />
                <path
                  fill="#EA4335"
                  d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.99 3.14c.95-2.85 3.6-4.96 6.72-4.96Z"
                />
              </svg>
              <span>
                {googleClientId
                  ? 'Sign in via Google OAuth Page'
                  : 'Continue with Google'}
              </span>
            </button>
          )}
        </div>

        <div className="relative flex items-center">
          <div className="flex-1 border-t border-[var(--border-subtle)]" />
          <span className="px-3 text-[11px] uppercase tracking-wider text-[var(--text-muted)]">
            or with email
          </span>
          <div className="flex-1 border-t border-[var(--border-subtle)]" />
        </div>

        <form onSubmit={handleSubmit} className="space-y-3">
          {tab === 'signup' && (
            <label className="block space-y-1">
              <span className="text-xs font-semibold text-[var(--text-secondary)]">Name</span>
              <div className="relative">
                <UserIcon className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-[var(--text-muted)]" />
                <input
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Your display name"
                  className="w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-container-highest)] pl-9 pr-3 py-2 text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:border-[var(--accent-primary)] focus:outline-none"
                />
              </div>
            </label>
          )}

          <label className="block space-y-1">
            <span className="text-xs font-semibold text-[var(--text-secondary)]">Email</span>
            <div className="relative">
              <Mail className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-[var(--text-muted)]" />
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@example.com"
                className="w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-container-highest)] pl-9 pr-3 py-2 text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:border-[var(--accent-primary)] focus:outline-none"
              />
            </div>
          </label>

          <label className="block space-y-1">
            <span className="text-xs font-semibold text-[var(--text-secondary)]">Password</span>
            <div className="relative">
              <Lock className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-[var(--text-muted)]" />
              <input
                type="password"
                required
                minLength={6}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="At least 6 characters"
                className="w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-container-highest)] pl-9 pr-3 py-2 text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:border-[var(--accent-primary)] focus:outline-none"
              />
            </div>
          </label>

          {error && (
            <div className="rounded-lg border border-rose-500/40 bg-rose-500/10 px-3 py-2 text-xs text-rose-400">
              {error}
            </div>
          )}

          <button
            type="submit"
            disabled={submitting}
            className="w-full inline-flex items-center justify-center gap-2 rounded-lg bg-[var(--accent-primary)] text-[var(--accent-on-primary)] py-2.5 text-sm font-semibold hover:opacity-90 disabled:opacity-50 transition"
          >
            {submitting && <Loader2 className="h-4 w-4 animate-spin" />}
            <span>{tab === 'signup' ? 'Create Account' : 'Sign In'}</span>
          </button>
        </form>
      </div>
    </div>
  );
}
