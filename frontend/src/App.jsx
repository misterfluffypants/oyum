import { useState, useEffect, useCallback, useRef } from 'react';
import { supabase } from './supabaseClient';
import AppShell          from './components/Layout/AppShell';
import HomePage          from './pages/HomePage';
import ExplorePage       from './pages/ExplorePage';
import LibraryPage       from './pages/LibraryPage';
import CreationPage      from './pages/CreationPage';
import SettingsPage      from './pages/SettingsPage';
import PricingPage       from './pages/PricingPage';
import AuthPage          from './pages/AuthPage';
import AuthGatePage      from './pages/AuthGatePage';
import NewsPage          from './pages/NewsPage';
import NewsArticlePage   from './pages/NewsArticlePage';
import ContactPage       from './pages/ContactPage';
import AdminNewsPage     from './pages/AdminNewsPage';
import LoadingScreen    from './components/LoadingScreen';
import './styles/main.scss';

const OWNER_EMAIL  = 'misterpusistyestany@gmail.com';
const HISTORY_KEY  = 'oyum_generation_history';

function mapLibraryRow(row) {
  const date = row.created_at
    ? new Date(row.created_at).toLocaleDateString('en-US', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })
    : null;
  const tags = row.tags ?? [];
  return {
    id        : row.id,
    src       : row.image_data,
    prompt    : row.prompt,
    tags,
    res       : row.resolution,   // LibraryPage
    resolution: row.resolution,   // CreationPage
    model     : tags[1] ?? '1-OTM',  // tags: [style, model, privacy]
    date,
    timestamp : row.created_at ? new Date(row.created_at).getTime() : 0,
  };
}

function loadLocalLibrary() {
  try {
    const raw = localStorage.getItem(HISTORY_KEY);
    if (!raw) return [];
    return JSON.parse(raw).map((item) => {
      const date = item.created_at
        ? new Date(item.created_at).toLocaleDateString('en-US', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })
        : null;
      const tags = item.tags ?? [];
      return {
        id        : item.id,
        src       : item.src,
        prompt    : item.prompt,
        tags,
        res       : item.resolution,
        resolution: item.resolution,
        model     : tags[1] ?? null,
        date,
        timestamp : item.created_at ? new Date(item.created_at).getTime() : 0,
      };
    });
  } catch { return []; }
}

