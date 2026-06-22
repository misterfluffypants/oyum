import { useState, useEffect } from 'react';
import { supabase } from '../supabaseClient';
import PublicHeader from '../components/PublicHeader';
import PublicFooter from '../components/PublicFooter';
import './NewsPage.scss';

const OWNER_EMAIL  = 'misterpusistyestany@gmail.com';
const CATEGORIES   = ['All', 'How To', 'Releases'];

export default function NewsPage({ onNavigate, isLoggedIn = false, session, initialFilter = 'All', preloadedArticles }) {
    const [activeFilter, setActiveFilter] = useState(initialFilter);
    const [articles, setArticles]         = useState([]);
    const [loading, setLoading]           = useState(true);

    useEffect(() => {
        if (Array.isArray(preloadedArticles)) {
            setArticles(preloadedArticles);
            setLoading(false);
            return;
        }
        if (preloadedArticles === null) return;

        supabase
            .from('news_articles')
            .select('id, category, title, excerpt, filter_tag, cover_image, published_at')
            .order('published_at', { ascending: false })
            .then(({ data }) => {
                setArticles(data ?? []);
                setLoading(false);
            });
    }, [preloadedArticles]);

    const isAdmin = session?.user?.email === OWNER_EMAIL;

    const visibleArticles = activeFilter === 'All'
        ? articles
        : articles.filter((a) => a.filter_tag === activeFilter);

    return (
        <div className="news-page">
            <PublicHeader onNavigate={onNavigate} activePage="news" isLoggedIn={isLoggedIn} />

            {/* hero */}
            <section className="news-hero">
                <h1 className="news-hero__title">LATEST NEWS</h1>
                <p className="news-hero__sub">
                    Latest updates from <span className="news-hero__brand">OYUM.AI</span>
                </p>

                <div className="news-filters" role="group" aria-label="News categories">
                    {CATEGORIES.map((cat) => (
                        <button
                            key={cat}
                            type="button"
                            className={`news-filters__btn ${activeFilter === cat ? 'is-active' : ''}`}
                            onClick={() => setActiveFilter(cat)}
                        >
                            {cat}
                        </button>
                    ))}
                </div>

                {isAdmin && (
                    <button
                        type="button"
                        className="news-hero__admin-btn"
                        onClick={() => onNavigate('admin-news')}
                    >
                        + New Article
                    </button>
                )}
            </section>

            {/* articles */}
            <section className="news-grid">
                {loading ? (
                    Array.from({ length: 3 }).map((_, i) => (
                        <div key={i} className="news-card news-card--skeleton">
                            <div className="news-card__thumb" />
                            <div className="news-card__body">
                                <div className="news-skeleton-line news-skeleton-line--short" />
                                <div className="news-skeleton-line" />
                                <div className="news-skeleton-line news-skeleton-line--medium" />
                            </div>
                        </div>
                    ))
                ) : visibleArticles.length === 0 ? (
                    <p className="news-empty">No articles yet. Check back soon.</p>
                ) : (
                    visibleArticles.map((article) => (
                        <button
                            key={article.id}
                            type="button"
                            className="news-card"
                            onClick={() => onNavigate('news-article', { articleId: article.id })}
                        >
                            <div
                                className="news-card__thumb"
                                aria-hidden="true"
                                style={article.cover_image ? { backgroundImage: `url(${article.cover_image})` } : undefined}
                            />
                            <div className="news-card__body">
                                <span className="news-card__tag">{article.category ?? 'LATEST NEWS'}</span>
                                <h2 className="news-card__title">{article.title}</h2>
                                <p className="news-card__excerpt">{article.excerpt}</p>
                            </div>
                        </button>
                    ))
                )}
            </section>

            <PublicFooter />
        </div>
    );
}
