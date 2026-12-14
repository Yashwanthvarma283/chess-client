import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react';
import {
  exchangeGoogleCode,
  fetchAuthConfig,
  fetchCurrentUser,
  fetchGoogleOAuthUrl,
  loginEmail,
  loginGoogle,
  logoutSession,
  setStoredAuthToken,
  signupEmail,
} from '../services/api';
import type { AuthUser } from '../types/chess';

type AuthModalTab = 'login' | 'signup';

const OAUTH_STATE_KEY = 'gambitai_google_oauth_state';
const OAUTH_RETURN_KEY = 'gambitai_google_oauth_return';

interface AuthContextValue {
  user: AuthUser | null;
  isLoading: boolean;
  googleClientId: string;
  googleOAuthCodeFlowEnabled: boolean;
  authModalOpen: boolean;
  authModalTab: AuthModalTab;
  authError: string | null;
  clearAuthError: () => void;
  openAuthModal: (tab?: AuthModalTab) => void;
  closeAuthModal: () => void;
  setUser: (user: AuthUser | null) => void;
  loginWithEmail: (email: string, password: string) => Promise<AuthUser>;
  signupWithEmail: (name: string, email: string, password: string) => Promise<AuthUser>;
  loginWithGoogle: (params: { credential?: string; accessToken?: string }) => Promise<AuthUser>;
  startGoogleRedirectLogin: () => Promise<void>;
  logout: () => Promise<void>;
  refreshUser: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [googleClientId, setGoogleClientId] = useState(
    () => (import.meta.env.VITE_GOOGLE_CLIENT_ID || '').trim(),
  );
  const [googleOAuthCodeFlowEnabled, setGoogleOAuthCodeFlowEnabled] = useState(false);
  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [authModalTab, setAuthModalTab] = useState<AuthModalTab>('login');
  const [authError, setAuthError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;

    async function bootstrap() {
      const cfgPromise = fetchAuthConfig().catch(() => ({
        googleClientId: '',
        googleOAuthCodeFlowEnabled: false,
      }));

      // Check if returning from Google OAuth 2.0 Authorization Code redirect
      const params = new URLSearchParams(window.location.search);
      const oauthCode = params.get('code');
      const oauthState = params.get('state');
      const oauthErr = params.get('error');

      if (oauthErr && window.location.pathname === '/login') {
        window.history.replaceState(null, '', '/openings');
        if (active) {
          setAuthError('Google sign-in was cancelled or denied.');
          setAuthModalOpen(true);
        }
      } else if (oauthCode && oauthState) {
        const expectedState = sessionStorage.getItem(OAUTH_STATE_KEY);
        const returnPath = sessionStorage.getItem(OAUTH_RETURN_KEY) || '/openings';
        sessionStorage.removeItem(OAUTH_STATE_KEY);
        sessionStorage.removeItem(OAUTH_RETURN_KEY);

        const cleanTarget =
          returnPath === '/login' || returnPath === '/signup' ? '/openings' : returnPath;
        window.history.replaceState(null, '', cleanTarget);
        window.dispatchEvent(new PopStateEvent('popstate'));

        if (!expectedState || expectedState !== oauthState) {
          if (active) {
            setAuthError('Google sign-in state mismatch. Please try again.');
            setAuthModalOpen(true);
          }
        } else {
          try {
            const redirectUri = `${window.location.origin}/login`;
            const res = await exchangeGoogleCode({ code: oauthCode, redirectUri });
            if (active) {
              setStoredAuthToken(res.token);
              setUser(res.user);
              setAuthModalOpen(false);
              setAuthError(null);
            }
            const cfg = await cfgPromise;
            if (active) {
              if (cfg.googleClientId) setGoogleClientId(cfg.googleClientId);
              setGoogleOAuthCodeFlowEnabled(cfg.googleOAuthCodeFlowEnabled);
              setIsLoading(false);
            }
            return;
          } catch (err) {
            if (active) {
              setAuthError(
                err instanceof Error ? err.message : 'Google authentication failed',
              );
              setAuthModalOpen(true);
            }
          }
        }
      }

      const [cfg, me] = await Promise.all([
        cfgPromise,
        fetchCurrentUser().catch(() => null),
      ]);
      if (!active) return;
      if (cfg.googleClientId) setGoogleClientId(cfg.googleClientId);
      setGoogleOAuthCodeFlowEnabled(cfg.googleOAuthCodeFlowEnabled);
      setUser(me);
      setIsLoading(false);
    }

    void bootstrap();
    return () => {
      active = false;
    };
  }, []);

  const openAuthModal = useCallback((tab: AuthModalTab = 'login') => {
    setAuthModalTab(tab);
    setAuthModalOpen(true);
  }, []);

  const closeAuthModal = useCallback(() => {
    setAuthModalOpen(false);
    setAuthError(null);
  }, []);

  const clearAuthError = useCallback(() => {
    setAuthError(null);
  }, []);

  const handleAuthSuccess = useCallback((token: string, nextUser: AuthUser) => {
    setStoredAuthToken(token);
    setUser(nextUser);
    setAuthModalOpen(false);
    setAuthError(null);
    return nextUser;
  }, []);

  const loginWithEmailFn = useCallback(
    async (email: string, password: string) => {
      const res = await loginEmail({ email, password });
      return handleAuthSuccess(res.token, res.user);
    },
    [handleAuthSuccess],
  );

  const signupWithEmailFn = useCallback(
    async (name: string, email: string, password: string) => {
      const res = await signupEmail({ name, email, password });
      return handleAuthSuccess(res.token, res.user);
    },
    [handleAuthSuccess],
  );

  const loginWithGoogleFn = useCallback(
    async (params: { credential?: string; accessToken?: string }) => {
      const res = await loginGoogle(params);
      return handleAuthSuccess(res.token, res.user);
    },
    [handleAuthSuccess],
  );

  const startGoogleRedirectLogin = useCallback(async () => {
    const state =
      typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
        ? crypto.randomUUID()
        : `${Date.now()}-${Math.random().toString(36).slice(2)}`;
    sessionStorage.setItem(OAUTH_STATE_KEY, state);
    sessionStorage.setItem(
      OAUTH_RETURN_KEY,
      `${window.location.pathname}${window.location.search}`,
    );
    const redirectUri = `${window.location.origin}/login`;
    const { url } = await fetchGoogleOAuthUrl({ redirectUri, state });
    window.location.assign(url);
  }, []);

  const logout = useCallback(async () => {
    await logoutSession();
    setUser(null);
  }, []);

  const refreshUser = useCallback(async () => {
    const me = await fetchCurrentUser().catch(() => null);
    setUser(me);
  }, []);

  return (
    <AuthContext.Provider
      value={{
        user,
        isLoading,
        googleClientId,
        googleOAuthCodeFlowEnabled,
        authModalOpen,
        authModalTab,
        authError,
        clearAuthError,
        openAuthModal,
        closeAuthModal,
        setUser,
        loginWithEmail: loginWithEmailFn,
        signupWithEmail: signupWithEmailFn,
        loginWithGoogle: loginWithGoogleFn,
        startGoogleRedirectLogin,
        logout,
        refreshUser,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used inside AuthProvider');
  }
  return ctx;
}