export default function App() {
  const [page,          setPage]          = useState('home');
  const [pageHistory,   setPageHistory]   = useState([]);
  const [session,       setSession]       = useState(null);
  const [authReady,     setAuthReady]     = useState(false);
  const [pendingPrompt, setPendingPrompt] = useState('');
  const [newsArticleId, setNewsArticleId] = useState(null);
  const [newsFilter,    setNewsFilter]    = useState('All');

  const [libraryCache,   setLibraryCache]   = useState(null);  // null = never fetched
  const [libraryLoading, setLibraryLoading] = useState(false);
  const libraryStaleRef = useRef(false);

  const [showLoader,      setShowLoader]      = useState(true);
  const [preloadedImages, setPreloadedImages] = useState(null);

  const [exploreCache,       setExploreCache]       = useState(null);
  const [showExploreLoader,  setShowExploreLoader]  = useState(false);
  const [exploreLoaderReady, setExploreLoaderReady] = useState(false);
  const exploreFetchedRef = useRef(false);

  const [showLibraryLoader, setShowLibraryLoader] = useState(false);

  const [newsCache, setNewsCache] = useState(null);

  useEffect(() => {
    supabase.auth.getSession().then(({ data: { session } }) => {
      setSession(session);
      setAuthReady(true);
    });
    const { data: { subscription } } = supabase.auth.onAuthStateChange((event, session) => {
      setSession(session);
      if (event === 'SIGNED_IN')  setPage((p) => (['signin', 'signup', 'auth-gate'].includes(p) ? 'explore' : p));
      if (event === 'SIGNED_OUT') { setPage('home'); setLibraryCache(null); libraryStaleRef.current = false; }
    });

    const hash = window.location.hash.slice(1);
    const validPages = ['home','explore','library','create','settings','pricing','contact','news','admin-news','auth-gate','signin','signup'];
    if (validPages.includes(hash)) setPage(hash);

    return () => subscription.unsubscribe();
  }, []);

  // ── Eager load public data (homepage + explore) on mount ──
  useEffect(() => {
    // Retry wrapper with exponential backoff
    const fetchWithRetry = async (fn, retries = 3) => {
      for (let i = 0; i < retries; i++) {
        const { data, error } = await fn();
        if (!error) return data;
        console.warn(`Supabase fetch failed (attempt ${i + 1}/${retries}):`, error.message);
        if (i < retries - 1) await new Promise(r => setTimeout(r, 1000 * (i + 1)));
      }
      return null;
    };

    // Fetch public generations (with prompt for explore)
    fetchWithRetry(() => supabase
      .from('generations')
      .select('id, image_data, prompt, created_at')
      .eq('is_private', false)
      .order('created_at', { ascending: false })
      .limit(30)
    ).then(data => {
      setPreloadedImages(data ?? []);
      setExploreCache(data ?? []);
      setExploreLoaderReady(true);
    });

    // Fetch news articles
    fetchWithRetry(() => supabase
      .from('news_articles')
      .select('id, category, title, excerpt, filter_tag, cover_image, published_at')
      .order('published_at', { ascending: false })
    ).then(data => setNewsCache(data ?? []));
  }, []);

  // ── Library fetch (page-dependent + eager for logged-in users) ──
  useEffect(() => {
    if (page !== 'library' && page !== 'create' && page !== 'explore') return;

    if (!session?.user?.id) {
      if (page === 'explore') return;
      if (libraryCache === null || libraryStaleRef.current) {
        libraryStaleRef.current = false;
        setLibraryCache(loadLocalLibrary());
      }
      return;
    }

    if (libraryCache !== null && !libraryStaleRef.current) return;

    // On explore: silent background fetch — no LoadingScreen
    if (page !== 'explore') setLibraryLoading(true);
    libraryStaleRef.current = false;

    // Retry wrapper for library
    const fetchLibrary = async () => {
      for (let i = 0; i < 3; i++) {
        const { data, error } = await supabase
          .from('generations')
          .select('id, image_data, prompt, tags, resolution, created_at')
          .eq('user_id', session.user.id)
          .order('created_at', { ascending: false });
        if (!error) return data;
        console.warn(`Library fetch failed (attempt ${i + 1}/3):`, error.message);
        if (i < 2) await new Promise(r => setTimeout(r, 1000 * (i + 1)));
      }
      return null;
    };

    fetchLibrary().then(data => {
      setLibraryCache(data !== null ? data.map(mapLibraryRow) : []);
      setLibraryLoading(false);
    });
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [page, session?.user?.id]);

  // ── Explore page loader (skip if already eager-loaded) ──
  useEffect(() => {
    if (page !== 'explore') return;
    // Already loaded from eager fetch — no loader needed
    if (exploreCache !== null) {
      setShowExploreLoader(false);
      return;
    }
    // Fallback: fetch on page if eager failed
    if (exploreFetchedRef.current) return;
    exploreFetchedRef.current = true;

    setShowExploreLoader(true);
    setExploreLoaderReady(false);

    const fetchExplore = async () => {
      for (let i = 0; i < 3; i++) {
        const { data, error } = await supabase
          .from('generations')
          .select('id, image_data, prompt, created_at')
          .eq('is_private', false)
          .order('created_at', { ascending: false })
          .limit(30);
        if (!error) return data;
        console.warn(`Explore fetch failed (attempt ${i + 1}/3):`, error.message);
        if (i < 2) await new Promise(r => setTimeout(r, 1000 * (i + 1)));
      }
      return [];
    };

    fetchExplore().then(data => {
      setExploreCache(data ?? []);
      setExploreLoaderReady(true);
    });
  }, [page]);

  useEffect(() => {
    if (libraryLoading) setShowLibraryLoader(true);
  }, [libraryLoading]);

  const isLoggedIn  = !!session;
  const loaderReady = authReady;

  useEffect(() => {
    if (page !== 'home' && showLoader) setShowLoader(false);
  }, [page, showLoader]);

  const navigate = useCallback((target, data = {}) => {
    if ((target === 'settings' || target === 'library' || target === 'create') && !isLoggedIn) {
      setPageHistory((h) => [...h, page]);
      setPage('auth-gate');
      return;
    }
    if (target === 'admin-news' && session?.user?.email !== OWNER_EMAIL) {
      setPage('explore');
      return;
    }
    if (target === 'tutorial') {
      supabase
        .from('news_articles')
        .select('id')
        .eq('filter_tag', 'How To')
        .order('published_at', { ascending: false })
        .limit(1)
        .single()
        .then(({ data: article }) => {
          if (article?.id) {
            setNewsArticleId(article.id);
            setPageHistory((h) => [...h, page]);
            setPage('news-article');
          } else {
            setNewsFilter('How To');
            setPageHistory((h) => [...h, page]);
            setPage('news');
          }
        });
      return;
    }
    if (target === 'help') {
      supabase
        .from('news_articles')
        .select('id')
        .ilike('title', '%Login FAQ%')
        .limit(1)
        .single()
        .then(({ data: article }) => {
          if (article?.id) {
            setNewsArticleId(article.id);
            setPageHistory((h) => [...h, page]);
            setPage('news-article');
          } else {
            setNewsFilter('How To');
            setPageHistory((h) => [...h, page]);
            setPage('news');
          }
        });
      return;
    }
    const resolved = target;
    if (data?.prompt       !== undefined) setPendingPrompt(data.prompt);
    if (data?.articleId    !== undefined) setNewsArticleId(data.articleId);
    if (resolved === 'news') setNewsFilter(data?.filter ?? 'All');
    setPageHistory((h) => [...h, page]);
    setPage(resolved);
  }, [isLoggedIn, session, page]);

  const goBack = useCallback(() => {
    setPageHistory((h) => {
      const prev = h.at(-1);
      setPage(prev ?? 'home');
      return h.slice(0, -1);
    });
  }, []);

  const handleSignOut = useCallback(async () => {
    await supabase.auth.signOut();
  }, []);

  // standalone pages
  if (page === 'home') {
    return (
      <>
        {showLoader && (
          <LoadingScreen
            isReady={loaderReady}
            onComplete={() => setShowLoader(false)}
          />
        )}
        <HomePage
          onNavigate={navigate}
          isLoggedIn={isLoggedIn}
          preloadedImages={preloadedImages}
        />
      </>
    );
  }
  if (page === 'auth-gate')
    return <AuthGatePage onNavigate={navigate} />;
  if (page === 'signin' || page === 'signup')
    return <AuthPage     onNavigate={navigate} />;
  if (page === 'create') {
    return (
      <>
        {showLibraryLoader && (
          <LoadingScreen
            isReady={!libraryLoading}
            onComplete={() => setShowLibraryLoader(false)}
            minMs={600}
          />
        )}
        <CreationPage onNavigate={navigate} onGoBack={goBack} initialPrompt={pendingPrompt} session={session} history={libraryCache ?? []} setHistory={setLibraryCache} onImageSaved={() => { libraryStaleRef.current = true; }} />
      </>
    );
  }
  if (page === 'settings')
    return <SettingsPage onNavigate={navigate} onGoBack={goBack} session={session} />;
  if (page === 'pricing')
    return <PricingPage  onNavigate={navigate} onGoBack={goBack} />;
  if (page === 'contact')
    return <ContactPage  onNavigate={navigate} isLoggedIn={isLoggedIn} />;
  if (page === 'news')
    return <NewsPage     onNavigate={navigate} isLoggedIn={isLoggedIn} session={session} initialFilter={newsFilter} preloadedArticles={newsCache} />;
  if (page === 'news-article')
    return <NewsArticlePage onNavigate={navigate} isLoggedIn={isLoggedIn} articleId={newsArticleId} />;
  if (page === 'admin-news')
    return <AdminNewsPage onNavigate={navigate} session={session} />

  // appshell pages
  return (
    <>
      {showExploreLoader && (
        <LoadingScreen
          isReady={exploreLoaderReady}
          onComplete={() => setShowExploreLoader(false)}
          minMs={800}
        />
      )}
      {showLibraryLoader && (
        <LoadingScreen
          isReady={!libraryLoading && libraryCache !== null}
          onComplete={() => setShowLibraryLoader(false)}
          minMs={600}
        />
      )}
      <AppShell
          activePage={page}
          onNavigate={navigate}
          onSignOut={handleSignOut}
          isLoggedIn={isLoggedIn}
          userEmail={session?.user?.email}
      >
        {page === 'library'
            ? <LibraryPage
                  onNavigate={navigate}
                  isLoggedIn={isLoggedIn}
                  session={session}
                  allImages={libraryCache ?? []}
                  loading={libraryLoading}
                  setAllImages={setLibraryCache}
              />
            : <ExplorePage
                  onNavigate={navigate}
                  isLoggedIn={isLoggedIn}
                  session={session}
                  preloadedCommunityImages={exploreCache}
              />
        }
      </AppShell>
    </>
  );
}
