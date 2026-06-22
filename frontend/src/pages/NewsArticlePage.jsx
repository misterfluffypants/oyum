import { useState, useEffect } from 'react';
import { supabase } from '../supabaseClient';
import PublicHeader from '../components/PublicHeader';
import PublicFooter from '../components/PublicFooter';
import './NewsArticlePage.scss';
import { IconX, IconLinkedIn, IconInstagram } from '../assets/icons/SocialIcons';

export default function NewsArticlePage({ onNavigate, isLoggedIn = false, articleId }) {
    const [article, setArticle]         = useState(null);
    const [loading, setLoading]         = useState(true);
    const [activeSection, setActiveSection] = useState(null);

    useEffect(() => {
        if (!articleId) { setLoading(false); return; }
        supabase
            .from('news_articles')
            .select('*')
            .eq('id', articleId)
            .single()
            .then(({ data }) => {
                setArticle(data ?? null);
                setLoading(false);
            });
    }, [articleId]);

    const scrollTo = (id) => {
        setActiveSection(id);
        document.getElementById(id)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    };

    const sections = article?.content ?? [];
    const publishedDate = article?.published_at
        ? new Date(article.published_at).toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric' })
        : '';

    return (
        <div className="article-page">
            <PublicHeader onNavigate={onNavigate} activePage="news" isLoggedIn={isLoggedIn} />

            {loading ? (
                <div className="article-loading">Loading…</div>
            ) : !article ? (
                <div className="article-loading">Article not found.</div>
            ) : (
                <div className="article-layout">

                    {/* content */}
                    <main className="article-main">

                        {/* breadcrumb */}
                        <nav className="article-breadcrumb" aria-label="Breadcrumb">
                            <button type="button" onClick={() => onNavigate('home')}>Home</button>
                            <span>/</span>
                            <button type="button" onClick={() => onNavigate('news')}>News</button>
                            <span>/</span>
                            <span>{article.title}</span>
                        </nav>

                        <span className="article-tag">{article.category ?? 'LATEST NEWS'}</span>
                        <h1 className="article-title">{article.title}</h1>

                        <div className="article-meta">
                            <span className="article-meta__tag">{article.category ?? 'LATEST NEWS'}</span>
                            <span className="article-meta__sep">|</span>
                            <span className="article-meta__date">Published on {publishedDate}</span>
                        </div>

                        {/* hero image */}
                        {article.cover_image && (
                            <img
                                className="article-img article-img--hero"
                                src={article.cover_image}
                                alt={article.title}
                            />
                        )}

                        {/* sections */}
                        {sections.map((section) => (
                            <section key={section.id} id={section.id} className="article-section">
                                {section.head && <h2>{section.head}</h2>}
                                <p>{section.body}</p>
                                {section.image_url && (
                                    <img
                                        className="article-section__img"
                                        src={section.image_url}
                                        alt={section.head}
                                    />
                                )}
                            </section>
                        ))}

                        {sections.length === 0 && article.excerpt && (
                            <section className="article-section">
                                <p>{article.excerpt}</p>
                            </section>
                        )}

                    </main>

                    {/* sidebar */}
                    <aside className="article-sidebar">
                        {sections.some(s => s.head) && (
                            <div className="article-toc">
                                <h3 className="article-toc__heading">Table of content</h3>
                                <ul className="article-toc__list">
                                    {sections.filter(s => s.head).map((section) => (
                                        <li key={section.id}>
                                            <button
                                                type="button"
                                                className={activeSection === section.id ? 'is-active' : ''}
                                                onClick={() => scrollTo(section.id)}
                                            >
                                                {section.head}
                                            </button>
                                        </li>
                                    ))}
                                </ul>
                            </div>
                        )}

                        <button
                            className="article-sidebar__cta"
                            type="button"
                            onClick={() => window.open('/#explore', '_blank')}
                        >
                            Start now
                        </button>

                        <hr className="article-sidebar__divider" />

                        <div className="article-sidebar__share">
                            <span className="article-sidebar__share-label">Share</span>
                            <div className="article-sidebar__share-icons">
                                <a href="#" aria-label="Share on X"><IconX /></a>
                                <a href="#" aria-label="Share on LinkedIn"><IconLinkedIn /></a>
                                <a href="#" aria-label="Share on Instagram"><IconInstagram /></a>
                            </div>
                        </div>
                    </aside>
                </div>
            )}

            <PublicFooter />
        </div>
    );
}
