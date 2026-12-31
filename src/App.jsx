import { useState, useEffect, useRef } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  ShieldCheck,
  Sparkles,
  CheckCircle2,
  Zap,
  Check,
  Lock,
  X,
  AlertCircle,
  RefreshCw,
  Clock,
  Server,
  Globe,
  User,
  Copy,
  Phone,
  Mail,
  Key,
  Send,
  Gift,
  Share2,
} from 'lucide-react';
import confetti from 'canvas-confetti';
import { registerWaitlistUser, supabase } from './lib/supabase';
import {
  isLtdReserveEnabled,
  submitReservation,
  validateEmailFormat,
  CONFIRMATION_MESSAGE,
} from './lib/ltdReservation';
import { useWaitlistStats, getTierWavePrice, isWaitlistStatsEnabled } from './lib/waitlistStats';
import { calculateWaveMetrics } from './lib/waveMetrics';
import { Pricing } from './components/Pricing';
import { getPricingPlans, MODAL_TIERS } from './lib/pricingPlans';
import { Navbar, GhostIcon } from './components/Navbar';
import { PricingPage } from './components/PricingPage';
import { LegalPolicyView } from './components/LegalPolicyView';
import { Footer } from './components/Footer';
import Comparison from './components/Comparison';
import LtdBanner from './components/LtdBanner';
import Faq from './components/Faq';
import { AgencyPage } from './components/AgencyPage';
import { BlogIndexPage } from './components/blog/BlogIndexPage';
import { BlogArticlePage } from './components/blog/BlogArticlePage';
import { BlogAdminPage } from './components/blog/BlogAdminPage';
import { PilotModal } from './components/PilotModal';
import { PrebookingReferralSection } from './components/PrebookingReferralSection';
import { PrebookingTimelineNote } from './components/PrebookingTimelineNote';
import { ChromeIcon } from './components/ChromeIcon';
import { CHROME_EXTENSION_URL } from './lib/constants';
import {
  appendAttributionParams,
  isSignupHref,
  extractAttributionParams,
  generateGhostleadCode,
  extractCleanPromoCode,
  copyTextToClipboard,
  normalizeReferralCode,
  isValidReferralCode,
  normalizePromoCode,
  isValidPromoCode,
} from './lib/referralLinks';
import {
  PATTERN_ONLY_NOTE,
  SANDBOX_MAX_CHECKS,
  SANDBOX_MESSAGES,
  TURNSTILE_SCRIPT_URL,
  classifyEmailDeliverability,
  computeSandboxChecksCount,
  createTurnstileController,
  extractSingleTopCandidate,
  getFindEmailPresentation,
  normalizeFindEmailResult,
} from './lib/findEmailResult';

export { Pricing, Navbar, PricingPage, LegalPolicyView, Footer, GhostIcon, AgencyPage, PilotModal };

// API Base URL (defaults to production backend)
const API_BASE_URL = (import.meta.env.VITE_API_BASE_URL || import.meta.env.NEXT_PUBLIC_API_BASE_URL || import.meta.env.VITE_BACKEND_URL || 'https://api.ghostlead.co').trim().replace(/\/+$/, '');

// Cloudflare Turnstile site key (name only; no value in code)
const TURNSTILE_SITE_KEY = String(import.meta.env.VITE_TURNSTILE_SITE_KEY || '').trim();

let turnstileScriptPromise = null;
function loadTurnstileScript() {
  if (typeof window === 'undefined' || typeof document === 'undefined') {
    return Promise.reject(new Error('Turnstile unavailable'));
  }
  if (window.turnstile) {
    return Promise.resolve(window.turnstile);
  }
  if (turnstileScriptPromise) {
    return turnstileScriptPromise;
  }

  turnstileScriptPromise = new Promise((resolve, reject) => {
    const existingScript = document.querySelector(
      'script[src^="https://challenges.cloudflare.com/turnstile/v0/api.js"]'
    );
    if (existingScript) {
      if (window.turnstile) {
        resolve(window.turnstile);
        return;
      }
      existingScript.addEventListener(
        'load',
        () => {
          if (window.turnstile) {
            resolve(window.turnstile);
          } else {
            turnstileScriptPromise = null;
            reject(new Error('Turnstile failed to initialize'));
          }
        },
        { once: true }
      );
      existingScript.addEventListener(
        'error',
        () => {
          turnstileScriptPromise = null;
          reject(new Error('Turnstile script failed to load'));
        },
        { once: true }
      );
      return;
    }

    const script = document.createElement('script');
    script.src = TURNSTILE_SCRIPT_URL;
    script.async = true;
    script.defer = true;
    script.onload = () => {
      if (window.turnstile) {
        resolve(window.turnstile);
      } else {
        turnstileScriptPromise = null;
        reject(new Error('Turnstile failed to initialize'));
      }
    };
    script.onerror = () => {
      turnstileScriptPromise = null;
      reject(new Error('Turnstile script failed to load'));
    };
    document.head.appendChild(script);
  });

  return turnstileScriptPromise;
}

// Safe in-memory store for sandbox demo counter (avoids persistent storage and PII)
const sandboxMemoryStore = new Map();
const getSandboxStore = (key) => sandboxMemoryStore.get(key) ?? null;
const setSandboxStore = (key, val) => { sandboxMemoryStore.set(key, String(val)); };

// 24-Hour Rolling Sandbox Window
const SANDBOX_WINDOW_MS = 24 * 60 * 60 * 1000;
const CHECKS_COUNT_KEY = 'ghostlead_sandbox_checks_count';
const LAST_RESET_KEY = 'ghostlead_sandbox_last_reset';

// Performance-optimized 60FPS cubic bezier easing & spring physics
const FAST_EASE = [0.16, 1, 0.3, 1];
const FAST_TRANSITION = { duration: 0.25, ease: FAST_EASE };
const MODAL_SPRING = { type: 'spring', stiffness: 280, damping: 26 };

export default function App() {
  // Sandbox State
  const [domain, setDomain] = useState('automexiaai.in');
  const [sandboxTab, setSandboxTab] = useState('find-email');
  const [findFullName, setFindFullName] = useState('Patrick Collison');
  const [findDomain, setFindDomain] = useState('stripe.com');
  const [isFindingEmail, setIsFindingEmail] = useState(false);
  const [emailResult, setEmailResult] = useState(null);
  const [emailError, setEmailError] = useState(null);
  const [copiedEmail, setCopiedEmail] = useState(null);
  // 24-Hour Rolling Reset Window State
  const [lastReset, setLastReset] = useState(() => {
    try {
      const now = Date.now();
      const savedReset = getSandboxStore(LAST_RESET_KEY);
      if (savedReset !== null) {
        const parsed = parseInt(savedReset, 10);
        if (!isNaN(parsed) && parsed > 0) {
          if (now - parsed >= SANDBOX_WINDOW_MS) {
            setSandboxStore(CHECKS_COUNT_KEY, '0');
            setSandboxStore(LAST_RESET_KEY, now.toString());
            return now;
          }
          return parsed;
        }
      }
      const savedCount = getSandboxStore(CHECKS_COUNT_KEY);
      if (savedCount !== null && parseInt(savedCount, 10) > 0) {
        setSandboxStore(LAST_RESET_KEY, now.toString());
        return now;
      }
    } catch {
      // storage unavailable
    }
    return null;
  });

  const [checksCount, setChecksCount] = useState(() => {
    try {
      const now = Date.now();
      const savedReset = getSandboxStore(LAST_RESET_KEY);
      if (savedReset !== null) {
        const parsedReset = parseInt(savedReset, 10);
        if (!isNaN(parsedReset) && parsedReset > 0) {
          if (now - parsedReset >= SANDBOX_WINDOW_MS) {
            return 0;
          }
        }
      }
      const saved = getSandboxStore(CHECKS_COUNT_KEY);
      if (saved !== null) {
        const parsed = parseInt(saved, 10);
        if (!isNaN(parsed)) {
          return Math.max(0, Math.min(5, parsed));
        }
      }
    } catch {
      // storage unavailable
    }
    return 0;
  });

  const [currentTime, setCurrentTime] = useState(() => Date.now());

  // 24-Hour Rolling Window Live Timer & Automatic Expiration Unlock
  useEffect(() => {
    const timer = setInterval(() => {
      const now = Date.now();
      setCurrentTime(now);

      if (lastReset) {
        if (now - lastReset >= SANDBOX_WINDOW_MS) {
          setChecksCount(0);
          setLastReset(now);
          try {
            setSandboxStore(CHECKS_COUNT_KEY, '0');
            setSandboxStore(LAST_RESET_KEY, now.toString());
          } catch {
            // storage fallback
          }
        }
      }
    }, 1000);

    return () => clearInterval(timer);
  }, [lastReset]);

  const isLimitReached = checksCount >= 5;
  const remainingMs = lastReset ? Math.max(0, SANDBOX_WINDOW_MS - (currentTime - lastReset)) : SANDBOX_WINDOW_MS;
  const remainingTotalSeconds = Math.floor(remainingMs / 1000);
  const countdownHours = Math.floor(remainingTotalSeconds / 3600);
  const countdownMinutes = Math.floor((remainingTotalSeconds % 3600) / 60);

  const [isVerifying, setIsVerifying] = useState(false);
  const [verifyStep, setVerifyStep] = useState(0);
  const [verifyError, setVerifyError] = useState(null);
  const [verifyResult, setVerifyResult] = useState(null);
  const turnstileContainerRef = useRef(null);
  const turnstileControllerRef = useRef(null);

  const getTurnstileController = () => {
    if (!turnstileControllerRef.current) {
      turnstileControllerRef.current = createTurnstileController({
        getSiteKey: () => TURNSTILE_SITE_KEY,
        loadScript: loadTurnstileScript,
        getContainer: () => turnstileContainerRef.current,
      });
    }
    return turnstileControllerRef.current;
  };

  useEffect(() => {
    if (TURNSTILE_SITE_KEY) {
      loadTurnstileScript().catch(() => {
        // Retry cleanly on submit if initial script preload fails
      });
    }
    return () => {
      turnstileControllerRef.current?.remove();
    };
  }, []);

  // Feature Flag: LTD Reserve Enabled (default false)
  const ltdReserveEnabled = isLtdReserveEnabled();
  // Feature Flag: Waitlist Stats Polling Enabled (default false; only exact 'true' enables)
  const waitlistStatsEnabled = isWaitlistStatsEnabled();

  // Flag True: Poll GET {API}/billing/waitlist-stats (Supabase count bypassed)
  const { stats: waitlistStats } = useWaitlistStats({
    isEnabled: waitlistStatsEnabled,
    apiBaseUrl: API_BASE_URL,
  });

  // Dynamic modal tiers derived from pricingPlans.js (source of truth) and reactive to per-tier active waves
  const activeModalTiers = ltdReserveEnabled
    ? [
        {
          id: 'Solo',
          name: 'Solo',
          anchor: `$${getTierWavePrice('solo', waitlistStats?.tiers?.solo?.wave || 1).anchor}`,
          price: getTierWavePrice('solo', waitlistStats?.tiers?.solo?.wave || 1).price,
          credits: '6,000 Credits',
          soldOut: Boolean(waitlistStats?.tiers?.solo?.closed),
        },
        {
          id: 'Pro',
          name: 'Pro',
          anchor: `$${getTierWavePrice('pro', waitlistStats?.tiers?.pro?.wave || 1).anchor}`,
          price: getTierWavePrice('pro', waitlistStats?.tiers?.pro?.wave || 1).price,
          credits: '16,000 Credits',
          popular: true,
          soldOut: Boolean(waitlistStats?.tiers?.pro?.closed && !waitlistStats?.overflow?.open),
        },
        {
          id: 'Agency',
          name: 'Agency',
          anchor: `$${getTierWavePrice('agency', waitlistStats?.tiers?.agency?.wave || 1).anchor}`,
          price: getTierWavePrice('agency', waitlistStats?.tiers?.agency?.wave || 1).price,
          credits: '45,000 Credits',
          soldOut: Boolean(waitlistStats?.tiers?.agency?.closed && !waitlistStats?.overflow?.open),
        },
      ]
    : MODAL_TIERS;

  // Live Waitlist Total Count from Supabase (Legacy path when flag is false)
  const [totalCount, setTotalCount] = useState(0);

  useEffect(() => {
    // When flag is true, NO code path may call Supabase for waitlist counts
    if (ltdReserveEnabled) {
      return;
    }

    let isMounted = true;

    async function fetchWaitlistCount() {
      try {
        if (!supabase) {
          if (isMounted) setTotalCount(0);
          return;
        }

        const { count, error } = await supabase
          .from('waitlist')
          .select('*', { count: 'exact', head: true });

        if (error) {
          if (isMounted) setTotalCount(0);
          return;
        }

        if (isMounted) {
          setTotalCount(typeof count === 'number' ? count : 0);
        }
      } catch {
        if (isMounted) setTotalCount(0);
      }
    }

    fetchWaitlistCount();

    return () => {
      isMounted = false;
    };
  }, [ltdReserveEnabled]);

  const waveMetrics = calculateWaveMetrics(totalCount);
  const pricingPlans = getPricingPlans(totalCount);

  // Dedicated Routing View State ('home' | 'pricing' | 'legal' | 'agency' | 'blog' | 'blog-post' | 'admin-blog')
  const parseRouteFromLocation = () => {
    if (typeof window !== 'undefined') {
      const rawPath = window.location.pathname;
      const path = rawPath.toLowerCase();
      const hash = window.location.hash.toLowerCase();
      if ((path === '/' || path === '') && hash === '#dfy-agency') {
        window.history.replaceState({ view: 'agency' }, '', appendAttributionParams('/agency'));
        return { view: 'agency', blogSlug: '' };
      }
      if (path === '/admin/blog' || path === '/admin/blog/') {
        return { view: 'admin-blog', blogSlug: '' };
      }
      if (path === '/blog' || path === '/blog/') {
        return { view: 'blog', blogSlug: '' };
      }
      const blogMatch = rawPath.match(/^\/blog\/([^/]+)\/?$/i);
      if (blogMatch) {
        return { view: 'blog-post', blogSlug: decodeURIComponent(blogMatch[1]).toLowerCase() };
      }
      if (path === '/agency' || path === '/agency/') {
        return { view: 'agency', blogSlug: '' };
      }
      if (path === '/pricing' || path === '/pricing/') {
        return { view: 'pricing', blogSlug: '' };
      }
      if (
        path === '/legal' || path === '/legal/' ||
        path === '/terms' || path === '/terms/' ||
        path === '/privacy' || path === '/privacy/' ||
        path === '/refund' || path === '/refund/'
      ) {
        return { view: 'legal', blogSlug: '' };
      }
    }
    return { view: 'home', blogSlug: '' };
  };

  const initialRoute = parseRouteFromLocation();
  const [currentView, setCurrentView] = useState(initialRoute.view);
  const [currentBlogSlug, setCurrentBlogSlug] = useState(initialRoute.blogSlug);

  // Synchronize browser history and popstate navigation
  useEffect(() => {
    const handlePopState = () => {
      if (typeof window !== 'undefined') {
        const nextRoute = parseRouteFromLocation();
        setCurrentView(nextRoute.view);
        setCurrentBlogSlug(nextRoute.blogSlug);
      }
    };

    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, []);

  // Manage document title for /agency view with clean restore on leaving
  useEffect(() => {
    if (currentView === 'agency') {
      const prevTitle = document.title;
      document.title = 'GhostLead for Agencies — Done-For-You Data Desk';
      return () => {
        document.title = prevTitle;
      };
    }
  }, [currentView]);

  // Handle auto-scroll to specific section on view change or direct deep link load
  useEffect(() => {
    if (typeof window !== 'undefined') {
      const path = window.location.pathname.toLowerCase();
      const hash = window.location.hash.toLowerCase();
      if ((path === '/' || path === '') && hash === '#dfy-agency') {
        window.history.replaceState({ view: 'agency' }, '', appendAttributionParams('/agency'));
        window.scrollTo({ top: 0, behavior: 'instant' });
        return;
      }
      let targetSelector = hash;
      if (currentView === 'legal' && !targetSelector) {
        if (path.includes('/terms')) targetSelector = '#terms';
        else if (path.includes('/refund')) targetSelector = '#refund';
        else if (path.includes('/privacy')) targetSelector = '#privacy';
      }
      if (targetSelector && targetSelector !== '#dfy-agency') {
        setTimeout(() => {
          const el = document.querySelector(targetSelector);
          if (el) {
            el.scrollIntoView({ behavior: 'smooth' });
          } else {
            window.scrollTo({ top: 0, behavior: 'instant' });
          }
        }, 100);
      } else {
        window.scrollTo({ top: 0, behavior: 'instant' });
      }
    }
  }, [currentView]);

  const navigateTo = (view, hash = '') => {
    if (hash === '#dfy-agency' || view === 'agency') {
      view = 'agency';
      hash = '';
    }
    setCurrentView(view);

    let targetPathname = '/';
    if (view === 'pricing') {
      targetPathname = '/pricing';
      setCurrentBlogSlug('');
    } else if (view === 'agency') {
      targetPathname = '/agency';
      setCurrentBlogSlug('');
    } else if (view === 'blog') {
      targetPathname = '/blog';
      setCurrentBlogSlug('');
    } else if (view === 'blog-post') {
      const slug = String(hash || '').replace(/^\/+/, '').toLowerCase();
      targetPathname = slug ? `/blog/${slug}` : '/blog';
      setCurrentBlogSlug(slug);
      hash = '';
    } else if (view === 'admin-blog') {
      targetPathname = '/admin/blog';
      setCurrentBlogSlug('');
    } else if (view === 'legal') {
      setCurrentBlogSlug('');
      if (hash === '#terms') {
        targetPathname = '/terms';
      } else if (hash === '#refund') {
        targetPathname = '/refund';
      } else {
        targetPathname = '/privacy';
      }
    } else {
      setCurrentBlogSlug('');
    }

    const targetUrl = appendAttributionParams(hash ? `${targetPathname}${hash}` : targetPathname);

    if (typeof window !== 'undefined') {
      if (window.location.pathname !== targetPathname) {
        window.history.pushState({ view }, '', targetUrl);
      } else if (hash) {
        window.history.replaceState({ view }, '', targetUrl);
      } else if (window.location.hash) {
        window.history.pushState({ view }, '', targetUrl);
      }

      const scrollTarget = hash || (targetPathname === '/terms' ? '#terms' : targetPathname === '/refund' ? '#refund' : targetPathname === '/privacy' ? '#privacy' : '');
      if (scrollTarget) {
        setTimeout(() => {
          const el = document.querySelector(scrollTarget);
          if (el) {
            el.scrollIntoView({ behavior: 'smooth' });
          } else {
            window.scrollTo({ top: 0, behavior: 'smooth' });
          }
        }, 60);
      } else {
        window.scrollTo({ top: 0, behavior: 'smooth' });
      }
    }
  };

  // DFY Pilot Modal State
  const [isPilotModalOpen, setIsPilotModalOpen] = useState(false);
  const [pilotTier, setPilotTier] = useState('growth');

  const openPilotModal = (tierId = 'growth') => {
    setPilotTier(tierId || 'growth');
    setIsPilotModalOpen(true);
  };

  // Modal State
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [modalHeadline, setModalHeadline] = useState("Lock Your Early Founder Access");
  const [isLimitGateModal, setIsLimitGateModal] = useState(false);
  const [selectedTier, setSelectedTier] = useState('Pro');
  const [emailInput, setEmailInput] = useState('');
  const [activeAttribution] = useState(() => extractAttributionParams());
  const [referralInput, setReferralInput] = useState(() => normalizeReferralCode(activeAttribution.ref || ''));
  const [appliedReferralCode, setAppliedReferralCode] = useState(null);
  const activePromoCode = isValidPromoCode(activeAttribution.promo) ? normalizePromoCode(activeAttribution.promo) : '';
  const [appliedPromoCode, setAppliedPromoCode] = useState(null);
  const activeFormReferralCode = isValidReferralCode(referralInput) ? normalizeReferralCode(referralInput) : '';
  const normalizedAppliedReferralCode = normalizeReferralCode(appliedReferralCode);
  const normalizedAppliedPromoCode = normalizePromoCode(appliedPromoCode);
  const [prebookingCode, setPrebookingCode] = useState('');
  const [copiedCode, setCopiedCode] = useState(false);
  const [isSubmitted, setIsSubmitted] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState(null);
  const [isDuplicate, setIsDuplicate] = useState(false);
  const [reservationToken, setReservationToken] = useState('#GL-EB-024');

  const handleCopyPrebookingCode = async () => {
    const cleanCode = extractCleanPromoCode(prebookingCode);
    if (!cleanCode) return;
    const ok = await copyTextToClipboard(cleanCode);
    if (ok) {
      setCopiedCode(true);
      setTimeout(() => {
        setCopiedCode(false);
      }, 2000);
    }
  };

  // Isolated 60FPS Confetti
  const triggerConfettiCelebration = () => {
    try {
      confetti({
        particleCount: 65,
        spread: 60,
        origin: { y: 0.6 },
        colors: ['#4F46E5', '#10B981', '#F59E0B', '#6366F1', '#EC4899'],
        disableForReducedMotion: true,
        ticks: 180,
        scalar: 0.95,
      });
    } catch {
      // fallback
    }
  };

  const openModal = (tier = 'Pro', customHeadline = null) => {
    const matchedTier = MODAL_TIERS.find(
      (t) => t.id.toLowerCase() === String(tier || '').toLowerCase()
    );
    setSelectedTier(matchedTier ? matchedTier.id : 'Pro');
    const defaultHeadline = waveMetrics.isClosed
      ? "Join Public Launch Waitlist"
      : "Lock Your Early Founder Access";
    setModalHeadline((customHeadline && !customHeadline.includes('Wave')) ? customHeadline : defaultHeadline);
    setIsLimitGateModal(false);
    setIsSubmitted(false);
    setIsSubmitting(false);
    setSubmitError(null);
    setIsDuplicate(false);
    setIsModalOpen(true);
  };

  const sanitizeDomainInput = (raw) => {
    if (!raw || typeof raw !== 'string') return '';
    let clean = raw.trim().toLowerCase();
    clean = clean.replace(/^https?:\/\//i, '');
    clean = clean.replace(/^www\./i, '');
    if (clean.includes('@')) {
      clean = clean.split('@')[1];
    }
    clean = clean.split('/')[0].split('?')[0].split('#')[0].split(':')[0].trim();
    return clean;
  };

  const syncChecksCount = (nextCount) => {
    setChecksCount(nextCount);
    try {
      setSandboxStore(CHECKS_COUNT_KEY, nextCount.toString());
    } catch {
      // storage fallback
    }
  };

  const recordSandboxCheckSuccess = (data) => {
    const newCount = computeSandboxChecksCount(data, checksCount);
    syncChecksCount(newCount);

    // First Check Initialization: If no timestamp exists, set last_reset = Date.now()
    let activeReset = lastReset;
    if (!activeReset) {
      activeReset = Date.now();
      setLastReset(activeReset);
      try {
        setSandboxStore(LAST_RESET_KEY, activeReset.toString());
      } catch {
        // storage fallback
      }
    }
  };

  const applySandboxError = ({
    res,
    data,
    setError,
    defaultMessage,
    invalidDomainMessage,
  }) => {
    const errorCode = data?.error;
    const serverMessage = data?.message;

    if (res?.status === 403 || errorCode === 'challenge_failed') {
      setError(SANDBOX_MESSAGES.CHALLENGE_FAILED);
    } else if (res?.status === 503 || errorCode === 'sandbox_unavailable') {
      setError(SANDBOX_MESSAGES.SANDBOX_UNAVAILABLE);
    } else if (errorCode === 'quota_exceeded') {
      const nextCount = computeSandboxChecksCount(data, checksCount);
      syncChecksCount(nextCount);
      setError(SANDBOX_MESSAGES.QUOTA_EXCEEDED);
    } else if (
      res?.status === 429 ||
      errorCode === 'rate_limited' ||
      errorCode === 'domain_rate_limited'
    ) {
      setError(serverMessage || SANDBOX_MESSAGES.RATE_LIMITED);
    } else if (
      res?.status === 400 ||
      errorCode === 'invalid_name' ||
      errorCode === 'invalid_domain'
    ) {
      setError(
        serverMessage ||
          (errorCode === 'invalid_domain'
            ? invalidDomainMessage
            : 'Please provide a valid name.')
      );
    } else {
      setError(serverMessage || defaultMessage);
    }
  };

  const handleDemoVerify = async (e, verifyDomain = null, verifyName = null) => {
    if (e && typeof e.preventDefault === 'function') e.preventDefault();
    if (isVerifying) return;
    if (checksCount >= SANDBOX_MAX_CHECKS) {
      return;
    }

    if (!TURNSTILE_SITE_KEY) {
      setVerifyResult(null);
      setVerifyError(SANDBOX_MESSAGES.UNAVAILABLE);
      return;
    }

    const domainInput = (verifyDomain !== null ? verifyDomain : domain) || '';
    const nameFallback = (verifyName !== null ? verifyName : '') || '';

    let cleanDomain = sanitizeDomainInput(domainInput);
    if (!cleanDomain && nameFallback) {
      cleanDomain = sanitizeDomainInput(nameFallback);
    }

    if (!cleanDomain) {
      setVerifyError('Please provide a valid domain name.');
      return;
    }

    setVerifyError(null);
    setIsVerifying(true);
    setVerifyStep(1);
    setVerifyResult(null);

    const stepTimer1 = setTimeout(() => setVerifyStep(2), 350);
    const stepTimer2 = setTimeout(() => setVerifyStep(3), 700);

    const startTime = performance.now();

    let res = null;
    let data = null;
    let networkError = false;
    const turnstileController = getTurnstileController();

    let turnstileToken;
    try {
      turnstileToken = await turnstileController.execute();
    } catch (err) {
      clearTimeout(stepTimer1);
      clearTimeout(stepTimer2);
      setIsVerifying(false);
      setVerifyStep(0);
      setVerifyResult(null);
      setVerifyError(err?.message || SANDBOX_MESSAGES.CHALLENGE_FAILED);
      turnstileController.reset();
      return;
    }

    try {
      const endpoint = `${API_BASE_URL}/api/public/check-domain`;

      res = await fetch(endpoint, {
        method: 'POST',
        credentials: 'include',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          domain: cleanDomain,
          turnstileToken,
        }),
      });
      data = await res.json().catch(() => null);
    } catch {
      networkError = true;
    } finally {
      turnstileController.reset();
    }

    const elapsed = performance.now() - startTime;
    const minAnimationRemaining = Math.max(0, 850 - elapsed);
    if (minAnimationRemaining > 0) {
      await new Promise((resolve) => setTimeout(resolve, minAnimationRemaining));
    }

    clearTimeout(stepTimer1);
    clearTimeout(stepTimer2);
    setIsVerifying(false);
    setVerifyStep(0);

    if (networkError) {
      setVerifyResult(null);
      setVerifyError('Could not reach the verification service.');
      return;
    }

    if (!res || !res.ok || !data || !data.ok) {
      setVerifyResult(null);
      applySandboxError({
        res,
        data,
        setError: setVerifyError,
        defaultMessage: 'Could not reach the verification service.',
        invalidDomainMessage: 'Please provide a valid domain name.',
      });
      return;
    }

    setVerifyResult(data);
    recordSandboxCheckSuccess(data);
  };

  const handlePresetSelect = (domainOrName, domainVal = null) => {
    const selectedDomain = domainVal || domainOrName;
    setDomain(selectedDomain);
    setVerifyError(null);
    handleDemoVerify(null, selectedDomain);
  };

  const handleTabSwitch = (newTab) => {
    if (newTab === sandboxTab) return;
    setSandboxTab(newTab);
    setVerifyError(null);
    setEmailError(null);
  };

  const handleCopyEmail = (email) => {
    if (!email) return;
    try {
      if (typeof navigator !== 'undefined' && navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(email);
      } else if (typeof document !== 'undefined') {
        const textArea = document.createElement('textarea');
        textArea.value = email;
        textArea.style.position = 'fixed';
        textArea.style.opacity = '0';
        document.body.appendChild(textArea);
        textArea.select();
        document.execCommand('copy');
        document.body.removeChild(textArea);
      }
      setCopiedEmail(email);
      setTimeout(() => {
        setCopiedEmail((prev) => (prev === email ? null : prev));
      }, 2000);
    } catch {
      // clipboard fallback
    }
  };

  const handleFindEmail = async (e, overrideName = null, overrideDomain = null) => {
    if (e && typeof e.preventDefault === 'function') e.preventDefault();
    if (isFindingEmail) return;
    if (checksCount >= SANDBOX_MAX_CHECKS) {
      return;
    }

    if (!TURNSTILE_SITE_KEY) {
      setEmailResult(null);
      setEmailError(SANDBOX_MESSAGES.UNAVAILABLE);
      return;
    }

    const nameInput = (overrideName !== null ? overrideName : findFullName) || '';
    const domainInput = (overrideDomain !== null ? overrideDomain : findDomain) || '';

    const trimmedName = nameInput.trim();
    const cleanDomain = sanitizeDomainInput(domainInput);

    if (!trimmedName) {
      setEmailError('Please enter a name (e.g. Varshit or Patrick Collison).');
      return;
    }

    if (!cleanDomain) {
      setEmailError('Please provide a valid company domain (e.g. stripe.com).');
      return;
    }

    setEmailError(null);
    setIsFindingEmail(true);
    setEmailResult(null);

    const startTime = performance.now();

    let res = null;
    let data = null;
    let networkError = false;
    const turnstileController = getTurnstileController();

    let turnstileToken;
    try {
      turnstileToken = await turnstileController.execute();
    } catch (err) {
      setIsFindingEmail(false);
      setEmailResult(null);
      setEmailError(err?.message || SANDBOX_MESSAGES.CHALLENGE_FAILED);
      turnstileController.reset();
      return;
    }

    try {
      const endpoint = `${API_BASE_URL}/api/public/find-email`;
      res = await fetch(endpoint, {
        method: 'POST',
        credentials: 'include',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          fullName: trimmedName,
          domain: cleanDomain,
          turnstileToken,
        }),
      });
      data = await res.json().catch(() => null);
    } catch {
      networkError = true;
    } finally {
      turnstileController.reset();
    }

    const elapsed = performance.now() - startTime;
    const minAnimationRemaining = Math.max(0, 650 - elapsed);
    if (minAnimationRemaining > 0) {
      await new Promise((resolve) => setTimeout(resolve, minAnimationRemaining));
    }

    setIsFindingEmail(false);

    if (networkError) {
      setEmailResult(null);
      setEmailError('Could not reach the email discovery service.');
      return;
    }

    if (!res || !res.ok || !data || !data.ok) {
      setEmailResult(null);
      applySandboxError({
        res,
        data,
        setError: setEmailError,
        defaultMessage: 'Could not reach the email discovery service.',
        invalidDomainMessage: 'Please provide a valid company domain.',
      });
      return;
    }

    setEmailResult(normalizeFindEmailResult(data, trimmedName, cleanDomain));
    recordSandboxCheckSuccess(data);
  };

  const handleFindEmailPreset = (presetName, presetDomain) => {
    setFindFullName(presetName);
    setFindDomain(presetDomain);
    setEmailError(null);
    handleFindEmail(null, presetName, presetDomain);
  };

  const handlePreRegisterSubmit = async (e) => {
    if (e && typeof e.preventDefault === 'function') e.preventDefault();
    if (isSubmitting) return; // double-submit guard

    const cleanEmail = emailInput.trim();
    if (!cleanEmail || !validateEmailFormat(cleanEmail)) {
      setSubmitError('Please enter a valid work email address.');
      return;
    }

    const ltdEnabled = isLtdReserveEnabled();
    const normalizedRef = normalizeReferralCode(referralInput) || extractCleanPromoCode(referralInput);
    const normalizedPromo = activePromoCode;

    setIsSubmitting(true);
    setSubmitError(null);

    const result = await submitReservation({
      email: cleanEmail,
      tier: selectedTier,
      referralCode: normalizedRef || undefined,
      promoCode: normalizedPromo || undefined,
      isEnabled: ltdEnabled,
      legacyRegisterFn: registerWaitlistUser,
      apiBaseUrl: API_BASE_URL,
    });

    setIsSubmitting(false);

    if (result.legacy) {
      if (result.ok) {
        setTotalCount((prev) => prev + 1);
        const randomTokenNum = Math.floor(10 + Math.random() * 80);
        const waveTag = waveMetrics.isClosed ? 'WL' : (waveMetrics.waveName || 'W1').replace(/\s+/g, '');
        setReservationToken(`#GL-${waveTag}-0${randomTokenNum}`);
        setIsDuplicate(Boolean(result.isDuplicate));
        const shareCode = generateGhostleadCode(4);
        setPrebookingCode(shareCode);
        setAppliedReferralCode(normalizeReferralCode(result.appliedReferralCode || normalizedRef) || null);
        setAppliedPromoCode(normalizePromoCode(result.appliedPromoCode || normalizedPromo) || null);
        setCopiedCode(false);
        setIsSubmitted(true);
        triggerConfettiCelebration();
      } else {
        setSubmitError(result.error || result.message || 'Failed to reserve your slot. Please try again.');
      }
      return;
    }

    // LTD Reserve (Flag = true)
    if (result.ok) {
      setTotalCount((prev) => prev + 1);
      const shareCode = generateGhostleadCode(4);
      setPrebookingCode(shareCode);
      setAppliedReferralCode(normalizeReferralCode(result.appliedReferralCode || normalizedRef) || null);
      setAppliedPromoCode(normalizePromoCode(result.appliedPromoCode || normalizedPromo) || null);
      setCopiedCode(false);
      setIsSubmitted(true);
      triggerConfettiCelebration();
    } else {
      // Maps solo_sold_out, sold_out, validation_error, rate_limited, server_error, timeout, network_error
      // Note: Entered email remains in input state (emailInput is NOT cleared)
      setSubmitError(result.message);
    }
  };

  const cleanDomainDisplay = domain.replace(/^(https?:\/\/)?(www\.)?/, '').split('/')[0].trim() || 'domain.com';

  // Forward ?ref= and ?promo= onto any /signup or app.ghostlead.co/signup anchor links
  useEffect(() => {
    if (typeof document === 'undefined' || typeof window === 'undefined') return;
    const syncSignupLinks = () => {
      const anchors = document.querySelectorAll('a[href]');
      for (const anchor of anchors) {
        const href = anchor.getAttribute('href');
        if (href && isSignupHref(href)) {
          const updated = appendAttributionParams(href);
          if (updated !== href) {
            anchor.setAttribute('href', updated);
          }
        }
      }
    };
    syncSignupLinks();
  }, [currentView]);

  const handleSignupLinkClickCapture = (e) => {
    const target = e.target;
    if (!target || typeof target.closest !== 'function') return;
    const anchor = target.closest('a[href]');
    if (!anchor) return;
    const href = anchor.getAttribute('href');
    if (href && isSignupHref(href)) {
      const updated = appendAttributionParams(href);
      if (updated !== href) {
        anchor.setAttribute('href', updated);
      }
    }
  };

  return (
    <div
      onClickCapture={handleSignupLinkClickCapture}
      className="min-h-screen w-full max-w-full overflow-x-hidden font-sans antialiased relative bg-[#fbfbfd] text-[#1d1d1f] selection:bg-indigo-100 selection:text-indigo-900"
    >
      
      {/* Soft Ambient Light Glow (GPU accelerated, zero re-rasterization) */}
      <div className="absolute top-0 left-1/2 -translate-x-1/2 w-full max-w-6xl h-[450px] pointer-events-none -z-10 overflow-hidden flex justify-center transform-gpu will-change-transform">
        <div className="w-[750px] h-[320px] bg-[radial-gradient(ellipse_at_top,_rgba(240,240,245,0.85),_transparent_70%)] blur-[80px] rounded-full" />
      </div>

      {/* ========================================================= */}
      {/* 1. FLOATING 3D GLASSMORPHIC NAVBAR                        */}
      {/* ========================================================= */}
      <Navbar 
        waveMetrics={waveMetrics} 
        currentView={currentView}
        onNavigate={navigateTo}
        onOpenModal={openModal} 
      />

      {/* Main Content Flow with Adequate Top Padding Fix (pt-28 sm:pt-32) */}
      <main className={currentView === 'legal' ? '' : 'pt-28 sm:pt-32'}>
        <AnimatePresence mode="wait">
          {currentView === 'admin-blog' ? (
            <motion.div
              key="admin-blog-page"
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -12 }}
              transition={{ duration: 0.2, ease: FAST_EASE }}
              className="w-full"
            >
              <BlogAdminPage onOpenPost={(slug) => navigateTo('blog-post', slug)} />
            </motion.div>
          ) : currentView === 'blog-post' ? (
            <motion.div
              key={`blog-post-${currentBlogSlug}`}
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -12 }}
              transition={{ duration: 0.2, ease: FAST_EASE }}
              className="w-full"
            >
              <BlogArticlePage
                slug={currentBlogSlug}
                onBackToBlog={() => navigateTo('blog')}
              />
            </motion.div>
          ) : currentView === 'blog' ? (
            <motion.div
              key="blog-index-page"
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -12 }}
              transition={{ duration: 0.2, ease: FAST_EASE }}
              className="w-full"
            >
              <BlogIndexPage onOpenPost={(slug) => navigateTo('blog-post', slug)} />
            </motion.div>
          ) : currentView === 'legal' ? (
            <motion.div
              key="legal-page"
              initial={{ opacity: 0, y: 14 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -14 }}
              transition={{ duration: 0.22, ease: FAST_EASE }}
              className="w-full"
            >
              <LegalPolicyView />
            </motion.div>
          ) : currentView === 'pricing' ? (
            <motion.div
              key="pricing-page"
              initial={{ opacity: 0, y: 14 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -14 }}
              transition={{ duration: 0.22, ease: FAST_EASE }}
              className="w-full"
            >
              <PricingPage
                totalCount={totalCount}
                waveMetrics={waveMetrics}
                onSelectPlan={openModal}
                onNavigateHome={(hash) => navigateTo('home', hash)}
                isLtdEnabled={ltdReserveEnabled}
                stats={waitlistStats}
              />
            </motion.div>
          ) : currentView === 'agency' ? (
            <motion.div
              key="agency-page"
              initial={{ opacity: 0, y: 14 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -14 }}
              transition={{ duration: 0.22, ease: FAST_EASE }}
              className="w-full"
            >
              <AgencyPage
                onOpenPilotModal={openPilotModal}
                onNavigate={navigateTo}
              />
            </motion.div>
          ) : (
            <motion.div
              key="home-page"
              initial={{ opacity: 0, y: 14 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -14 }}
              transition={{ duration: 0.22, ease: FAST_EASE }}
              className="w-full"
            >
        {/* ========================================================= */}
        {/* 3. HERO SECTION (TIGHTENED FOLD, HUMAN HIGH-TRUST COPY)   */}
        {/* ========================================================= */}
        <section className="pt-8 pb-6 sm:pt-10 sm:pb-8 max-w-4xl mx-auto text-center px-4 transform-gpu will-change-transform">
        
        {/* H1 Main Title & Human Sub-headline */}
        <motion.h1 
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={FAST_TRANSITION}
          className="text-3xl sm:text-[clamp(1.75rem,3.8vw,2.5rem)] font-extrabold tracking-tight text-slate-900 leading-[1.15] max-w-5xl mx-auto"
        >
          <span className="md:whitespace-nowrap">Stop burning sending domains and credits</span>
          <span className="block mt-1 sm:mt-2 text-slate-600 font-semibold">
            on dead mailboxes.
          </span>
        </motion.h1>

        {/* Value Explanation (Human & Direct, max 2 lines) */}
        <motion.p 
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ ...FAST_TRANSITION, delay: 0.05 }}
          className="mt-3.5 sm:mt-4 text-slate-600 text-base sm:text-lg max-w-2xl mx-auto leading-relaxed"
        >
          Outdated contact lists destroy your sender reputation before you even get a reply. GhostLead guarantees active business inboxes right at the source—and dead or risky addresses never consume your balance.
        </motion.p>

        {/* Hero Dual CTA Row */}
        <motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ ...FAST_TRANSITION, delay: 0.08 }}
          className="mt-5 sm:mt-6 flex flex-col sm:flex-row items-center justify-center gap-3"
        >
          <a
            href="https://app.ghostlead.co"
            className="w-full sm:w-auto inline-flex items-center justify-center bg-blue-600 hover:bg-blue-500 active:bg-blue-700 text-white font-semibold text-sm px-6 py-3 rounded-xl shadow-sm hover:shadow-blue-500/25 transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 focus-visible:ring-offset-2 cursor-pointer"
          >
            Start Free →
          </a>
          <a
            href={CHROME_EXTENSION_URL}
            target="_blank"
            rel="noopener noreferrer"
            className="w-full sm:w-auto inline-flex items-center justify-center gap-2 bg-white hover:bg-slate-50 active:bg-slate-100 text-[#0F172A] border border-slate-200 hover:border-slate-300 font-semibold text-sm px-5 py-3 rounded-xl shadow-2xs transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 focus-visible:ring-offset-2 cursor-pointer"
          >
            <ChromeIcon className="w-4 h-4 text-[#0F172A] flex-shrink-0" />
            <span>Add to Chrome — Free</span>
          </a>
        </motion.div>

        {/* ========================================================= */}
        {/* 4. INTERACTIVE SANDBOX WIDGET (IMMEDIATELY BELOW WITH MT-6) */}
        {/* ========================================================= */}
        <div id="sandbox" className="mt-6 text-left scroll-mt-24 sm:scroll-mt-28">
          <div className="transform-gpu will-change-transform bg-white/80 backdrop-blur-2xl text-[#1d1d1f] rounded-[28px] p-6 sm:p-8 border border-black/[0.06] shadow-[0_20px_40px_-15px_rgba(0,0,0,0.05),0_0_1px_1px_rgba(0,0,0,0.03)] relative overflow-hidden">
            
            {/* Subtle Ambient Lighting */}
            <div className="absolute -top-24 -right-24 w-52 h-52 bg-purple-500/5 rounded-full blur-2xl pointer-events-none" />

            {/* Console Header */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-black/[0.05] relative z-10">
              <div>
                <div className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-emerald-600 uppercase tracking-wider mb-0.5">
                  <span className="h-2 w-2 rounded-full bg-emerald-500 animate-ping" />
                  {sandboxTab === 'find-email' ? 'Find likely email formats for any company' : 'Live Mail Server Health Inspector'}
                </div>
                <h2 className="text-lg sm:text-xl font-semibold text-[#1d1d1f] tracking-tight">
                  {sandboxTab === 'find-email'
                    ? 'Find & generate candidate email patterns.'
                    : 'Inspect any business domain\'s mail infrastructure.'}
                </h2>
                <p className="text-xs text-[#86868b] mt-0.5">
                  {sandboxTab === 'find-email'
                    ? 'Pattern discovery across corporate domains. Test any contact below.'
                    : 'Live DNS & MX verification. Test your own domain or target company below.'}
                </p>
              </div>

              {/* Checks Used Pill */}
              <div className="self-start sm:self-center flex items-center gap-2 bg-black/[0.03] border border-black/[0.04] px-3.5 py-1.5 rounded-full text-xs font-medium flex-shrink-0">
                <span className="text-[#86868b]">Free checks left:</span>
                <span className={`font-bold px-2 py-0.5 rounded-full text-[11px] ${
                  isLimitReached ? 'bg-rose-500 text-white' : 'bg-[#1d1d1f] text-white'
                }`}>
                  {isLimitReached ? '5 / 5 (Limit Reached)' : `${checksCount} / 5`}
                </span>
              </div>
            </div>

            {/* Apple-style Segmented Control */}
            <div className="pt-3.5 flex items-center justify-start relative z-10">
              <div className="p-1 bg-slate-100/90 rounded-xl inline-flex border border-black/[0.04] text-xs font-medium" role="tablist" aria-label="Sandbox feature switcher">
                <button
                  type="button"
                  role="tab"
                  aria-selected={sandboxTab === 'find-email'}
                  onClick={() => handleTabSwitch('find-email')}
                  className={`px-3.5 py-1.5 rounded-lg transition-all cursor-pointer flex items-center gap-1.5 ${
                    sandboxTab === 'find-email'
                      ? 'bg-white text-slate-900 shadow-xs font-semibold'
                      : 'text-slate-500 hover:text-slate-900'
                  }`}
                >
                  <User className="w-3.5 h-3.5" />
                  <span>Find Email</span>
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={sandboxTab === 'domain-lookup'}
                  onClick={() => handleTabSwitch('domain-lookup')}
                  className={`px-3.5 py-1.5 rounded-lg transition-all cursor-pointer flex items-center gap-1.5 ${
                    sandboxTab === 'domain-lookup'
                      ? 'bg-white text-slate-900 shadow-xs font-semibold'
                      : 'text-slate-500 hover:text-slate-900'
                  }`}
                >
                  <Globe className="w-3.5 h-3.5" />
                  <span>Domain Lookup</span>
                </button>
              </div>
            </div>

            {/* Presets */}
            {sandboxTab === 'find-email' ? (
              <div className="pt-3 flex items-center gap-2 text-xs relative z-10">
                <span className="text-[#86868b] font-medium flex-shrink-0">Quick Presets:</span>
                <div className="flex overflow-x-auto no-scrollbar py-0.5 gap-2 items-center w-full touch-pan-x">
                  <button
                    type="button"
                    onClick={() => handleFindEmailPreset('Patrick Collison', 'stripe.com')}
                    disabled={isLimitReached || isFindingEmail}
                    className="text-xs font-medium px-3 py-1.5 rounded-lg bg-slate-100/80 hover:bg-blue-50 hover:text-blue-600 border border-transparent hover:border-blue-200 transition-all cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed flex-shrink-0"
                  >
                    Patrick Collison · stripe.com
                  </button>
                  <button
                    type="button"
                    onClick={() => handleFindEmailPreset('Drew Houston', 'dropbox.com')}
                    disabled={isLimitReached || isFindingEmail}
                    className="text-xs font-medium px-3 py-1.5 rounded-lg bg-slate-100/80 hover:bg-blue-50 hover:text-blue-600 border border-transparent hover:border-blue-200 transition-all cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed flex-shrink-0"
                  >
                    Drew Houston · dropbox.com
                  </button>
                  <button
                    type="button"
                    onClick={() => handleFindEmailPreset('Brian Chesky', 'airbnb.com')}
                    disabled={isLimitReached || isFindingEmail}
                    className="text-xs font-medium px-3 py-1.5 rounded-lg bg-slate-100/80 hover:bg-blue-50 hover:text-blue-600 border border-transparent hover:border-blue-200 transition-all cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed flex-shrink-0"
                  >
                    Brian Chesky · airbnb.com
                  </button>
                  <button
                    type="button"
                    onClick={() => handleFindEmailPreset('Stewart Butterfield', 'slack.com')}
                    disabled={isLimitReached || isFindingEmail}
                    className="text-xs font-medium px-3 py-1.5 rounded-lg bg-slate-100/80 hover:bg-blue-50 hover:text-blue-600 border border-transparent hover:border-blue-200 transition-all cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed flex-shrink-0"
                  >
                    Stewart Butterfield · slack.com
                  </button>
                </div>
              </div>
            ) : (
              <div className="pt-3 flex items-center gap-2 text-xs relative z-10">
                <span className="text-[#86868b] font-medium flex-shrink-0">Quick Presets:</span>
                <div className="flex overflow-x-auto no-scrollbar py-0.5 gap-2 items-center w-full touch-pan-x">
                  <button
                    type="button"
                    onClick={() => handlePresetSelect('automexiaai.in')}
                    disabled={isLimitReached || isVerifying}
                    className="text-xs font-medium px-3 py-1.5 rounded-lg bg-slate-100/80 hover:bg-blue-50 hover:text-blue-600 border border-transparent hover:border-blue-200 transition-all cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed flex-shrink-0"
                  >
                    automexiaai.in
                  </button>
                  <button
                    type="button"
                    onClick={() => handlePresetSelect('stripe.com')}
                    disabled={isLimitReached || isVerifying}
                    className="text-xs font-medium px-3 py-1.5 rounded-lg bg-slate-100/80 hover:bg-blue-50 hover:text-blue-600 border border-transparent hover:border-blue-200 transition-all cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed flex-shrink-0"
                  >
                    stripe.com
                  </button>
                  <button
                    type="button"
                    onClick={() => handlePresetSelect('airbnb.com')}
                    disabled={isLimitReached || isVerifying}
                    className="text-xs font-medium px-3 py-1.5 rounded-lg bg-slate-100/80 hover:bg-blue-50 hover:text-blue-600 border border-transparent hover:border-blue-200 transition-all cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed flex-shrink-0"
                  >
                    airbnb.com
                  </button>
                </div>
              </div>
            )}

            {/* Form Inputs */}
            {sandboxTab === 'find-email' ? (
              <form onSubmit={handleFindEmail} className="mt-3.5 flex flex-col sm:flex-row gap-2.5 sm:gap-3 relative z-10">
                <div className="flex-1 min-w-0">
                  <label className="block text-[11px] font-semibold text-[#86868b] uppercase tracking-wider mb-1">
                    Name (Single or Full)
                  </label>
                  <div className="relative border border-slate-200 focus-within:border-blue-500 focus-within:ring-2 focus-within:ring-blue-100 rounded-xl bg-slate-100/70 focus-within:bg-white transition-all">
                    <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-slate-400">
                      <User className="w-4 h-4" />
                    </div>
                    <input 
                      type="text" 
                      placeholder="e.g. Varshit or Patrick Collison"
                      value={findFullName}
                      onChange={(e) => {
                        setFindFullName(e.target.value);
                        if (emailError) setEmailError(null);
                      }}
                      disabled={isLimitReached || isFindingEmail}
                      required
                      className="w-full bg-transparent border-0 rounded-xl pl-10 pr-3.5 py-2.5 sm:py-3 text-sm text-[#1d1d1f] placeholder:text-slate-400 focus:outline-none transition-all disabled:cursor-not-allowed"
                    />
                  </div>
                </div>

                <div className="flex-1 min-w-0">
                  <label className="block text-[11px] font-semibold text-[#86868b] uppercase tracking-wider mb-1">
                    Company Domain
                  </label>
                  <div className="relative border border-slate-200 focus-within:border-blue-500 focus-within:ring-2 focus-within:ring-blue-100 rounded-xl bg-slate-100/70 focus-within:bg-white transition-all">
                    <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-slate-400">
                      <Globe className="w-4 h-4" />
                    </div>
                    <input 
                      type="text" 
                      placeholder="e.g. stripe.com"
                      value={findDomain}
                      onChange={(e) => {
                        setFindDomain(e.target.value);
                        if (emailError) setEmailError(null);
                      }}
                      disabled={isLimitReached || isFindingEmail}
                      required
                      className="w-full bg-transparent border-0 rounded-xl pl-10 pr-3.5 py-2.5 sm:py-3 text-sm text-[#1d1d1f] placeholder:text-slate-400 focus:outline-none transition-all disabled:cursor-not-allowed font-mono"
                    />
                  </div>
                </div>

                <div className="sm:self-end w-full sm:w-auto flex-shrink-0">
                  <button 
                    type="submit"
                    disabled={isFindingEmail || isLimitReached}
                    className="transform-gpu will-change-transform w-full sm:w-auto bg-blue-600 hover:bg-blue-500 text-white font-medium px-5 py-2.5 sm:py-3 rounded-xl shadow-sm hover:shadow-blue-500/25 transition-all flex items-center justify-center gap-2 cursor-pointer active:scale-98 whitespace-nowrap disabled:bg-slate-200 disabled:text-slate-400 disabled:cursor-not-allowed"
                  >
                    {isFindingEmail ? (
                      <span className="flex items-center gap-2">
                        <RefreshCw className="w-4 h-4 animate-spin flex-shrink-0" />
                        <span>Finding Email...</span>
                      </span>
                    ) : (
                      <>
                        <Zap className="w-4 h-4 fill-amber-300 text-amber-300 flex-shrink-0" />
                        <span>Find Email</span>
                      </>
                    )}
                  </button>
                </div>
              </form>
            ) : (
              <form onSubmit={handleDemoVerify} className="mt-3.5 flex flex-col sm:flex-row gap-2.5 sm:gap-3 relative z-10">
                <div className="flex-1 min-w-0">
                  <label className="block text-[11px] font-semibold text-[#86868b] uppercase tracking-wider mb-1">
                    Company Domain
                  </label>
                  <div className="relative border border-slate-200 focus-within:border-blue-500 focus-within:ring-2 focus-within:ring-blue-100 rounded-xl bg-slate-100/70 focus-within:bg-white transition-all">
                    <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-slate-400">
                      <Globe className="w-4 h-4" />
                    </div>
                    <input 
                      type="text" 
                      placeholder="e.g. stripe.com or automexiaai.in"
                      value={domain}
                      onChange={(e) => {
                        setDomain(e.target.value);
                        if (verifyError) setVerifyError(null);
                      }}
                      disabled={isLimitReached || isVerifying}
                      required
                      className="w-full bg-transparent border-0 rounded-xl pl-10 pr-3.5 py-2.5 sm:py-3 text-sm text-[#1d1d1f] placeholder:text-slate-400 focus:outline-none transition-all disabled:cursor-not-allowed font-mono"
                    />
                  </div>
                </div>

                <div className="sm:self-end w-full sm:w-auto flex-shrink-0">
                  {isLimitReached && !isVerifying ? (
                    <a
                      href="https://app.ghostlead.co"
                      target="_blank"
                      rel="noopener noreferrer"
                      className="transform-gpu will-change-transform w-full sm:w-auto bg-blue-600 hover:bg-blue-500 text-white font-medium px-5 py-2.5 sm:py-3 rounded-xl shadow-sm hover:shadow-blue-500/25 transition-all flex items-center justify-center gap-2 cursor-pointer active:scale-98 whitespace-nowrap"
                    >
                      <span>Start Free →</span>
                    </a>
                  ) : (
                    <button 
                      type="submit"
                      disabled={isVerifying}
                      className="transform-gpu will-change-transform w-full sm:w-auto bg-blue-600 hover:bg-blue-500 text-white font-medium px-5 py-2.5 sm:py-3 rounded-xl shadow-sm hover:shadow-blue-500/25 transition-all flex items-center justify-center gap-2 cursor-pointer active:scale-98 whitespace-nowrap disabled:bg-slate-200 disabled:text-slate-400 disabled:cursor-not-allowed"
                    >
                      {isVerifying ? (
                        <span className="flex items-center gap-2">
                          <RefreshCw className="w-4 h-4 animate-spin flex-shrink-0" />
                          <span>Inspecting DNS...</span>
                        </span>
                      ) : (
                        <>
                          <Zap className="w-4 h-4 fill-amber-300 text-amber-300 flex-shrink-0" />
                          <span>Inspect Mail Server</span>
                        </>
                      )}
                    </button>
                  )}
                </div>
              </form>
            )}

            {/* Turnstile Unavailable Notice when VITE_TURNSTILE_SITE_KEY is unset */}
            {!TURNSTILE_SITE_KEY &&
              emailError !== SANDBOX_MESSAGES.UNAVAILABLE &&
              verifyError !== SANDBOX_MESSAGES.UNAVAILABLE && (
                <div
                  role="status"
                  className="mt-3 p-3 rounded-xl bg-amber-50/80 border border-amber-200/80 text-xs font-medium text-amber-900 flex items-center gap-2 relative z-10"
                >
                  <AlertCircle className="w-4 h-4 text-amber-600 flex-shrink-0" />
                  <span>{SANDBOX_MESSAGES.UNAVAILABLE}</span>
                </div>
              )}

            {/* Cloudflare Turnstile Widget Container (invisible/managed, rendered on submit) */}
            <div
              ref={turnstileContainerRef}
              className="mt-2 relative z-10 flex justify-center sm:justify-start empty:mt-0"
              aria-live="polite"
            />

            {/* Live Countdown on Limit Reached */}
            {isLimitReached && (
              <div className="transform-gpu will-change-transform mt-3.5 p-3 rounded-2xl bg-slate-50 border border-black/[0.05] text-xs text-[#6e6e73] flex items-center justify-center flex-wrap gap-x-2 gap-y-1 relative z-10 text-center shadow-2xs">
                <div className="flex items-center gap-1.5 text-[#6e6e73]">
                  <Clock className="w-3.5 h-3.5 text-purple-600 flex-shrink-0 animate-pulse" />
                  <span>
                    Free checks reset in <strong className="text-[#1d1d1f] font-semibold">{countdownHours}h {countdownMinutes}m</strong>
                  </span>
                </div>
                <span className="text-slate-300 hidden sm:inline">•</span>
                <a
                  href="https://app.ghostlead.co"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="font-semibold text-purple-600 hover:text-purple-700 transition-colors cursor-pointer hover:underline inline-flex items-center gap-0.5"
                >
                  Need unlimited? Start Free →
                </a>
              </div>
            )}

            {/* Stable-Height Container: Prevents Reflow / Jitter */}
            <div className="mt-4 min-h-[210px] flex flex-col justify-center relative z-10">
              <AnimatePresence mode="wait">
                {sandboxTab === 'find-email' ? (
                  /* FIND EMAIL TAB */
                  isFindingEmail ? (
                    <motion.div 
                      key="email-pipeline"
                      initial={{ opacity: 0, y: 6 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, y: -6 }}
                      transition={FAST_TRANSITION}
                      className="transform-gpu will-change-transform space-y-2.5 p-3.5 sm:p-4 rounded-2xl bg-slate-50/80 border border-black/[0.05]"
                    >
                      <div className="flex items-center justify-between pb-2 border-b border-black/[0.04] text-[10px] font-semibold text-[#86868b] uppercase tracking-wider">
                        <span>Likely email formats</span>
                        <span className="text-blue-600 animate-pulse">Finding likely formats...</span>
                      </div>

                      <div className="p-2.5 rounded-xl border bg-white border-black/[0.06] text-[#1d1d1f] shadow-2xs flex items-center justify-between text-xs">
                        <div className="flex items-center gap-2.5 min-w-0">
                          <span className="text-base flex-shrink-0">🔍</span>
                          <div className="min-w-0">
                            <div className="font-semibold text-[#1d1d1f] text-xs">Checking company domain</div>
                            <div className="text-[11px] text-[#86868b] truncate">
                              Targeting {findFullName || 'contact'} @ {findDomain || 'domain'}
                            </div>
                          </div>
                        </div>
                        <span className="flex items-center gap-1 text-[10px] font-bold text-emerald-700 bg-emerald-50 border border-emerald-200/60 px-2 py-0.5 rounded-full flex-shrink-0">
                          <Check className="w-3 h-3" /> Valid
                        </span>
                      </div>

                      <div className="p-2.5 rounded-xl border bg-white border-black/[0.06] text-[#1d1d1f] shadow-2xs flex items-center justify-between text-xs">
                        <div className="flex items-center gap-2.5 min-w-0">
                          <span className="text-base flex-shrink-0">⚙️</span>
                          <div className="min-w-0">
                            <div className="font-semibold text-[#1d1d1f] text-xs">Building likely formats</div>
                            <div className="text-[11px] text-[#86868b] truncate">
                              Building likely formats for this name
                            </div>
                          </div>
                        </div>
                        <span className="flex items-center gap-1 text-[10px] font-bold text-blue-700 bg-blue-50 border border-blue-200/60 px-2 py-0.5 rounded-full flex-shrink-0 animate-pulse">
                          <RefreshCw className="w-3 h-3 animate-spin" /> Working...
                        </span>
                      </div>
                    </motion.div>
                  ) : emailResult && emailResult.ok ? (
                    (() => {
                      const { isCatchAll: isCatchAllNormalized, isRisky, isCatchAllOrRisky } =
                        classifyEmailDeliverability(emailResult);
                      const presentation = getFindEmailPresentation(emailResult);
                      const isPatternOnly = presentation.isPatternOnly;
                      const candidatesList = Array.isArray(emailResult.candidates)
                        ? emailResult.candidates
                            .map((entry) =>
                              typeof entry === 'string'
                                ? { email: entry.trim(), pattern: '' }
                                : {
                                    email: typeof entry?.email === 'string' ? entry.email.trim() : '',
                                    pattern: String(entry?.pattern || entry?.tag || entry?.type || '').trim(),
                                  }
                            )
                            .filter((entry) => Boolean(entry.email))
                        : [];
                      const hasCandidate = Boolean(emailResult.email) || candidatesList.length > 0;
                      const isCatchAll =
                        emailResult.deliverability === 'catch_all' || isCatchAllNormalized;
                      const isDeliverable = !isPatternOnly && !isCatchAllOrRisky && Boolean(
                        emailResult.found && emailResult.email
                      );
                      const isUndeliverable =
                        !isPatternOnly && !isCatchAllOrRisky && !isDeliverable && !emailResult.found && !hasCandidate;

                      const targetName = emailResult.fullName || findFullName;
                      const targetDomain = emailResult.domain || findDomain;
                      const topCandidate = isCatchAllOrRisky
                        ? extractSingleTopCandidate(emailResult, targetName, targetDomain)
                        : {
                            email: emailResult.email || candidatesList[0]?.email || '',
                            pattern: emailResult.pattern || candidatesList[0]?.pattern || '',
                          };
                      const candidateEmail = topCandidate.email;
                      const candidatePattern = topCandidate.pattern;

                      return (
                        <motion.div 
                          key="email-result-card"
                          initial={{ opacity: 0, y: 6 }}
                          animate={{ opacity: 1, y: 0 }}
                          exit={{ opacity: 0, y: -6 }}
                          transition={FAST_TRANSITION}
                          className="transform-gpu will-change-transform p-5 sm:p-6 rounded-2xl bg-white border border-black/[0.06] shadow-sm flex flex-col gap-4 text-left"
                        >
                          {/* Target Contact & Badges */}
                          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 pb-3 border-b border-black/[0.05]">
                            <div className="flex items-center gap-2.5 min-w-0">
                              <div className="w-9 h-9 rounded-xl bg-blue-50 border border-blue-100 flex items-center justify-center text-blue-600 flex-shrink-0">
                                <User className="w-4 h-4 text-blue-600" />
                              </div>
                              <div className="min-w-0">
                                <span className="text-[10px] font-semibold text-[#86868b] uppercase tracking-wider block">Target Contact</span>
                                <span className="font-semibold text-[#1d1d1f] text-base sm:text-lg truncate block">
                                  {targetName}{' '}
                                  <span className="text-slate-400 font-normal text-sm font-mono">@{targetDomain}</span>
                                </span>
                              </div>
                            </div>

                            <div className="flex items-center gap-2 flex-shrink-0 flex-wrap">
                              {candidatePattern && (
                                <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold bg-blue-50 border border-blue-200/60 text-blue-700 shadow-2xs font-mono">
                                  <Sparkles className="w-3.5 h-3.5 text-blue-500 flex-shrink-0" />
                                  <span>{candidatePattern}</span>
                                </span>
                              )}
                              {isDeliverable ? (
                                <span
                                  className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold border shadow-2xs ${
                                    presentation.isLiveVerified
                                      ? 'bg-emerald-50 border-emerald-200/70 text-emerald-700'
                                      : 'bg-blue-50 border-blue-200/60 text-blue-700'
                                  }`}
                                >
                                  {presentation.isLiveVerified ? (
                                    <CheckCircle2 className="w-3.5 h-3.5 flex-shrink-0 text-emerald-600" />
                                  ) : (
                                    <Sparkles className="w-3.5 h-3.5 flex-shrink-0 text-blue-500" />
                                  )}
                                  <span>{presentation.badgeLabel}</span>
                                </span>
                              ) : isPatternOnly ? (
                                <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold border shadow-2xs bg-amber-50 border-amber-200/60 text-amber-800">
                                  <Sparkles className="w-3.5 h-3.5 flex-shrink-0 text-amber-600" />
                                  <span>{presentation.badgeLabel}</span>
                                </span>
                              ) : isCatchAllOrRisky ? (
                                <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-amber-50 border border-amber-200/60 text-amber-800 shadow-2xs">
                                  <AlertCircle className="w-3.5 h-3.5 text-amber-600 flex-shrink-0" />
                                  <span>{presentation.badgeLabel}</span>
                                </span>
                              ) : !isPatternOnly ? (
                                <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-slate-100 border border-slate-200/70 text-slate-700 shadow-2xs">
                                  <X className="w-3.5 h-3.5 text-slate-500 flex-shrink-0" />
                                  <span>{presentation.badgeLabel}</span>
                                </span>
                              ) : null}
                            </div>
                          </div>

                          {/* 0. PATTERN-ONLY CANDIDATE LIST STATE */}
                          {isPatternOnly && (
                            candidatesList.length > 0 ? (
                              <div className="bg-gradient-to-br from-amber-50/50 via-slate-50/70 to-white border border-amber-200/70 rounded-xl p-4 sm:p-4.5 shadow-xs space-y-3">
                                <div className="flex items-center justify-between gap-2">
                                  <div className="flex items-center gap-1.5 text-[11px] font-semibold text-amber-800 tracking-wider">
                                    <Sparkles className="w-3.5 h-3.5 text-amber-600" />
                                    <span>Likely email formats (not verified)</span>
                                  </div>
                                </div>
                                <p className="text-xs text-slate-600">
                                  {presentation.note || PATTERN_ONLY_NOTE}
                                </p>
                                <div className="space-y-2.5">
                                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 rounded-xl px-3.5 py-2.5 border bg-white border-amber-300/80 shadow-xs">
                                    <div className="flex flex-wrap items-center gap-2 min-w-0">
                                      <span className="font-mono text-sm sm:text-base font-semibold text-slate-900 break-all select-all">
                                        {candidatesList[0].email}
                                      </span>
                                      <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-semibold bg-amber-100 text-amber-900 border border-amber-200/70">
                                        Suggested Corporate Format
                                      </span>
                                      {candidatesList[0].pattern && (
                                        <span className="font-mono text-[11px] bg-slate-100 text-slate-700 px-2 py-0.5 rounded-full font-medium border border-slate-200/80">
                                          {candidatesList[0].pattern}
                                        </span>
                                      )}
                                    </div>
                                    <button
                                      type="button"
                                      onClick={() => handleCopyEmail(candidatesList[0].email)}
                                      className="self-start sm:self-center inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-xs font-semibold bg-white hover:bg-slate-50 text-slate-700 hover:text-slate-900 border border-slate-200/90 shadow-2xs transition-all active:scale-95 cursor-pointer flex-shrink-0"
                                    >
                                      {copiedEmail === candidatesList[0].email ? (
                                        <>
                                          <Check className="w-3.5 h-3.5 text-emerald-600 flex-shrink-0" />
                                          <span className="text-emerald-700">Copied!</span>
                                        </>
                                      ) : (
                                        <>
                                          <Copy className="w-3.5 h-3.5 text-slate-500 flex-shrink-0" />
                                          <span>Copy Email</span>
                                        </>
                                      )}
                                    </button>
                                  </div>

                                  {candidatesList.length > 1 && (
                                    <div className="rounded-xl border border-slate-200/80 bg-white/80 p-3 sm:p-3.5 space-y-2.5 select-none">
                                      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
                                        <div className="flex items-center gap-2 text-xs font-semibold text-slate-700">
                                          <Lock className="w-3.5 h-3.5 text-amber-600 flex-shrink-0" />
                                          <span>
                                            +{candidatesList.length - 1} additional corporate{' '}
                                            {candidatesList.length - 1 === 1 ? 'format' : 'formats'} locked
                                          </span>
                                        </div>
                                        <a
                                          href="https://app.ghostlead.co"
                                          target="_blank"
                                          rel="noopener noreferrer"
                                          className="self-start sm:self-center inline-flex items-center justify-center gap-1.5 px-3.5 py-1.5 rounded-lg text-xs font-semibold bg-amber-600 hover:bg-amber-500 text-white shadow-2xs transition-all active:scale-95 cursor-pointer whitespace-nowrap flex-shrink-0"
                                        >
                                          <span>Verify Exact Inbox in GhostLead →</span>
                                        </a>
                                      </div>
                                      <div
                                        className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 select-none pointer-events-none"
                                        aria-hidden="true"
                                      >
                                        {candidatesList.slice(1).map((_, idx) => (
                                          <div
                                            key={`locked-format-${idx}`}
                                            className="flex items-center justify-between gap-2 rounded-lg px-2.5 py-1.5 bg-slate-50/90 border border-slate-200/70 select-none pointer-events-none"
                                          >
                                            <span className="font-mono text-xs text-slate-500 blur-[4px] select-none pointer-events-none truncate">
                                              {`••••••@${targetDomain}`}
                                            </span>
                                            <Lock className="w-3 h-3 text-slate-400 flex-shrink-0" />
                                          </div>
                                        ))}
                                      </div>
                                    </div>
                                  )}
                                </div>
                              </div>
                            ) : (
                              <div className="p-6 sm:p-7 rounded-xl bg-slate-50/90 border border-slate-200/80 text-center flex flex-col items-center justify-center">
                                <p className="text-sm font-medium text-slate-700">
                                  No common email format could be generated for this name.
                                </p>
                              </div>
                            )
                          )}

                          {/* 1. DELIVERABLE / FOUND STATE */}
                          {!isPatternOnly && isDeliverable && (
                            <div
                              className={`rounded-xl p-4 sm:p-4.5 shadow-xs border ${
                                presentation.isLiveVerified
                                  ? 'bg-gradient-to-br from-emerald-50/70 via-slate-50/50 to-white border-emerald-200/70'
                                  : 'bg-gradient-to-br from-slate-50/90 via-blue-50/20 to-slate-50/40 border-slate-200/80'
                              }`}
                            >
                              <div className="flex items-center justify-between gap-2 mb-1.5">
                                <div
                                  className={`flex items-center gap-1.5 text-[11px] font-semibold tracking-wider uppercase ${
                                    presentation.isLiveVerified ? 'text-emerald-700' : 'text-blue-700'
                                  }`}
                                >
                                  {presentation.isLiveVerified ? (
                                    <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                                  ) : (
                                    <Sparkles className="w-3.5 h-3.5 text-blue-600" />
                                  )}
                                  <span>{presentation.sectionLabel}</span>
                                </div>
                                {emailResult.pattern && (
                                  <span
                                    className={`font-mono text-[11px] px-2.5 py-0.5 rounded-full font-semibold border shadow-2xs ${
                                      presentation.isLiveVerified
                                        ? 'bg-emerald-100/80 text-emerald-800 border-emerald-200/60'
                                        : 'bg-blue-100/80 text-blue-800 border-blue-200/60'
                                    }`}
                                  >
                                    Pattern: {emailResult.pattern}
                                  </span>
                                )}
                              </div>
                              {presentation.note && (
                                <p className="text-xs text-slate-600 mb-2">
                                  {presentation.note}
                                </p>
                              )}

                              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-1">
                                <div className="font-mono text-base sm:text-lg font-bold text-slate-900 break-all select-all">
                                  {emailResult.email}
                                </div>
                                <button
                                  type="button"
                                  onClick={() => handleCopyEmail(emailResult.email)}
                                  className="self-start sm:self-center inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-xs font-semibold bg-white hover:bg-slate-50 text-slate-700 hover:text-slate-900 border border-slate-200/90 shadow-2xs transition-all active:scale-95 cursor-pointer flex-shrink-0"
                                >
                                  {copiedEmail === emailResult.email ? (
                                    <>
                                      <Check className="w-3.5 h-3.5 text-emerald-600 flex-shrink-0" />
                                      <span className="text-emerald-700">Copied!</span>
                                    </>
                                  ) : (
                                    <>
                                      <Copy className="w-3.5 h-3.5 text-slate-500 flex-shrink-0" />
                                      <span>Copy Email</span>
                                    </>
                                  )}
                                </button>
                              </div>
                            </div>
                          )}

                          {/* 2. CATCH-ALL / RISKY STATE */}
                          {!isPatternOnly && isCatchAllOrRisky && (
                            <div className="space-y-3">
                              {candidateEmail && (
                                <div className="bg-gradient-to-br from-amber-50/70 via-slate-50/60 to-white border border-amber-200/70 rounded-xl p-4 shadow-xs">
                                  <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
                                    <div className={`flex items-center gap-1.5 text-[11px] font-semibold text-amber-800 tracking-wider ${isPatternOnly ? '' : 'uppercase'}`}>
                                      <Sparkles className="w-3.5 h-3.5 text-amber-600" />
                                      <span>{presentation.sectionLabel}</span>
                                    </div>
                                    <div className="flex items-center gap-1.5 flex-wrap">
                                      <span className="inline-flex items-center gap-1 text-[11px] bg-amber-100/90 text-amber-900 px-2.5 py-0.5 rounded-full font-semibold border border-amber-200/70 shadow-2xs">
                                        <AlertCircle className="w-3 h-3 text-amber-700 flex-shrink-0" />
                                        <span>{isRisky && !isCatchAll ? 'Risky · Unverified' : 'Catch-All / Risky'}</span>
                                      </span>
                                      {candidatePattern && (
                                        <span className="font-mono text-[11px] bg-white text-amber-900 px-2.5 py-0.5 rounded-full font-semibold border border-amber-200/60 shadow-2xs">
                                          Pattern: {candidatePattern}
                                        </span>
                                      )}
                                    </div>
                                  </div>
                                  {presentation.note && (
                                    <p className="text-xs text-amber-900/90 mb-2">
                                      {presentation.note}
                                    </p>
                                  )}
                                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-1">
                                    <div className="font-mono text-base sm:text-lg font-bold text-slate-900 break-all select-all">
                                      {candidateEmail}
                                    </div>
                                    <button
                                      type="button"
                                      onClick={() => handleCopyEmail(candidateEmail)}
                                      className="self-start sm:self-center inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-xs font-semibold bg-white hover:bg-slate-50 text-slate-700 hover:text-slate-900 border border-slate-200/90 shadow-2xs transition-all active:scale-95 cursor-pointer flex-shrink-0"
                                    >
                                      {copiedEmail === candidateEmail ? (
                                        <>
                                          <Check className="w-3.5 h-3.5 text-emerald-600 flex-shrink-0" />
                                          <span className="text-emerald-700">Copied!</span>
                                        </>
                                      ) : (
                                        <>
                                          <Copy className="w-3.5 h-3.5 text-slate-500 flex-shrink-0" />
                                          <span>Copy Email</span>
                                        </>
                                      )}
                                    </button>
                                  </div>
                                </div>
                              )}

                              {/* Clear Catch-All / Risky Notice Card */}
                              <div className="p-4 sm:p-5 rounded-xl bg-amber-50/80 border border-amber-200/80 text-amber-950 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3.5">
                                <div className="flex items-start gap-3 min-w-0">
                                  <div className="w-8 h-8 rounded-lg bg-amber-100 border border-amber-200 flex items-center justify-center text-amber-700 flex-shrink-0 mt-0.5">
                                    <AlertCircle className="w-4 h-4" />
                                  </div>
                                  <div className="text-xs sm:text-sm leading-relaxed min-w-0">
                                    <div className="font-bold text-amber-900 text-xs uppercase tracking-wider mb-0.5">
                                      {isCatchAll ? 'Catch-All Domain Notice' : 'Catch-All / Risky Domain Notice'}
                                    </div>
                                    <p className="text-amber-950 font-medium">
                                      <strong className="font-mono font-semibold">{targetDomain}</strong>{' '}
                                      {isCatchAll
                                        ? 'is a catch-all domain, so single-mailbox deliverability cannot be guaranteed.'
                                        : 'is flagged as a risky domain, so single-mailbox deliverability cannot be guaranteed.'}
                                    </p>
                                  </div>
                                </div>
                                <a
                                  href="https://app.ghostlead.co"
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="w-full sm:w-auto flex-shrink-0 bg-amber-600 hover:bg-amber-500 text-white font-medium px-4 py-2 rounded-xl shadow-xs transition-all flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap active:scale-95 text-xs font-semibold"
                                >
                                  <span>Verify / Export in GhostLead →</span>
                                </a>
                              </div>
                            </div>
                          )}

                          {/* 3. UNDELIVERABLE / NOT FOUND STATE */}
                          {!isPatternOnly && isUndeliverable && (
                            <div className="p-6 sm:p-7 rounded-xl bg-slate-50/90 border border-slate-200/80 text-center flex flex-col items-center justify-center">
                              <div className="w-11 h-11 rounded-full bg-slate-100 border border-slate-200 flex items-center justify-center text-slate-400 mb-3">
                                <X className="w-5 h-5 text-slate-500" />
                              </div>
                              <h3 className="text-sm sm:text-base font-semibold text-slate-900">
                                Not found / Undeliverable
                              </h3>
                              <p className="mt-1.5 text-xs sm:text-sm text-slate-500 max-w-md mx-auto leading-relaxed">
                                No likely email pattern could be confirmed for <strong className="text-slate-700">{targetName}</strong> at <span className="font-mono text-slate-700 font-medium">{targetDomain}</span>.
                              </p>
                              <div className="mt-4 flex flex-wrap gap-2 justify-center">
                                <button
                                  type="button"
                                  onClick={() => {
                                    setSandboxTab('domain-lookup');
                                    setDomain(targetDomain);
                                    handleDemoVerify(null, targetDomain);
                                  }}
                                  className="text-xs font-semibold px-3 py-1.5 rounded-lg bg-white border border-slate-200 hover:bg-slate-100 text-slate-700 transition-all cursor-pointer flex items-center gap-1.5"
                                >
                                  <Globe className="w-3.5 h-3.5" />
                                  <span>Inspect Domain Infrastructure</span>
                                </button>
                              </div>
                            </div>
                          )}

                          {/* Extension & Export Footer Trust Banner */}
                          <div className="mt-2 pt-4 border-t border-black/[0.06] flex flex-col md:flex-row items-start md:items-center justify-between gap-3 bg-slate-50/50 -mx-5 sm:-mx-6 -mb-5 sm:-mb-6 p-5 sm:p-6 rounded-b-2xl">
                            <div className="flex items-start gap-2.5 max-w-xl text-xs text-[#6e6e73] leading-relaxed">
                              <ShieldCheck className="w-4 h-4 text-purple-600 flex-shrink-0 mt-0.5" />
                              <p>
                                <strong className="text-[#1d1d1f] font-semibold">{presentation.footerHeadline}</strong>{' '}
                                {presentation.footerBody}
                              </p>
                            </div>
                            <a
                              href="https://app.ghostlead.co"
                              target="_blank"
                              rel="noopener noreferrer"
                              className="w-full md:w-auto flex-shrink-0 bg-blue-600 hover:bg-blue-500 text-white font-medium px-4 py-2 rounded-xl shadow-sm hover:shadow-blue-500/25 transition-all flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap active:scale-95 text-xs sm:text-sm"
                            >
                              <span>Start Free in GhostLead →</span>
                            </a>
                          </div>
                        </motion.div>
                      );
                    })()
                  ) : emailError ? (
                    <motion.div 
                      key="email-error-card"
                      initial={{ opacity: 0, y: 6 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, y: -6 }}
                      transition={FAST_TRANSITION}
                      className="transform-gpu will-change-transform p-4 sm:p-5 rounded-2xl bg-rose-50/70 border border-rose-200/70 shadow-2xs flex items-center justify-between gap-3 text-rose-900"
                    >
                      <div className="flex items-center gap-3">
                        <div className="w-9 h-9 rounded-xl bg-rose-100/80 border border-rose-200 flex items-center justify-center flex-shrink-0 text-rose-600">
                          <AlertCircle className="w-5 h-5" />
                        </div>
                        <div>
                          <div className="text-xs font-bold text-rose-700 uppercase tracking-wider">
                            Inspection Notice
                          </div>
                          <div className="text-sm text-rose-950 mt-0.5">
                            {emailError}
                          </div>
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => setEmailError(null)}
                        className="text-rose-400 hover:text-rose-700 p-1.5 rounded-lg hover:bg-rose-100/60 transition-colors cursor-pointer flex-shrink-0"
                        title="Dismiss"
                      >
                        <X className="w-4 h-4" />
                      </button>
                    </motion.div>
                  ) : (
                    <div key="email-idle-prompt" className="border border-dashed border-slate-200 rounded-2xl p-8 bg-slate-50/50 text-center">
                      <Sparkles className="h-6 w-6 text-slate-400 mx-auto mb-3" aria-hidden="true" />
                      <p className="text-sm font-semibold text-slate-700">
                        Find likely professional email addresses
                      </p>
                      <p className="mt-1 text-sm text-slate-500">
                        Enter any contact&apos;s name (single or full) and corporate domain to discover likely email patterns.
                      </p>
                    </div>
                  )
                ) : (
                  /* DOMAIN LOOKUP TAB CONTENT */
                  isVerifying ? (
                    <motion.div 
                      key="live-pipeline"
                      initial={{ opacity: 0, y: 6 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, y: -6 }}
                      transition={FAST_TRANSITION}
                      className="transform-gpu will-change-transform space-y-2.5 p-3.5 sm:p-4 rounded-2xl bg-slate-50/80 border border-black/[0.05]"
                    >
                      <div className="flex items-center justify-between pb-2 border-b border-black/[0.04] text-[10px] font-semibold text-[#86868b] uppercase tracking-wider">
                        <span>Domain email setup check</span>
                        <span className="text-purple-600 animate-pulse">Inspecting mail infrastructure...</span>
                      </div>

                      {/* Stage 1 */}
                      <div className={`p-2.5 rounded-xl border flex items-center justify-between text-xs transition-colors ${
                        verifyStep >= 1 ? 'bg-white border-black/[0.06] text-[#1d1d1f] shadow-2xs' : 'bg-slate-100/40 border-black/[0.03] text-slate-400'
                      }`}>
                        <div className="flex items-center gap-2.5 min-w-0">
                          <span className="text-base flex-shrink-0">🔍</span>
                          <div className="min-w-0">
                            <div className="font-semibold text-[#1d1d1f] text-xs">Domain format</div>
                            <div className="text-[11px] text-[#86868b] truncate">
                              Validating format for {cleanDomainDisplay}
                            </div>
                          </div>
                        </div>
                        {verifyStep >= 1 ? (
                          <span className="flex items-center gap-1 text-[10px] font-bold text-emerald-700 bg-emerald-50 border border-emerald-200/60 px-2 py-0.5 rounded-full flex-shrink-0">
                            <Check className="w-3 h-3" /> Valid
                          </span>
                        ) : (
                          <span className="text-[10px] text-slate-400 uppercase tracking-wider flex-shrink-0">Pending</span>
                        )}
                      </div>

                      {/* Stage 2 */}
                      <div className={`p-2.5 rounded-xl border flex items-center justify-between text-xs transition-colors ${
                        verifyStep >= 2 ? 'bg-white border-black/[0.06] text-[#1d1d1f] shadow-2xs' : 'bg-slate-100/40 border-black/[0.03] text-slate-400'
                      }`}>
                        <div className="flex items-center gap-2.5 min-w-0">
                          <span className="text-base flex-shrink-0">⚙️</span>
                          <div className="min-w-0">
                            <div className="font-semibold text-[#1d1d1f] text-xs">Mail server lookup</div>
                            <div className="text-[11px] text-[#86868b] truncate">
                              Querying exchange servers for {cleanDomainDisplay}
                            </div>
                          </div>
                        </div>
                        {verifyStep >= 2 ? (
                          <span className="flex items-center gap-1 text-[10px] font-bold text-emerald-700 bg-emerald-50 border border-emerald-200/60 px-2 py-0.5 rounded-full flex-shrink-0">
                            <Check className="w-3 h-3" /> Resolved
                          </span>
                        ) : (
                          <span className="text-[10px] text-slate-400 uppercase tracking-wider flex-shrink-0">
                            {verifyStep === 1 ? 'Querying...' : 'Waiting'}
                          </span>
                        )}
                      </div>

                      {/* Stage 3 */}
                      <div className={`p-2.5 rounded-xl border flex items-center justify-between text-xs transition-colors ${
                        verifyStep >= 3 ? 'bg-white border-black/[0.06] text-[#1d1d1f] shadow-2xs' : 'bg-slate-100/40 border-black/[0.03] text-slate-400'
                      }`}>
                        <div className="flex items-center gap-2.5 min-w-0">
                          <span className="text-base flex-shrink-0">🛡️</span>
                          <div className="min-w-0">
                            <div className="font-semibold text-[#1d1d1f] text-xs">Email provider detection</div>
                            <div className="text-[11px] text-[#86868b] truncate">
                              Inspecting mail security records
                            </div>
                          </div>
                        </div>
                        {verifyStep >= 3 ? (
                          <span className="flex items-center gap-1 text-[10px] font-bold text-emerald-700 bg-emerald-50 border border-emerald-200/60 px-2 py-0.5 rounded-full flex-shrink-0">
                            <Check className="w-3 h-3" /> Complete
                          </span>
                        ) : (
                          <span className="text-[10px] text-slate-400 uppercase tracking-wider flex-shrink-0">
                            {verifyStep === 2 ? 'Analyzing...' : 'Waiting'}
                          </span>
                        )}
                      </div>
                    </motion.div>
                  ) : verifyResult && verifyResult.ok ? (
                    <motion.div 
                      key="result-card"
                      initial={{ opacity: 0, y: 6 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, y: -6 }}
                      transition={FAST_TRANSITION}
                      className="transform-gpu will-change-transform p-5 sm:p-6 rounded-2xl bg-white border border-black/[0.06] shadow-sm flex flex-col gap-4 text-left"
                    >
                      {/* Domain & Status Badge */}
                      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 pb-3 border-b border-black/[0.05]">
                        <div className="flex items-center gap-2.5 min-w-0">
                          <div className="w-9 h-9 rounded-xl bg-purple-50 border border-purple-100 flex items-center justify-center text-purple-600 flex-shrink-0">
                            <Globe className="w-4 h-4 text-purple-600" />
                          </div>
                          <div className="min-w-0">
                            <span className="text-[10px] font-semibold text-[#86868b] uppercase tracking-wider block">Target Domain</span>
                            <span className="font-mono font-semibold text-[#1d1d1f] text-base sm:text-lg truncate block">
                              {verifyResult.domain}
                            </span>
                          </div>
                        </div>

                        <div className="flex items-center gap-2 flex-shrink-0 flex-wrap">
                          {verifyResult.hasMx ? (
                            <>
                              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-emerald-50 border border-emerald-200/60 text-emerald-700 shadow-2xs">
                                <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
                                Active Mail Server
                              </span>
                              <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold bg-blue-50 border border-blue-200/60 text-blue-700 shadow-2xs">
                                <CheckCircle2 className="w-3.5 h-3.5 text-blue-500 flex-shrink-0" />
                                SMTP Ping: Ready
                              </span>
                            </>
                          ) : (
                            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-amber-50 border border-amber-200/60 text-amber-700 shadow-2xs">
                              <AlertCircle className="w-3.5 h-3.5 text-amber-500" />
                              No MX Found
                            </span>
                          )}
                        </div>
                      </div>

                      {/* Inspection Grid (3 columns on md+, responsive) */}
                      <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3">
                        {/* 1. Primary Mail Provider */}
                        <div className="bg-slate-50/60 border border-slate-200/80 rounded-xl p-4 shadow-sm flex flex-col justify-between">
                          <div className="flex items-center gap-2 text-[10px] font-semibold text-[#86868b] uppercase tracking-wider mb-2">
                            <Server className="w-3.5 h-3.5 text-blue-600 flex-shrink-0" />
                            <span>Primary Mail Provider</span>
                          </div>
                          <div className="text-sm font-semibold text-[#1d1d1f] tracking-tight">
                            {verifyResult.provider || 'None'}
                          </div>
                        </div>

                        {/* 2. Primary MX Host */}
                        <div className="bg-slate-50/60 border border-slate-200/80 rounded-xl p-4 shadow-sm flex flex-col justify-between">
                          <div className="flex items-center justify-between gap-1 text-[10px] font-semibold text-[#86868b] uppercase tracking-wider mb-2">
                            <span>Primary MX Host</span>
                            <span className="text-[10px] font-medium text-[#86868b] bg-white px-1.5 py-0.5 rounded border border-black/[0.04]">
                              ({verifyResult.mxCount ?? 0} exchange servers)
                            </span>
                          </div>
                          <div className="font-mono text-xs text-[#1d1d1f] truncate" title={verifyResult.primaryMx || 'None'}>
                            {verifyResult.primaryMx || 'None'}
                          </div>
                        </div>

                        {/* 3. SPF Protection */}
                        <div className="bg-slate-50/60 border border-slate-200/80 rounded-xl p-4 shadow-sm flex flex-col justify-between sm:col-span-2 md:col-span-1">
                          <div className="flex items-center gap-1.5 text-[10px] font-semibold text-[#86868b] uppercase tracking-wider mb-2">
                            <ShieldCheck className="w-3.5 h-3.5 text-blue-600 flex-shrink-0" />
                            <span>SPF Protection</span>
                          </div>
                          <div>
                            {verifyResult.hasSpf ? (
                              <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-semibold bg-emerald-50 border border-emerald-200/60 text-emerald-700">
                                <Check className="w-3.5 h-3.5 flex-shrink-0" />
                                SPF Record Configured (v=spf1)
                              </span>
                            ) : (
                              <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-semibold bg-slate-100 border border-slate-200 text-slate-500">
                                <X className="w-3.5 h-3.5 flex-shrink-0" />
                                No SPF Detected
                              </span>
                            )}
                          </div>
                        </div>
                      </div>

                      {/* Extension Trust Callout Banner */}
                      <div className="mt-2 pt-4 border-t border-black/[0.06] flex flex-col md:flex-row items-start md:items-center justify-between gap-3 bg-slate-50/50 -mx-5 sm:-mx-6 -mb-5 sm:-mb-6 p-5 sm:p-6 rounded-b-2xl">
                        <div className="flex items-start gap-2.5 max-w-xl text-xs text-[#6e6e73] leading-relaxed">
                          <ChromeIcon className="w-4 h-4 text-purple-600 flex-shrink-0 mt-0.5" />
                          <p>
                            <strong className="text-[#1d1d1f] font-semibold">Live mail infrastructure verified.</strong>{' '}
                            GhostLead executes this direct SMTP handshake right inside LinkedIn—protecting domain health and charging $0 for dead mailboxes.
                          </p>
                        </div>
                        <a
                          href="https://app.ghostlead.co"
                          target="_blank"
                          rel="noopener noreferrer"
                          className="w-full md:w-auto flex-shrink-0 bg-blue-600 hover:bg-blue-500 text-white font-medium px-4 py-2 rounded-xl shadow-sm hover:shadow-blue-500/25 transition-all flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap active:scale-95 text-xs sm:text-sm"
                        >
                          <span>Start Free in GhostLead →</span>
                        </a>
                      </div>
                    </motion.div>
                  ) : verifyError ? (
                    <motion.div 
                      key="error-card"
                      initial={{ opacity: 0, y: 6 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, y: -6 }}
                      transition={FAST_TRANSITION}
                      className="transform-gpu will-change-transform p-4 sm:p-5 rounded-2xl bg-rose-50/70 border border-rose-200/70 shadow-2xs flex items-center justify-between gap-3 text-rose-900"
                    >
                      <div className="flex items-center gap-3">
                        <div className="w-9 h-9 rounded-xl bg-rose-100/80 border border-rose-200 flex items-center justify-center flex-shrink-0 text-rose-600">
                          <AlertCircle className="w-5 h-5" />
                        </div>
                        <div>
                          <div className="text-xs font-bold text-rose-700 uppercase tracking-wider">
                            Inspection Notice
                          </div>
                          <div className="text-sm text-rose-950 mt-0.5">
                            {verifyError}
                          </div>
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => setVerifyError(null)}
                        className="text-rose-400 hover:text-rose-700 p-1.5 rounded-lg hover:bg-rose-100/60 transition-colors cursor-pointer flex-shrink-0"
                        title="Dismiss"
                      >
                        <X className="w-4 h-4" />
                      </button>
                    </motion.div>
                  ) : (
                    <div key="domain-idle-prompt" className="border border-dashed border-slate-200 rounded-2xl p-8 bg-slate-50/50 text-center">
                      <Server className="h-6 w-6 text-slate-400 mx-auto mb-3" aria-hidden="true" />
                      <p className="text-sm font-semibold text-slate-700">
                        Test your target company's mail setup in real-time
                      </p>
                      <p className="mt-1 text-sm text-slate-500">
                        See if their mail server blocks cold outreach or accepts live handshakes before you waste sending credits.
                      </p>
                    </div>
                  )
                )}
              </AnimatePresence>
            </div>

            {/* Subtle Locked Indicator when Limit Reached */}
            {isLimitReached && (
              <div className="transform-gpu will-change-transform mt-4 p-4 rounded-2xl bg-amber-50/80 border border-amber-200/80 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 text-xs sm:text-sm text-amber-950 relative z-10">
                <div className="flex items-center gap-2">
                  <Lock className="w-4 h-4 text-amber-600 flex-shrink-0" />
                  <span>
                    You&apos;ve used all 5 free checks. Create a free GhostLead account to continue verifying emails and exporting leads.
                  </span>
                </div>
                <a
                  href="https://app.ghostlead.co"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="w-full sm:w-auto flex-shrink-0 inline-flex items-center justify-center font-medium px-4 py-2 bg-[#1d1d1f] hover:bg-black text-white rounded-full shadow-sm text-xs transition-all active:scale-95 cursor-pointer whitespace-nowrap"
                >
                  Start Free →
                </a>
              </div>
            )}

          </div>
        </div>

      </section>

      {/* ========================================================= */}
      {/* 5. FEATURES SECTION (6 ALTERNATING ZIG-ZAG ROWS)          */}
      {/* ========================================================= */}
      <section id="features" className="py-20 max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 scroll-mt-24 sm:scroll-mt-28">
        
        {/* Section Header */}
        <div className="text-center max-w-2xl mx-auto mb-16">
          <h2 className="text-3xl sm:text-4xl text-slate-900 font-extrabold tracking-tight leading-tight">
            Turn LinkedIn Profiles into Verified, Ready-to-Send Leads
          </h2>
          <p className="mt-3 text-base sm:text-lg text-[#86868b]">
            Everything you need to prospect safely, eliminate bounces, and export clean data without manual work.
          </p>
        </div>

        {/* 6 Stacked Zig-Zag Rows */}
        <div className="space-y-24 lg:space-y-32">
          
          {/* Row 1: Zero Ban Risk */}
          <div className="flex flex-col lg:flex-row items-center gap-12 lg:gap-20">
            {/* Copy Column */}
            <div className="w-full lg:w-1/2 space-y-4">
              <div>
                <span className="inline-flex rounded-full bg-blue-50 text-blue-600 border border-blue-100 px-3 py-1 text-xs font-semibold tracking-wide">
                  Zero Ban Risk • Human-Paced Scrape Engine
                </span>
              </div>
              <h3 className="text-3xl sm:text-4xl font-extrabold tracking-tight text-slate-900">
                Prospect entire LinkedIn searches &amp; people directories in one click
              </h3>
              <p className="text-base text-slate-600 leading-relaxed">
                Collect valid B2B contacts directly from your browser without opening endless tabs, triggering velocity alarms, or risking LinkedIn account safety. Every profile is scanned with human-paced natural behaviors.
              </p>
              <ul className="space-y-3 pt-2">
                <li className="flex items-start gap-3">
                  <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-blue-50 text-blue-600" aria-hidden="true">
                    <Check className="h-3 w-3 stroke-[2.5]" />
                  </span>
                  <span className="text-base text-slate-600">
                    10-profile search view capture in sub-5 seconds
                  </span>
                </li>
                <li className="flex items-start gap-3">
                  <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-blue-50 text-blue-600" aria-hidden="true">
                    <Check className="h-3 w-3 stroke-[2.5]" />
                  </span>
                  <span className="text-base text-slate-600">
                    Dynamic scroll &amp; pacing injection checks
                  </span>
                </li>
                <li className="flex items-start gap-3">
                  <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-blue-50 text-blue-600" aria-hidden="true">
                    <Check className="h-3 w-3 stroke-[2.5]" />
                  </span>
                  <span className="text-base text-slate-600">
                    Direct profile-to-prospect data matching
                  </span>
                </li>
              </ul>
              <div className="pt-2">
                <a
                  href={CHROME_EXTENSION_URL}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center justify-center gap-2 bg-white hover:bg-slate-50 active:bg-slate-100 text-[#0F172A] border border-slate-200 hover:border-slate-300 font-semibold text-sm px-5 py-2.5 rounded-xl shadow-2xs transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 focus-visible:ring-offset-2 cursor-pointer"
                >
                  <ChromeIcon className="w-4 h-4 text-blue-600 flex-shrink-0" />
                  <span>Install Chrome Extension →</span>
                </a>
              </div>
            </div>

            {/* Visual Panel Column */}
            <div className="w-full lg:w-1/2" aria-hidden="true">
              <div className="relative mx-auto w-full max-w-md [perspective:1200px] [transform-style:preserve-3d]">
                {/* Glow */}
                <div 
                  className="absolute -inset-6 -z-10 rounded-full bg-blue-500/20 blur-3xl pointer-events-none" 
                  aria-hidden="true" 
                />

                {/* Offset Ghost Layer to fake depth */}
                <div 
                  className="absolute inset-0 rounded-2xl border border-white/10 bg-slate-800/60 pointer-events-none translate-x-2.5 translate-y-2.5 scale-[0.98] lg:[transform:rotateX(8deg)_rotateY(-12deg)] motion-reduce:transform-none" 
                  aria-hidden="true" 
                />

                {/* Main Dark Glass Panel */}
                <div className="relative rounded-2xl border border-white/10 bg-slate-900/90 backdrop-blur p-5 space-y-3 text-left transition-transform duration-500 lg:[transform:rotateX(8deg)_rotateY(-12deg)] hover:lg:[transform:rotateX(4deg)_rotateY(-6deg)] motion-reduce:transition-none motion-reduce:transform-none shadow-[0_40px_100px_rgba(59,130,246,0.2)]">
                  {/* Top bar (3 small dots + faux address pill with 'Search results • People') */}
                  <div className="flex items-center justify-between pb-2.5 border-b border-white/10">
                    <div className="flex items-center gap-1.5">
                      <span className="w-2.5 h-2.5 rounded-full bg-rose-500/80" />
                      <span className="w-2.5 h-2.5 rounded-full bg-amber-500/80" />
                      <span className="w-2.5 h-2.5 rounded-full bg-emerald-500/80" />
                    </div>
                    <div className="rounded-md bg-slate-800 border border-white/10 px-2.5 py-0.5 text-[10px] text-slate-300">
                      Search results • People
                    </div>
                    <div className="w-10" />
                  </div>

                  {/* 3 skeleton profile cards (initials circle + two grey bars, selected with emerald outline + overlay chip) */}
                  <div className="space-y-2 py-1">
                    {/* Selected Card 1 */}
                    <div className="relative rounded-xl border border-emerald-500/60 bg-emerald-950/20 p-2.5 flex items-center justify-between">
                      <div className="flex items-center gap-2.5">
                        <div className="w-7 h-7 rounded-full bg-slate-800 border border-emerald-500/40 text-emerald-300 flex items-center justify-center text-[10px] font-bold">
                          JD
                        </div>
                        <div className="space-y-1.5">
                          <div className="w-24 sm:w-28 h-2 rounded bg-slate-600" />
                          <div className="w-16 sm:w-20 h-1.5 rounded bg-slate-700" />
                        </div>
                      </div>
                      <span className="inline-flex items-center rounded-full bg-emerald-500/20 border border-emerald-500/40 px-2 py-0.5 text-[10px] font-semibold text-emerald-300">
                        +10 Prospects
                      </span>
                    </div>

                    {/* Selected Card 2 */}
                    <div className="relative rounded-xl border border-emerald-500/60 bg-emerald-950/20 p-2.5 flex items-center justify-between">
                      <div className="flex items-center gap-2.5">
                        <div className="w-7 h-7 rounded-full bg-slate-800 border border-emerald-500/40 text-emerald-300 flex items-center justify-center text-[10px] font-bold">
                          MR
                        </div>
                        <div className="space-y-1.5">
                          <div className="w-28 sm:w-32 h-2 rounded bg-slate-600" />
                          <div className="w-20 sm:w-24 h-1.5 rounded bg-slate-700" />
                        </div>
                      </div>
                      <span className="inline-flex items-center rounded-full bg-emerald-500/20 border border-emerald-500/40 px-2 py-0.5 text-[10px] font-semibold text-emerald-300">
                        +10 Prospects
                      </span>
                    </div>

                    {/* Card 3 (Unselected Skeleton) */}
                    <div className="rounded-xl border border-white/5 bg-slate-800/40 p-2.5 flex items-center justify-between">
                      <div className="flex items-center gap-2.5">
                        <div className="w-7 h-7 rounded-full bg-slate-800 border border-white/10 flex items-center justify-center text-[10px] font-semibold text-slate-400">
                          SL
                        </div>
                        <div className="space-y-1.5">
                          <div className="w-20 sm:w-24 h-2 rounded bg-slate-700" />
                          <div className="w-14 sm:w-16 h-1.5 rounded bg-slate-800" />
                        </div>
                      </div>
                      <div className="w-4 h-4 rounded border border-white/10 bg-slate-800/60" />
                    </div>
                  </div>

                  {/* Floating Badge (overlapping bottom-right edge) */}
                  <div className="pt-2 sm:pt-0 sm:absolute sm:-bottom-3 sm:-right-3">
                    <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-400/30 bg-emerald-500/15 text-emerald-300 backdrop-blur px-3 py-1 text-xs font-medium shadow-lg whitespace-normal sm:whitespace-nowrap text-center">
                      <span className="w-2 h-2 rounded-full bg-emerald-400 shrink-0" />
                      Safe: Capturing 10 Leads
                    </span>
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Row 2: Auto-Mapped Headers */}
          <div className="flex flex-col lg:flex-row-reverse items-center gap-12 lg:gap-20">
            {/* Copy Column */}
            <div className="w-full lg:w-1/2 space-y-4">
              <div>
                <span className="inline-flex rounded-full bg-indigo-50 text-indigo-600 border border-indigo-100 px-3 py-1 text-xs font-semibold tracking-wide">
                  Auto-Mapped Headers • CSV Injection Guard
                </span>
              </div>
              <h3 className="text-3xl sm:text-4xl font-extrabold tracking-tight text-slate-900">
                Upload unformatted CSV lists and export outbound-ready presets
              </h3>
              <p className="text-base text-slate-600 leading-relaxed">
                Upload bulk CSV files containing unaligned data columns from 1,000 to 10,000 rows. Our local parsing sandbox automatically standardizes headers, checks syntax, and formats ready-to-import lists mapped specifically for Instantly, Smartlead, and Lemlist.
              </p>
              <ul className="space-y-3 pt-2">
                <li className="flex items-start gap-3">
                  <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-blue-50 text-blue-600" aria-hidden="true">
                    <Check className="h-3 w-3 stroke-[2.5]" />
                  </span>
                  <span className="text-base text-slate-600">
                    Intuitive client-side header mapping engine
                  </span>
                </li>
                <li className="flex items-start gap-3">
                  <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-blue-50 text-blue-600" aria-hidden="true">
                    <Check className="h-3 w-3 stroke-[2.5]" />
                  </span>
                  <span className="text-base text-slate-600">
                    Automatic name formatting and sanitization
                  </span>
                </li>
                <li className="flex items-start gap-3">
                  <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-blue-50 text-blue-600" aria-hidden="true">
                    <Check className="h-3 w-3 stroke-[2.5]" />
                  </span>
                  <span className="text-base text-slate-600">
                    Instant presets exported with safety standards
                  </span>
                </li>
              </ul>
            </div>

            {/* Visual Panel Column */}
            <div className="w-full lg:w-1/2" aria-hidden="true">
              <div className="relative mx-auto w-full max-w-md [perspective:1200px] [transform-style:preserve-3d]">
                {/* Glow */}
                <div 
                  className="absolute -inset-6 -z-10 rounded-full bg-indigo-500/20 blur-3xl pointer-events-none" 
                  aria-hidden="true" 
                />

                {/* Offset Ghost Layer to fake depth (mirrored tilt) */}
                <div 
                  className="absolute inset-0 rounded-2xl border border-white/10 bg-slate-800/60 pointer-events-none -translate-x-2.5 translate-y-2.5 scale-[0.98] lg:[transform:rotateX(8deg)_rotateY(12deg)] motion-reduce:transform-none" 
                  aria-hidden="true" 
                />

                {/* Main Dark Glass Panel */}
                <div className="relative rounded-2xl border border-white/10 bg-slate-900/90 backdrop-blur p-5 space-y-3 text-left transition-transform duration-500 lg:[transform:rotateX(8deg)_rotateY(12deg)] hover:lg:[transform:rotateX(4deg)_rotateY(6deg)] motion-reduce:transition-none motion-reduce:transform-none shadow-[0_40px_100px_rgba(99,102,241,0.25)]">
                  {/* Dashed drop zone */}
                  <div className="rounded-xl border border-dashed border-white/20 bg-slate-800/40 p-3 text-center space-y-0.5">
                    <div className="text-xs font-medium text-slate-200">
                      Drop Unformatted B2B CSV here
                    </div>
                    <div className="text-[11px] text-slate-400">
                      1k-10k rows
                    </div>
                  </div>

                  {/* Two pipeline step chips */}
                  <div className="flex flex-wrap items-center gap-2">
                    <div className="inline-flex items-center gap-1.5 rounded-lg border border-white/10 bg-slate-800/60 px-2.5 py-1 text-xs text-slate-300">
                      <Check className="h-3 w-3 text-emerald-400 stroke-[2.5]" />
                      <span>Deduplicating names</span>
                    </div>
                    <div className="inline-flex items-center gap-1.5 rounded-lg border border-white/10 bg-slate-800/60 px-2.5 py-1 text-xs text-slate-300">
                      <Check className="h-3 w-3 text-emerald-400 stroke-[2.5]" />
                      <span>Denoising data</span>
                    </div>
                  </div>

                  {/* Three export preset chips side by side */}
                  <div className="grid grid-cols-3 gap-2">
                    <div className="rounded-lg border border-indigo-400/40 bg-indigo-500/15 px-2 py-1.5 text-center text-[11px] sm:text-xs font-semibold text-indigo-300 shadow-sm truncate">
                      Instantly.ai
                    </div>
                    <div className="rounded-lg border border-white/10 bg-slate-800/60 px-2 py-1.5 text-center text-[11px] sm:text-xs text-slate-300 truncate">
                      Smartlead
                    </div>
                    <div className="rounded-lg border border-white/10 bg-slate-800/60 px-2 py-1.5 text-center text-[11px] sm:text-xs text-slate-300 truncate">
                      Lemlist
                    </div>
                  </div>

                  {/* 1-Click Outbound Ready check tag */}
                  <div>
                    <span className="inline-flex items-center gap-1.5 rounded-lg border border-teal-400/20 bg-teal-500/10 px-3 py-1.5 text-xs font-medium text-teal-200">
                      <Check className="h-3 w-3 text-teal-300 stroke-[2.5]" />
                      <span>1-Click Outbound Ready</span>
                    </span>
                  </div>

                  {/* Small shield row: CSV Injection protection: On */}
                  <div className="flex items-center gap-2 text-xs text-slate-400 pt-1 border-t border-white/10">
                    <ShieldCheck className="h-3.5 w-3.5 text-emerald-400 shrink-0" />
                    <span>CSV Injection protection: On</span>
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Row 3: Sub-100ms Diagnostics */}
          <div className="flex flex-col lg:flex-row items-center gap-12 lg:gap-20">
            {/* Copy Column */}
            <div className="w-full lg:w-1/2 space-y-4">
              <div>
                <span className="inline-flex rounded-full bg-teal-50 text-teal-600 border border-teal-100 px-3 py-1 text-xs font-semibold tracking-wide">
                  Sub-100ms Diagnostics Cache Hits
                </span>
              </div>
              <h3 className="text-3xl sm:text-4xl font-extrabold tracking-tight text-slate-900">
                Inspect mail infrastructure and identify target setup in real-time
              </h3>
              <p className="text-base text-slate-600 leading-relaxed">
                Know your target&apos;s technical setup before sending. Gain sub-100ms insights into exact target email formatting ({'{first}.{last}'} heuristic) and real-time host mail providers like Google Workspace or Microsoft 365, all verified in flight.
              </p>
              <ul className="space-y-3 pt-2">
                <li className="flex items-start gap-3">
                  <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-blue-50 text-blue-600" aria-hidden="true">
                    <Check className="h-3 w-3 stroke-[2.5]" />
                  </span>
                  <span className="text-base text-slate-600">
                    Real-time active host verification telemetry
                  </span>
                </li>
                <li className="flex items-start gap-3">
                  <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-blue-50 text-blue-600" aria-hidden="true">
                    <Check className="h-3 w-3 stroke-[2.5]" />
                  </span>
                  <span className="text-base text-slate-600">
                    Automated {'{first}.{last}'} heuristic detector (95% Confidence)
                  </span>
                </li>
                <li className="flex items-start gap-3">
                  <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-blue-50 text-blue-600" aria-hidden="true">
                    <Check className="h-3 w-3 stroke-[2.5]" />
                  </span>
                  <span className="text-base text-slate-600">
                    Google Workspace vs Microsoft 365 active detection
                  </span>
                </li>
              </ul>
            </div>

            {/* Visual Panel Column */}
            <div className="w-full lg:w-1/2" aria-hidden="true">
              <div className="relative mx-auto w-full max-w-md [perspective:1200px] [transform-style:preserve-3d]">
                {/* Glow */}
                <div 
                  className="absolute -inset-6 -z-10 rounded-full bg-teal-500/20 blur-3xl pointer-events-none" 
                  aria-hidden="true" 
                />

                {/* Offset Ghost Layer to fake depth */}
                <div 
                  className="absolute inset-0 rounded-2xl border border-white/10 bg-slate-800/60 pointer-events-none translate-x-2.5 translate-y-2.5 scale-[0.98] lg:[transform:rotateX(8deg)_rotateY(-12deg)] motion-reduce:transform-none" 
                  aria-hidden="true" 
                />

                {/* Main Dark Glass Panel */}
                <div className="relative rounded-2xl border border-white/10 bg-slate-900/90 backdrop-blur p-5 space-y-3 text-left transition-transform duration-500 lg:[transform:rotateX(8deg)_rotateY(-12deg)] hover:lg:[transform:rotateX(4deg)_rotateY(-6deg)] motion-reduce:transition-none motion-reduce:transform-none shadow-[0_40px_100px_rgba(20,184,166,0.2)]">
                  {/* Header: Domain Verification + company.com */}
                  <div className="flex items-center justify-between pb-2 border-b border-white/10">
                    <span className="text-xs font-semibold text-slate-400 uppercase tracking-wider">Domain Verification</span>
                    <span className="font-mono text-xs font-medium text-slate-200">company.com</span>
                  </div>

                  {/* Green-dot line: MX server connectivity active */}
                  <div className="flex items-center gap-2 py-0.5">
                    <span className="w-2 h-2 rounded-full bg-emerald-400 shrink-0" />
                    <span className="text-xs font-medium text-emerald-300">MX server connectivity active</span>
                  </div>

                  {/* 3-step vertical timeline with check dots */}
                  <div className="space-y-2 pl-1 border-l border-emerald-500/30 ml-2 py-0.5">
                    <div className="flex items-center gap-2.5 -ml-[7px]">
                      <span className="w-3 h-3 rounded-full bg-emerald-500 text-slate-950 flex items-center justify-center shrink-0">
                        <Check className="h-2 w-2 stroke-[3]" />
                      </span>
                      <span className="text-xs text-slate-300">DNS lookup</span>
                    </div>
                    <div className="flex items-center gap-2.5 -ml-[7px]">
                      <span className="w-3 h-3 rounded-full bg-emerald-500 text-slate-950 flex items-center justify-center shrink-0">
                        <Check className="h-2 w-2 stroke-[3]" />
                      </span>
                      <span className="text-xs text-slate-300">MX records resolved</span>
                    </div>
                    <div className="flex items-center gap-2.5 -ml-[7px]">
                      <span className="w-3 h-3 rounded-full bg-emerald-500 text-slate-950 flex items-center justify-center shrink-0">
                        <Check className="h-2 w-2 stroke-[3]" />
                      </span>
                      <span className="text-xs text-slate-300">Host detected</span>
                    </div>
                  </div>

                  {/* Two provider status cards side by side */}
                  <div className="grid grid-cols-2 gap-2 pt-0.5">
                    <div className="rounded-xl border border-emerald-500/30 bg-emerald-950/20 p-2.5 flex items-center justify-between">
                      <span className="text-xs font-medium text-slate-200">Google Workspace</span>
                      <span className="w-2 h-2 rounded-full bg-emerald-400 shrink-0" />
                    </div>
                    <div className="rounded-xl border border-white/5 bg-slate-800/30 p-2.5 flex items-center justify-between opacity-50">
                      <span className="text-xs font-medium text-slate-400">Microsoft 365</span>
                      <span className="w-2 h-2 rounded-full bg-slate-600 shrink-0" />
                    </div>
                  </div>

                  {/* Chip: Email Pattern Found with {first}.{last} */}
                  <div className="pt-0.5">
                    <div className="inline-flex items-center gap-2 rounded-lg border border-teal-400/30 bg-teal-500/10 px-3 py-1.5 text-xs text-teal-200">
                      <span className="text-slate-400">Email Pattern Found:</span>
                      <span className="font-mono font-semibold text-emerald-300">{'{first}.{last}'}</span>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Row 4: ZERO WASTE */}
          <div className="flex flex-col lg:flex-row-reverse items-center gap-12 lg:gap-20">
            {/* Copy Column */}
            <div className="w-full lg:w-1/2 space-y-4">
              <div>
                <span className="inline-flex rounded-full bg-teal-50 text-teal-600 border border-teal-100 px-3 py-1 text-xs font-semibold tracking-wide">
                  ZERO WASTE
                </span>
              </div>
              <h3 className="text-3xl sm:text-4xl font-extrabold tracking-tight text-slate-900">
                Dead Emails Cost $0.
              </h3>
              <ul className="space-y-3 pt-2">
                <li className="flex items-start gap-3">
                  <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-blue-50 text-blue-600" aria-hidden="true">
                    <Check className="h-3 w-3 stroke-[2.5]" />
                  </span>
                  <span className="text-base text-slate-600">
                    Stop burning money on stale database dumps.
                  </span>
                </li>
                <li className="flex items-start gap-3">
                  <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-blue-50 text-blue-600" aria-hidden="true">
                    <Check className="h-3 w-3 stroke-[2.5]" />
                  </span>
                  <span className="text-base text-slate-600">
                    We only charge credits for 100% deliverable emails—risky and invalid mailboxes are completely free so your sender reputation stays bulletproof.
                  </span>
                </li>
              </ul>
            </div>

            {/* Visual Panel Column */}
            <div className="w-full lg:w-1/2" aria-hidden="true">
              <div className="relative mx-auto w-full max-w-md [perspective:1200px] [transform-style:preserve-3d]">
                {/* Offset Ghost Layer to fake depth (mirrored tilt) */}
                <div 
                  className="absolute inset-0 rounded-2xl border border-white/10 bg-slate-800/60 pointer-events-none -translate-x-2.5 translate-y-2.5 scale-[0.98] lg:[transform:rotateX(8deg)_rotateY(12deg)] motion-reduce:transform-none" 
                  aria-hidden="true" 
                />

                {/* Main Dark Glass Panel */}
                <div className="relative rounded-2xl border border-white/10 bg-slate-900/90 backdrop-blur p-5 space-y-3 text-left transition-transform duration-500 lg:[transform:rotateX(8deg)_rotateY(12deg)] hover:lg:[transform:rotateX(4deg)_rotateY(6deg)] motion-reduce:transition-none motion-reduce:transform-none shadow-[0_40px_100px_rgba(20,184,166,0.2)]">
                  {/* Shield Indicator + Verified Active Mailbox */}
                  <div className="flex items-center gap-3">
                    <div className="h-12 w-12 rounded-xl bg-teal-500/15 border border-teal-400/30 text-teal-300 flex items-center justify-center shrink-0">
                      <ShieldCheck className="h-6 w-6 text-teal-300" aria-hidden="true" />
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="w-2 h-2 rounded-full bg-emerald-400 shrink-0" />
                      <span className="text-sm font-medium text-slate-200">Verified Active Mailbox</span>
                    </div>
                  </div>

                  {/* Red dot + Bounce Screened • $0 */}
                  <div className="flex items-center gap-2 py-1 text-sm text-slate-300">
                    <span className="w-2 h-2 rounded-full bg-rose-500 shrink-0" />
                    <span>Bounce Screened • $0</span>
                  </div>

                  {/* Bottom status bar */}
                  <div className="rounded-lg border border-teal-400/20 bg-teal-500/10 px-3 py-2 text-xs text-teal-200 font-medium">
                    No Credit Used - Catch-All filtered
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Row 5: Phone Number Enrichment */}
          <div className="flex flex-col lg:flex-row items-center gap-12 lg:gap-20">
            {/* Copy Column */}
            <div className="w-full lg:w-1/2 space-y-4">
              <div>
                <span className="inline-flex rounded-full bg-emerald-50 text-emerald-600 border border-emerald-100 px-3 py-1 text-xs font-semibold tracking-wide">
                  Phone Number Enrichment • Pay on Match Only
                </span>
              </div>
              <h3 className="text-3xl sm:text-4xl font-extrabold tracking-tight text-slate-900">
                Find verified direct dials and mobile numbers alongside leads
              </h3>
              <p className="text-base text-slate-600 leading-relaxed">
                Uncover verified direct dials and mobile numbers alongside leads with complete confidence. GhostLead charges credits only when a valid number is matched, ensuring you never pay for missing numbers or dead lines.
              </p>
              <ul className="space-y-3 pt-2">
                <li className="flex items-start gap-3">
                  <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-blue-50 text-blue-600" aria-hidden="true">
                    <Check className="h-3 w-3 stroke-[2.5]" />
                  </span>
                  <span className="text-base text-slate-600">
                    Direct dials and mobile phone numbers verified alongside leads
                  </span>
                </li>
                <li className="flex items-start gap-3">
                  <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-blue-50 text-blue-600" aria-hidden="true">
                    <Check className="h-3 w-3 stroke-[2.5]" />
                  </span>
                  <span className="text-base text-slate-600">
                    Fair credit usage: credits charged only when a valid number is matched
                  </span>
                </li>
                <li className="flex items-start gap-3">
                  <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-blue-50 text-blue-600" aria-hidden="true">
                    <Check className="h-3 w-3 stroke-[2.5]" />
                  </span>
                  <span className="text-base text-slate-600">
                    Standard E.164 phone formatting ready for one-click power dialers and CRMs
                  </span>
                </li>
              </ul>
            </div>

            {/* Visual Panel Column */}
            <div className="w-full lg:w-1/2" aria-hidden="true">
              <div className="relative mx-auto w-full max-w-md [perspective:1200px] [transform-style:preserve-3d]">
                {/* Glow */}
                <div 
                  className="absolute -inset-6 -z-10 rounded-full bg-emerald-500/20 blur-3xl pointer-events-none" 
                  aria-hidden="true" 
                />

                {/* Offset Ghost Layer to fake depth */}
                <div 
                  className="absolute inset-0 rounded-2xl border border-white/10 bg-slate-800/60 pointer-events-none translate-x-2.5 translate-y-2.5 scale-[0.98] lg:[transform:rotateX(8deg)_rotateY(-12deg)] motion-reduce:transform-none" 
                  aria-hidden="true" 
                />

                {/* Main Dark Glass Panel */}
                <div className="relative rounded-2xl border border-white/10 bg-slate-900/90 backdrop-blur p-5 space-y-3 text-left transition-transform duration-500 lg:[transform:rotateX(8deg)_rotateY(-12deg)] hover:lg:[transform:rotateX(4deg)_rotateY(-6deg)] motion-reduce:transition-none motion-reduce:transform-none shadow-[0_40px_100px_rgba(16,185,129,0.2)]">
                  {/* Top window bar */}
                  <div className="flex items-center justify-between pb-2.5 border-b border-white/10">
                    <div className="flex items-center gap-1.5">
                      <span className="w-2.5 h-2.5 rounded-full bg-rose-500/80" />
                      <span className="w-2.5 h-2.5 rounded-full bg-amber-500/80" />
                      <span className="w-2.5 h-2.5 rounded-full bg-emerald-500/80" />
                    </div>
                    <div className="rounded-md bg-slate-800 border border-white/10 px-2.5 py-0.5 text-[10px] text-slate-300 flex items-center gap-1.5">
                      <Phone className="w-3 h-3 text-emerald-400" />
                      <span>Phone Verification • Active</span>
                    </div>
                    <div className="w-10" />
                  </div>

                  {/* Matched Direct Dial Lead */}
                  <div className="rounded-xl border border-emerald-500/50 bg-emerald-950/20 p-3 space-y-2">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2.5">
                        <div className="w-7 h-7 rounded-full bg-slate-800 border border-emerald-500/40 text-emerald-300 flex items-center justify-center text-[10px] font-bold">
                          SJ
                        </div>
                        <div>
                          <div className="text-xs font-semibold text-slate-100">Sarah Jenkins</div>
                          <div className="text-[11px] text-slate-400">VP Sales • CloudScale Inc.</div>
                        </div>
                      </div>
                      <span className="inline-flex items-center rounded-full bg-emerald-500/20 border border-emerald-500/40 px-2 py-0.5 text-[10px] font-semibold text-emerald-300">
                        Mobile Matched
                      </span>
                    </div>
                    <div className="flex items-center justify-between pt-1 border-t border-white/5 text-xs">
                      <div className="flex items-center gap-2 text-slate-200 font-mono text-[11px]">
                        <Phone className="w-3.5 h-3.5 text-emerald-400" />
                        <span>+1 (415) 892-4102</span>
                      </div>
                      <span className="text-[10px] font-medium text-emerald-400 bg-emerald-500/10 px-2 py-0.5 rounded border border-emerald-500/20">
                        1 Credit Used
                      </span>
                    </div>
                  </div>

                  {/* Unmatched Lead - Free */}
                  <div className="rounded-xl border border-white/10 bg-slate-800/40 p-3 space-y-2 opacity-80">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2.5">
                        <div className="w-7 h-7 rounded-full bg-slate-800 border border-white/10 text-slate-400 flex items-center justify-center text-[10px] font-semibold">
                          DL
                        </div>
                        <div>
                          <div className="text-xs font-semibold text-slate-300">David Lin</div>
                          <div className="text-[11px] text-slate-400">Head of Growth • Finova</div>
                        </div>
                      </div>
                      <span className="inline-flex items-center rounded-full bg-slate-700/50 border border-white/10 px-2 py-0.5 text-[10px] font-medium text-slate-400">
                        No Direct Dial Found
                      </span>
                    </div>
                    <div className="flex items-center justify-between pt-1 border-t border-white/5 text-xs">
                      <span className="text-[11px] text-slate-400">No match returned</span>
                      <span className="text-[10px] font-semibold text-teal-300 bg-teal-500/10 px-2 py-0.5 rounded border border-teal-500/20">
                        0 Credits Charged ($0)
                      </span>
                    </div>
                  </div>

                  {/* Bottom status bar */}
                  <div className="flex items-center justify-between pt-1 text-xs border-t border-white/10">
                    <div className="flex items-center gap-1.5 text-slate-300 text-[11px]">
                      <Check className="w-3.5 h-3.5 text-emerald-400 stroke-[2.5]" />
                      <span>Pay-on-Match Guarantee</span>
                    </div>
                    <span className="text-[10px] font-mono text-emerald-400 font-medium">Valid Direct Dials Only</span>
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Row 6: Built-in Email Sending / BYO API Key */}
          <div className="flex flex-col lg:flex-row-reverse items-center gap-12 lg:gap-20">
            {/* Copy Column */}
            <div className="w-full lg:w-1/2 space-y-4">
              <div>
                <span className="inline-flex rounded-full bg-indigo-50 text-indigo-600 border border-indigo-100 px-3 py-1 text-xs font-semibold tracking-wide">
                  Built-in Email Sending • BYO API Key &amp; SMTP
                </span>
              </div>
              <h3 className="text-3xl sm:text-4xl font-extrabold tracking-tight text-slate-900">
                Connect your own email provider API key or SMTP to send outreach directly
              </h3>
              <p className="text-base text-slate-600 leading-relaxed">
                Connect your own email provider API key or SMTP credentials inside GhostLead to send outreach emails directly without leaving the product or paying for a separate sending tool. Dispatch personalized cold sequences directly from your verified leads dashboard.
              </p>
              <ul className="space-y-3 pt-2">
                <li className="flex items-start gap-3">
                  <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-blue-50 text-blue-600" aria-hidden="true">
                    <Check className="h-3 w-3 stroke-[2.5]" />
                  </span>
                  <span className="text-base text-slate-600">
                    Connect your own API key (SendGrid, Postmark, Resend, Mailgun) or custom SMTP
                  </span>
                </li>
                <li className="flex items-start gap-3">
                  <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-blue-50 text-blue-600" aria-hidden="true">
                    <Check className="h-3 w-3 stroke-[2.5]" />
                  </span>
                  <span className="text-base text-slate-600">
                    Send outreach emails directly without leaving the product or paying for a separate sending tool
                  </span>
                </li>
                <li className="flex items-start gap-3">
                  <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-blue-50 text-blue-600" aria-hidden="true">
                    <Check className="h-3 w-3 stroke-[2.5]" />
                  </span>
                  <span className="text-base text-slate-600">
                    Zero CSV exports or separate sending subscriptions required
                  </span>
                </li>
              </ul>
            </div>

            {/* Visual Panel Column */}
            <div className="w-full lg:w-1/2" aria-hidden="true">
              <div className="relative mx-auto w-full max-w-md [perspective:1200px] [transform-style:preserve-3d]">
                {/* Glow */}
                <div 
                  className="absolute -inset-6 -z-10 rounded-full bg-indigo-500/20 blur-3xl pointer-events-none" 
                  aria-hidden="true" 
                />

                {/* Offset Ghost Layer to fake depth (mirrored tilt) */}
                <div 
                  className="absolute inset-0 rounded-2xl border border-white/10 bg-slate-800/60 pointer-events-none -translate-x-2.5 translate-y-2.5 scale-[0.98] lg:[transform:rotateX(8deg)_rotateY(12deg)] motion-reduce:transform-none" 
                  aria-hidden="true" 
                />

                {/* Main Dark Glass Panel */}
                <div className="relative rounded-2xl border border-white/10 bg-slate-900/90 backdrop-blur p-5 space-y-3 text-left transition-transform duration-500 lg:[transform:rotateX(8deg)_rotateY(12deg)] hover:lg:[transform:rotateX(4deg)_rotateY(6deg)] motion-reduce:transition-none motion-reduce:transform-none shadow-[0_40px_100px_rgba(99,102,241,0.25)]">
                  {/* Top window bar */}
                  <div className="flex items-center justify-between pb-2.5 border-b border-white/10">
                    <div className="flex items-center gap-1.5">
                      <span className="w-2.5 h-2.5 rounded-full bg-rose-500/80" />
                      <span className="w-2.5 h-2.5 rounded-full bg-amber-500/80" />
                      <span className="w-2.5 h-2.5 rounded-full bg-emerald-500/80" />
                    </div>
                    <div className="rounded-md bg-slate-800 border border-white/10 px-2.5 py-0.5 text-[10px] text-slate-300 flex items-center gap-1.5">
                      <Send className="w-3 h-3 text-indigo-400" />
                      <span>Outreach Dispatch Engine</span>
                    </div>
                    <div className="w-10" />
                  </div>

                  {/* Connected Provider Status Row */}
                  <div className="rounded-xl border border-indigo-500/40 bg-indigo-950/20 p-2.5 flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <div className="w-6 h-6 rounded bg-indigo-500/20 border border-indigo-400/30 flex items-center justify-center">
                        <Key className="w-3.5 h-3.5 text-indigo-300" />
                      </div>
                      <div>
                        <div className="text-xs font-semibold text-slate-200">Connected: BYO SMTP / API Key</div>
                        <div className="text-[10px] text-indigo-300 font-mono">SendGrid • Postmark • Resend • Custom</div>
                      </div>
                    </div>
                    <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/20 border border-emerald-500/40 px-2 py-0.5 text-[10px] font-semibold text-emerald-300">
                      <span className="w-1.5 h-1.5 rounded-full bg-emerald-400" />
                      Active
                    </span>
                  </div>

                  {/* Direct Composer Preview */}
                  <div className="rounded-xl border border-white/10 bg-slate-800/40 p-3 space-y-2 text-xs">
                    <div className="flex items-center justify-between border-b border-white/5 pb-1.5">
                      <div className="flex items-center gap-1.5 text-slate-400 text-[11px]">
                        <Mail className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                        <span>To:</span>
                      </div>
                      <span className="text-slate-200 font-mono text-[11px] truncate">sarah.jenkins@cloudscale.io</span>
                    </div>
                    <div className="space-y-1">
                      <div className="text-slate-400 text-[11px]">Subject: Quick question re: outbound pipeline</div>
                      <div className="text-slate-300 text-[11px] bg-slate-900/60 rounded p-2 border border-white/5">
                        Hi Sarah, saw your team is expanding outbound prospecting...
                      </div>
                    </div>
                    <div className="flex items-center justify-between pt-1">
                      <span className="text-[10px] text-slate-400">Direct transmission</span>
                      <div className="inline-flex items-center gap-1.5 bg-blue-600 hover:bg-blue-500 text-white px-2.5 py-1 rounded-md text-[10px] font-semibold">
                        <Send className="w-3 h-3" />
                        <span>Send Campaign</span>
                      </div>
                    </div>
                  </div>

                  {/* Bottom status strip */}
                  <div className="flex items-center justify-between pt-1 text-xs border-t border-white/10">
                    <div className="flex items-center gap-1.5 text-slate-300 text-[11px]">
                      <Check className="w-3.5 h-3.5 text-emerald-400 stroke-[2.5]" />
                      <span>Zero 3rd-Party Sending Fees</span>
                    </div>
                    <span className="text-[10px] font-medium text-indigo-300 bg-indigo-500/10 px-2 py-0.5 rounded border border-indigo-500/20">
                      Built-in Outreach
                    </span>
                  </div>
                </div>
              </div>
            </div>
          </div>

        </div>
      </section>

      {/* Comparison Section */}
      <Comparison />

      {/* Referral Rewards Section */}
      <PrebookingReferralSection
        activeRef={normalizeReferralCode(activeAttribution.ref) || null}
        activePromo={activePromoCode || null}
        prebookingCode={prebookingCode}
      />

      {/* Bottom Live SaaS CTA Banner */}
      <LtdBanner />

      {/* FAQ Accordion */}
      <Faq />

      </motion.div>
    )}
  </AnimatePresence>
</main>

      {/* ========================================================= */}
      {/* 6. FOOTER                                                 */}
      {/* ========================================================= */}
      <Footer currentView={currentView} onNavigate={navigateTo} />

      {/* ========================================================= */}
      {/* 8. PRE-REGISTRATION MODAL (60FPS FAST ACCELERATION)        */}
      {/* ========================================================= */}
      <AnimatePresence>
        {isModalOpen && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 overflow-y-auto">
            
            {/* Scrim Overlay */}
            <motion.div 
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.18 }}
              onClick={() => setIsModalOpen(false)}
              className="fixed inset-0 bg-slate-950/40 backdrop-blur-md transform-gpu will-change-transform"
            />

            {/* Dialog Container */}
            <motion.div 
              initial={{ opacity: 0, y: 30, scale: 0.98 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 30, scale: 0.98 }}
              transition={MODAL_SPRING}
              className="relative w-full max-w-lg bg-white/95 backdrop-blur-2xl rounded-[24px] sm:rounded-[28px] p-5 sm:p-6 shadow-[0_25px_50px_-12px_rgba(0,0,0,0.15)] border border-slate-200/80 z-10 max-h-[90vh] overflow-y-auto my-auto [scrollbar-width:none] [-ms-overflow-style:none] [&::-webkit-scrollbar]:hidden transform-gpu will-change-transform text-slate-900"
            >
              {!isSubmitted ? (
                <>
                  {isLimitGateModal && (
                    <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-amber-50 border border-amber-200/90 text-amber-900 text-xs font-semibold mb-3 shadow-2xs">
                      <Sparkles className="w-3.5 h-3.5 text-amber-600 flex-shrink-0" />
                      <span>⚡ Free Check Limit Reached (5/5)</span>
                    </div>
                  )}

                  {/* Header: Title (left) + Close Button (right) */}
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <h3 className="text-xl sm:text-2xl font-bold text-slate-900 tracking-tight leading-snug">
                        {isLimitGateModal
                          ? "You've experienced real-time verification speed."
                          : modalHeadline}
                      </h3>
                      <p className="mt-1.5 sm:mt-2 text-sm text-slate-500 leading-relaxed">
                        {isLimitGateModal
                          ? "Lock your lifetime spot at the lowest early-bird rate today before slots close to get unlimited verification."
                          : "Reserve your lifetime spot at the lowest early-bird rate. Zero upfront payment today."}
                      </p>
                    </div>
                    <button 
                      type="button"
                      onClick={() => setIsModalOpen(false)}
                      className="text-slate-400 hover:text-slate-600 p-1.5 rounded-lg hover:bg-slate-100 transition-colors cursor-pointer flex-shrink-0 -mr-1 -mt-1"
                      aria-label="Close modal"
                    >
                      <X className="w-5 h-5" />
                    </button>
                  </div>

                  {/* Plan Selection Pills */}
                  <div className="my-3.5 sm:my-4">
                    <label className="block text-[11px] font-semibold text-slate-500 uppercase tracking-wider mb-1.5">
                      Selected Tier:
                    </label>
                    <div className="grid grid-cols-3 gap-2">
                      {activeModalTiers.map((tier) => {
                        const isCurrent = selectedTier.toLowerCase() === tier.id.toLowerCase();
                        return (
                          <button
                            key={tier.id}
                            type="button"
                            onClick={() => {
                              setSelectedTier(tier.id);
                              setSubmitError(null);
                            }}
                            className={`p-2 sm:p-2.5 rounded-xl text-center transition-all cursor-pointer flex flex-col items-center justify-between min-h-[92px] ${
                              isCurrent
                                ? 'border-2 border-blue-600 bg-blue-50/50 shadow-sm ring-1 ring-blue-500/20'
                                : 'border border-slate-200 bg-white hover:border-slate-300'
                            }`}
                          >
                            <div className="w-full">
                              {tier.soldOut ? (
                                <span className="text-[10px] font-semibold text-rose-600 block leading-tight mb-0.5">
                                  Sold Out
                                </span>
                              ) : tier.popular ? (
                                <span className="text-[10px] font-semibold text-blue-600 block leading-tight mb-0.5">
                                  Most Popular
                                </span>
                              ) : (
                                <span className="text-[10px] block leading-tight mb-0.5 invisible select-none">
                                  &nbsp;
                                </span>
                              )}
                              <div className="text-xs font-semibold text-slate-800">
                                {tier.name}
                              </div>
                            </div>
                            <div className="w-full mt-1">
                              <div className="text-sm sm:text-base font-bold text-slate-900 leading-tight">
                                {tier.anchor && (
                                  <span className="line-through text-slate-400 mr-1.5">{tier.anchor}</span>
                                )}
                                ${tier.price}
                              </div>
                              <div className="text-[10px] sm:text-xs text-slate-600 mt-0.5 leading-tight truncate">
                                {tier.credits}
                              </div>
                            </div>
                          </button>
                        );
                      })}
                    </div>
                    <p className="text-center text-sm text-slate-500 mt-2.5">
                      $0 due today to lock slot
                    </p>
                  </div>

                  {/* Form */}
                  <form onSubmit={handlePreRegisterSubmit} className="space-y-3 sm:space-y-3.5">
                    {submitError && (
                      <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-xs text-rose-700 flex items-center gap-2">
                        <AlertCircle className="w-4 h-4 flex-shrink-0" />
                        <span>{submitError}</span>
                      </div>
                    )}

                    <div>
                      <label className="block text-xs font-semibold text-slate-500 uppercase tracking-wider mb-1">
                        Work Email Address
                      </label>
                      <input 
                        type="email" 
                        required
                        disabled={isSubmitting}
                        value={emailInput}
                        onChange={(e) => {
                          setEmailInput(e.target.value);
                          if (submitError) setSubmitError(null);
                        }}
                        placeholder="founder@company.com"
                        className="w-full px-4 py-2.5 sm:py-3 rounded-xl border border-slate-200 bg-white focus:outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100 text-sm text-slate-900 placeholder:text-slate-400 transition-all disabled:bg-slate-100 disabled:text-slate-400 font-sans"
                      />
                      <p className="text-[11px] text-slate-400 mt-1">
                        Please enter a valid work email address (e.g. name@company.com)
                      </p>
                    </div>

                    <div>
                      <div className="flex items-center justify-between mb-1">
                        <label
                          htmlFor="prebooking-referral-code"
                          className="block text-xs font-semibold text-slate-500 uppercase tracking-wider"
                        >
                          Referral Code (Optional)
                        </label>
                        {activePromoCode && (
                          <span className="text-[10px] font-semibold text-indigo-700 bg-indigo-50 border border-indigo-200 px-2 py-0.5 rounded-full">
                            Promo: {activePromoCode} (+2,000 LTD bonus)
                          </span>
                        )}
                      </div>
                      <input
                        id="prebooking-referral-code"
                        type="text"
                        maxLength={512}
                        disabled={isSubmitting}
                        value={referralInput}
                        onChange={(e) => {
                          const rawVal = e.target.value;
                          const normalized = normalizeReferralCode(rawVal) || extractCleanPromoCode(rawVal);
                          if (/[/?&=:]/.test(rawVal)) {
                            setReferralInput(normalized || rawVal);
                          } else {
                            setReferralInput(normalized);
                          }
                        }}
                        onBlur={() => {
                          setReferralInput((prev) => normalizeReferralCode(prev) || extractCleanPromoCode(prev));
                        }}
                        placeholder="e.g. GHOSTLEAD4829"
                        className="w-full px-4 py-2 sm:py-2.5 rounded-xl border border-slate-200 bg-white focus:outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100 text-sm font-mono text-slate-900 placeholder:text-slate-400 transition-all disabled:bg-slate-100 disabled:text-slate-400"
                      />
                      {activeFormReferralCode ? (
                        <div
                          data-testid="prebooking-referral-applied-pill"
                          className="mt-1.5 inline-flex items-start gap-1.5 px-3 py-1.5 rounded-xl bg-emerald-50 border border-emerald-200/90 text-[11px] font-medium text-emerald-800 leading-snug"
                        >
                          <span className="text-emerald-600 font-bold shrink-0" aria-hidden="true">✓</span>
                          <span>
                            Referral code <strong className="font-mono font-bold text-emerald-900">{activeFormReferralCode}</strong> applied — +1,000 bonus credits unlock when you grab an LTD.
                          </span>
                        </div>
                      ) : (
                        <p className="text-[11px] text-slate-500 mt-1">
                          Have a referral code? Unlock <strong className="text-slate-700">+1,000 bonus credits</strong> when you grab an LTD (+2,000 for your friend).
                        </p>
                      )}
                    </div>

                    <button 
                      type="submit"
                      disabled={isSubmitting}
                      className="w-full bg-blue-600 hover:bg-blue-700 disabled:bg-slate-300 disabled:cursor-not-allowed text-white font-semibold shadow-md shadow-blue-500/20 py-3.5 rounded-xl transition-all duration-200 flex items-center justify-center gap-2 cursor-pointer active:scale-[0.99] focus:outline-none focus:ring-2 focus:ring-blue-500 focus:ring-offset-2"
                    >
                      {isSubmitting ? (
                        <span className="flex items-center gap-2">
                          <RefreshCw className="w-4 h-4 animate-spin flex-shrink-0" />
                          <span>Securing Your Slot...</span>
                        </span>
                      ) : (
                        <span>Lock Pre-Booking (${activeModalTiers.find((t) => t.id.toLowerCase() === selectedTier.toLowerCase())?.price || 139}) →</span>
                      )}
                    </button>
                  </form>

                  {/* Trust Notes */}
                  <div className="mt-3.5 pt-2.5 border-t border-slate-100 flex items-center justify-center gap-3 text-[11px] text-slate-500 text-center">
                    <span className="flex items-center gap-1">
                      <ShieldCheck className="w-3.5 h-3.5 text-emerald-600 flex-shrink-0" />
                      Zero credit card charged today
                    </span>
                    <span>•</span>
                    <span>Private invite sent before public drop</span>
                  </div>
                  <PrebookingTimelineNote className="mt-2.5 text-[11px] text-slate-500 text-center leading-relaxed" />
                </>
              ) : isLtdReserveEnabled() ? (
                /* Instant Confirmation Screen (LTD Reserve - behind flag) */
                <div className="relative text-center py-1 sm:py-2">
                  <button 
                    type="button"
                    onClick={() => { setIsModalOpen(false); setIsSubmitted(false); }}
                    className="absolute top-0 right-0 text-slate-400 hover:text-slate-600 p-1.5 rounded-lg hover:bg-slate-100 transition-colors cursor-pointer"
                    aria-label="Close modal"
                  >
                    <X className="w-5 h-5" />
                  </button>

                  <div className="w-11 h-11 rounded-full bg-emerald-50 text-emerald-600 mx-auto flex items-center justify-center mb-2.5 border border-emerald-100">
                    <CheckCircle2 className="w-6 h-6" />
                  </div>

                  <h3 className="text-xl sm:text-2xl font-bold text-slate-900 tracking-tight">
                    Slot Reserved!
                  </h3>
                  
                  <p className="mt-1 text-xs sm:text-sm text-slate-600 leading-relaxed max-w-sm mx-auto">
                    {CONFIRMATION_MESSAGE}
                  </p>

                  <PrebookingTimelineNote className="mt-2 text-xs text-slate-500 leading-relaxed max-w-sm mx-auto" />

                  <div className="mt-3 p-3 sm:p-3.5 rounded-2xl bg-slate-50 border border-slate-200 text-xs text-left text-slate-700 space-y-1.5">
                    <div className="flex justify-between">
                      <span className="text-slate-500">Selected Tier:</span>
                      <span className="font-semibold text-blue-600">
                        {activeModalTiers.find((t) => t.id.toLowerCase() === selectedTier.toLowerCase())?.name || selectedTier} (${activeModalTiers.find((t) => t.id.toLowerCase() === selectedTier.toLowerCase())?.price || 139} Lifetime)
                      </span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-slate-500">Status:</span>
                      <span className="font-semibold text-emerald-600">Confirmation Email Sent</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-slate-500">Due Today:</span>
                      <span className="font-semibold text-slate-900">$0 due today</span>
                    </div>
                    {normalizedAppliedReferralCode && (
                      <div className="flex justify-between gap-2">
                        <span className="text-slate-500">Referral Applied:</span>
                        <span className="font-mono font-semibold text-emerald-700 text-right">{normalizedAppliedReferralCode} (+1,000 LTD bonus)</span>
                      </div>
                    )}
                    {normalizedAppliedPromoCode && (
                      <div className="flex justify-between gap-2">
                        <span className="text-slate-500">Promo Applied:</span>
                        <span className="font-mono font-semibold text-indigo-700 text-right">{normalizedAppliedPromoCode} (+2,000 LTD bonus)</span>
                      </div>
                    )}
                  </div>

                  {prebookingCode && (
                    <div className="mt-3 p-3 sm:p-3.5 rounded-2xl bg-blue-50/70 border border-blue-200/80 text-left space-y-1.5">
                      <div className="flex items-center gap-2 text-xs font-bold text-slate-900">
                        <Gift className="w-4 h-4 text-blue-600 shrink-0" />
                        <span>Your Referral Code — Share &amp; Earn +2,000 Credits</span>
                      </div>
                      <p className="text-[11px] text-slate-600 leading-relaxed">
                        +2,000 credits for you + 1,000 credits for your friend when they grab an LTD.
                      </p>
                      <div className="flex items-center gap-2">
                        <input
                          type="text"
                          readOnly
                          aria-label="Your copyable referral code"
                          value={extractCleanPromoCode(prebookingCode)}
                          className="flex-1 min-w-0 px-3 py-2 rounded-xl border border-blue-200 bg-white text-xs font-mono font-bold tracking-wider text-slate-900 select-all focus:outline-none focus:ring-2 focus:ring-blue-100"
                        />
                        <button
                          type="button"
                          onClick={handleCopyPrebookingCode}
                          className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold transition-colors cursor-pointer shrink-0"
                        >
                          {copiedCode ? (
                            <>
                              <Check className="w-3.5 h-3.5" />
                              <span>Copied</span>
                            </>
                          ) : (
                            <>
                              <Copy className="w-3.5 h-3.5" />
                              <span>Copy Code</span>
                            </>
                          )}
                        </button>
                      </div>
                    </div>
                  )}

                  <div className="mt-4 pt-3.5 border-t border-slate-200">
                    <p className="text-xs sm:text-sm text-slate-500 text-center">
                      Stay in the loop with early rollouts & deliverability updates:
                    </p>
                    <div className="mt-2.5 flex flex-col sm:flex-row gap-2.5">
                      <a
                        href="https://x.com/GhostLeadHQ"
                        target="_blank"
                        rel="noopener noreferrer"
                        className="flex-1 inline-flex items-center justify-center gap-2 rounded-xl border border-slate-200 bg-slate-100 px-4 py-2 text-xs sm:text-sm font-semibold text-slate-800 transition-all duration-200 hover:bg-slate-200 hover:border-slate-300 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500/60"
                      >
                        <svg className="h-4 w-4" fill="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                          <path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z" />
                        </svg>
                        Follow @GhostLeadHQ
                      </a>
                      <a
                        href="https://www.linkedin.com/in/varshit-tyagi-43114444a/"
                        target="_blank"
                        rel="noopener noreferrer"
                        className="flex-1 inline-flex items-center justify-center gap-2 rounded-xl border border-slate-200 bg-slate-100 px-4 py-2 text-xs sm:text-sm font-semibold text-slate-800 transition-all duration-200 hover:bg-slate-200 hover:border-slate-300 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500/60"
                      >
                        <svg className="h-4 w-4" fill="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                          <path d="M19 0h-14c-2.761 0-5 2.239-5 5v14c0 2.761 2.239 5 5 5h14c2.762 0 5-2.239 5-5v-14c0-2.761-2.238-5-5-5zm-11 19h-3v-11h3v11zm-1.5-12.268c-.966 0-1.75-.79-1.75-1.764s.784-1.764 1.75-1.764 1.75.79 1.75 1.764-.783 1.764-1.75 1.764zm13.5 12.268h-3v-5.604c0-3.368-4-3.113-4 0v5.604h-3v-11h3v1.765c1.396-2.586 7-2.777 7 2.476v6.759z" />
                        </svg>
                        Follow on LinkedIn
                      </a>
                    </div>
                  </div>

                  <button 
                    onClick={() => { setIsModalOpen(false); setIsSubmitted(false); }}
                    className="mt-4 w-full py-3 px-4 bg-blue-600 hover:bg-blue-700 text-white font-semibold text-sm rounded-xl transition-all shadow-md shadow-blue-500/20 cursor-pointer active:scale-[0.99] focus:outline-none focus:ring-2 focus:ring-blue-500 focus:ring-offset-2"
                  >
                    Done & Return to Site
                  </button>
                </div>
              ) : (
                /* Instant Confirmation Screen (Legacy waitlist) */
                <div className="relative text-center py-1 sm:py-2">
                  <button 
                    type="button"
                    onClick={() => { setIsModalOpen(false); setIsSubmitted(false); }}
                    className="absolute top-0 right-0 text-slate-400 hover:text-slate-600 p-1.5 rounded-lg hover:bg-slate-100 transition-colors cursor-pointer"
                    aria-label="Close modal"
                  >
                    <X className="w-5 h-5" />
                  </button>

                  <div className="w-11 h-11 rounded-full bg-emerald-50 text-emerald-600 mx-auto flex items-center justify-center mb-2.5 border border-emerald-100">
                    <CheckCircle2 className="w-6 h-6" />
                  </div>
                  
                  <div className="inline-flex items-center gap-1.5 px-3 py-0.5 rounded-full bg-slate-100 text-slate-600 text-xs font-semibold mb-1.5 border border-slate-200">
                    Reservation Token {reservationToken}
                  </div>

                  <h3 className="text-xl sm:text-2xl font-bold text-slate-900 tracking-tight">
                    {isDuplicate ? "Slot Already Secured!" : "Slot Reserved!"}
                  </h3>
                  
                  {isDuplicate ? (
                    <p className="mt-1 text-xs sm:text-sm text-amber-800 bg-amber-50 border border-amber-200 px-3 py-2 rounded-xl leading-relaxed max-w-sm mx-auto">
                      Good news! This email is already on the early-bird waitlist. We have verified your spot and refreshed your priority token.
                    </p>
                  ) : (
                    <PrebookingTimelineNote className="mt-1 text-xs sm:text-sm text-slate-500 leading-relaxed max-w-sm mx-auto" />
                  )}

                  <div className="mt-3 p-3 sm:p-3.5 rounded-2xl bg-slate-50 border border-slate-200 text-xs text-left text-slate-700 space-y-1.5">
                    <div className="flex justify-between">
                      <span className="text-slate-500">Selected Tier:</span>
                      <span className="font-semibold text-blue-600">{selectedTier} (${MODAL_TIERS.find((t) => t.id.toLowerCase() === selectedTier.toLowerCase())?.price || MODAL_TIERS.find((t) => t.id === selectedTier)?.price || 139} {pricingPlans.isClosed ? 'Monthly' : 'Lifetime'})</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-slate-500">Contact Email:</span>
                      <span className="font-mono font-semibold text-slate-900 break-all">{emailInput}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-slate-500">{waveMetrics.isClosed ? 'Waitlist Status:' : 'Early-Bird Discount:'}</span>
                      <span className="font-semibold text-emerald-600">{waveMetrics.isClosed ? 'Standard Waitlist Confirmed' : 'Locked In'}</span>
                    </div>
                    {normalizedAppliedReferralCode && (
                      <div className="flex justify-between gap-2">
                        <span className="text-slate-500">Referral Applied:</span>
                        <span className="font-mono font-semibold text-emerald-700 text-right">{normalizedAppliedReferralCode} (+1,000 LTD bonus)</span>
                      </div>
                    )}
                    {normalizedAppliedPromoCode && (
                      <div className="flex justify-between gap-2">
                        <span className="text-slate-500">Promo Applied:</span>
                        <span className="font-mono font-semibold text-indigo-700 text-right">{normalizedAppliedPromoCode} (+2,000 LTD bonus)</span>
                      </div>
                    )}
                  </div>

                  {prebookingCode && (
                    <div className="mt-3 p-3 sm:p-3.5 rounded-2xl bg-blue-50/70 border border-blue-200/80 text-left space-y-1.5">
                      <div className="flex items-center gap-2 text-xs font-bold text-slate-900">
                        <Share2 className="w-4 h-4 text-blue-600 shrink-0" />
                        <span>Your Referral Code — Share &amp; Earn +2,000 Credits</span>
                      </div>
                      <p className="text-[11px] text-slate-600 leading-relaxed">
                        +2,000 credits for you + 1,000 credits for your friend when they grab an LTD.
                      </p>
                      <div className="flex items-center gap-2">
                        <input
                          type="text"
                          readOnly
                          aria-label="Your copyable referral code"
                          value={extractCleanPromoCode(prebookingCode)}
                          className="flex-1 min-w-0 px-3 py-2 rounded-xl border border-blue-200 bg-white text-xs font-mono font-bold tracking-wider text-slate-900 select-all focus:outline-none focus:ring-2 focus:ring-blue-100"
                        />
                        <button
                          type="button"
                          onClick={handleCopyPrebookingCode}
                          className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold transition-colors cursor-pointer shrink-0"
                        >
                          {copiedCode ? (
                            <>
                              <Check className="w-3.5 h-3.5" />
                              <span>Copied</span>
                            </>
                          ) : (
                            <>
                              <Copy className="w-3.5 h-3.5" />
                              <span>Copy Code</span>
                            </>
                          )}
                        </button>
                      </div>
                    </div>
                  )}

                  <div className="mt-4 pt-3.5 border-t border-slate-200">
                    <p className="text-xs sm:text-sm text-slate-500 text-center">
                      Stay in the loop with early rollouts & deliverability updates:
                    </p>
                    <div className="mt-2.5 flex flex-col sm:flex-row gap-2.5">
                      <a
                        href="https://x.com/GhostLeadHQ"
                        target="_blank"
                        rel="noopener noreferrer"
                        className="flex-1 inline-flex items-center justify-center gap-2 rounded-xl border border-slate-200 bg-slate-100 px-4 py-2 text-xs sm:text-sm font-semibold text-slate-800 transition-all duration-200 hover:bg-slate-200 hover:border-slate-300 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500/60"
                      >
                        <svg className="h-4 w-4" fill="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                          <path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z" />
                        </svg>
                        Follow @GhostLeadHQ
                      </a>
                      <a
                        href="https://www.linkedin.com/in/varshit-tyagi-43114444a/"
                        target="_blank"
                        rel="noopener noreferrer"
                        className="flex-1 inline-flex items-center justify-center gap-2 rounded-xl border border-slate-200 bg-slate-100 px-4 py-2 text-xs sm:text-sm font-semibold text-slate-800 transition-all duration-200 hover:bg-slate-200 hover:border-slate-300 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500/60"
                      >
                        <svg className="h-4 w-4" fill="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                          <path d="M19 0h-14c-2.761 0-5 2.239-5 5v14c0 2.761 2.239 5 5 5h14c2.762 0 5-2.239 5-5v-14c0-2.761-2.238-5-5-5zm-11 19h-3v-11h3v11zm-1.5-12.268c-.966 0-1.75-.79-1.75-1.764s.784-1.764 1.75-1.764 1.75.79 1.75 1.764-.783 1.764-1.75 1.764zm13.5 12.268h-3v-5.604c0-3.368-4-3.113-4 0v5.604h-3v-11h3v1.765c1.396-2.586 7-2.777 7 2.476v6.759z" />
                        </svg>
                        Follow on LinkedIn
                      </a>
                    </div>
                  </div>

                  <button 
                    onClick={() => { setIsModalOpen(false); setIsSubmitted(false); }}
                    className="mt-4 w-full py-3 px-4 bg-blue-600 hover:bg-blue-700 text-white font-semibold text-sm rounded-xl transition-all shadow-md shadow-blue-500/20 cursor-pointer active:scale-[0.99] focus:outline-none focus:ring-2 focus:ring-blue-500 focus:ring-offset-2"
                  >
                    Done & Return to Site
                  </button>
                </div>
              )}
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* ========================================================= */}
      {/* 9. DFY 50-LEAD FREE PILOT MODAL                           */}
      {/* ========================================================= */}
      <PilotModal
        isOpen={isPilotModalOpen}
        initialTierId={pilotTier}
        onClose={() => setIsPilotModalOpen(false)}
      />

    </div>
  );
}
