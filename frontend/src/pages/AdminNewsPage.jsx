import { useState, useEffect } from 'react';
import { supabase } from '../supabaseClient';
import './AdminNewsPage.scss';

const IconBack = () => (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round">
        <polyline points="15 18 9 12 15 6"/>
    </svg>
);

const OWNER_EMAIL  = 'misterpusistyestany@gmail.com';

const ArticlePreview = ({ form }) => {
    const sections = form.content.filter((s) => s.head.trim() || s.body.trim());
    return (
        <div className="an-preview">
            <div className="an-preview__bar">Preview</div>
            <div className="an-preview__body">
                <span className="an-preview__tag">{form.category || 'LATEST NEWS'}</span>
                <h1 className="an-preview__title">
                    {form.title || <em className="an-preview__empty">Article title…</em>}
                </h1>
                <p className="an-preview__meta">{form.category || 'LATEST NEWS'} · {form.published_at || 'Draft'}</p>
                {form.cover_image && (
                    <img className="an-preview__hero" src={form.cover_image} alt="" />
                )}
                {sections.length === 0 && form.excerpt && (
                    <p className="an-preview__text">{form.excerpt}</p>
                )}
                {sections.map((s, i) => (
                    <div key={s.id || i} className="an-preview__section">
                        {s.head && <h2>{s.head}</h2>}
                        {s.body && <p>{s.body}</p>}
                        {s.image_url && <img src={s.image_url} alt={s.head} />}
                    </div>
                ))}
                {sections.length === 0 && !form.excerpt && (
                    <p className="an-preview__empty">Fill in the form to see preview…</p>
                )}
            </div>
        </div>
    );
};
const CATEGORIES   = ['LATEST NEWS', 'How To', 'Releases'];
const FILTER_TAGS  = ['All', 'How To', 'Releases'];

const emptyForm = () => ({
    title        : '',
    category     : 'LATEST NEWS',
    filter_tag   : 'All',
    excerpt      : '',
    cover_image  : '',
    published_at : new Date().toISOString().slice(0, 10),
    content      : [{ id: 'section-1', head: '', body: '', image_url: '' }],
});

const uploadImage = async (file) => {
    const ext      = file.name.split('.').pop();
    const filename = `${Date.now()}-${Math.random().toString(36).slice(2)}.${ext}`;
    const { error } = await supabase.storage.from('article-images').upload(filename, file);
    if (error) return null;
    const { data } = supabase.storage.from('article-images').getPublicUrl(filename);
    return data.publicUrl;
};

export default function AdminNewsPage({ onNavigate, session }) {
    const [articles,      setArticles]      = useState([]);
    const [loading,       setLoading]       = useState(true);
    const [form,          setForm]          = useState(emptyForm());
    const [editId,        setEditId]        = useState(null);
    const [saving,        setSaving]        = useState(false);
    const [saveError,     setSaveError]     = useState('');
    const [deleteId,      setDeleteId]      = useState(null);
    const [uploading,     setUploading]     = useState({});

    // only owner allowed
    useEffect(() => {
        if (session?.user?.email !== OWNER_EMAIL) {
            onNavigate('explore');
        }
    }, [session, onNavigate]);

    useEffect(() => {
        supabase
            .from('news_articles')
            .select('id, title, category, filter_tag, excerpt, published_at')
            .order('published_at', { ascending: false })
            .then(({ data }) => {
                setArticles(data ?? []);
                setLoading(false);
            });
    }, []);

    // form helpers
    const setField = (key, val) => setForm((f) => ({ ...f, [key]: val }));

    const setSection = (index, key, val) => setForm((f) => {
        const content = f.content.map((s, i) => i === index ? { ...s, [key]: val } : s);
        return { ...f, content };
    });

    const handleCoverUpload = async (e) => {
        const file = e.target.files?.[0];
        if (!file) return;
        setUploading((u) => ({ ...u, cover: true }));
        const url = await uploadImage(file);
        if (url) setField('cover_image', url);
        setUploading((u) => ({ ...u, cover: false }));
    };

    const handleSectionImageUpload = async (e, index) => {
        const file = e.target.files?.[0];
        if (!file) return;
        setUploading((u) => ({ ...u, [index]: true }));
        const url = await uploadImage(file);
        if (url) setSection(index, 'image_url', url);
        setUploading((u) => ({ ...u, [index]: false }));
    };

    const addSection = () => setForm((f) => ({
        ...f,
        content: [...f.content, { id: `section-${Date.now()}`, head: '', body: '', image_url: '' }],
    }));

    const removeSection = (index) => setForm((f) => ({
        ...f,
        content: f.content.filter((_, i) => i !== index),
    }));

    const startEdit = async (articleId) => {
        const { data } = await supabase.from('news_articles').select('*').eq('id', articleId).single();
        if (!data) return;
        setEditId(data.id);
        setForm({
            title        : data.title ?? '',
            category     : data.category ?? 'LATEST NEWS',
            filter_tag   : data.filter_tag ?? 'All',
            excerpt      : data.excerpt ?? '',
            cover_image  : data.cover_image ?? '',
            published_at : data.published_at
                ? new Date(data.published_at).toISOString().slice(0, 10)
                : new Date().toISOString().slice(0, 10),
            content      : data.content?.length
                ? data.content.map((s) => ({ image_url: '', ...s }))
                : [{ id: 'section-1', head: '', body: '', image_url: '' }],
        });
        setSaveError('');
        window.scrollTo({ top: 0, behavior: 'smooth' });
    };

    const cancelEdit = () => {
        setEditId(null);
        setForm(emptyForm());
        setSaveError('');
    };

    // save
    const handleSave = async (e) => {
        e.preventDefault();
        if (!form.title.trim()) { setSaveError('Title is required.'); return; }
        setSaving(true);
        setSaveError('');

        const payload = {
            title        : form.title.trim(),
            category     : form.category,
            filter_tag   : form.filter_tag,
            excerpt      : form.excerpt.trim(),
            cover_image  : form.cover_image || '',
            published_at : form.published_at ? new Date(form.published_at).toISOString() : new Date().toISOString(),
            content      : form.content.filter((s) => s.head.trim() || s.body.trim() || s.image_url),
        };

        let error;
        if (editId) {
            ({ error } = await supabase.from('news_articles').update(payload).eq('id', editId));
        } else {
            ({ error } = await supabase.from('news_articles').insert(payload));
        }

        if (error) {
            setSaveError(error.message);
        } else {
            // refresh list
            const { data } = await supabase
                .from('news_articles')
                .select('id, title, category, filter_tag, excerpt, published_at')
                .order('published_at', { ascending: false });
            setArticles(data ?? []);
            cancelEdit();
        }
        setSaving(false);
    };

    // delete
    const handleDelete = async (id) => {
        await supabase.from('news_articles').delete().eq('id', id);
        setArticles((prev) => prev.filter((a) => a.id !== id));
        setDeleteId(null);
    };

    return (
        <div className="admin-news-page">

            {/* header */}
            <header className="an-header">
                <div className="an-header__left">
                    <button className="an-header__back" type="button" onClick={() => onNavigate('news')} aria-label="Back to news">
                        <IconBack />
                    </button>
                    <span className="an-header__logo">OYUM.AI</span>
                </div>
                <h1 className="an-header__title">News Admin</h1>
                <div />
            </header>

            <div className="an-body">

                {/* article form */}
                <section className="an-form-section">
                    <h2 className="an-section-title">{editId ? 'Edit Article' : 'New Article'}</h2>

                    <form className="an-form" onSubmit={handleSave}>
                        {/* title */}
                        <div className="an-field">
                            <label htmlFor="an-title">Title *</label>
                            <input
                                id="an-title"
                                type="text"
                                placeholder="Article title"
                                value={form.title}
                                onChange={(e) => setField('title', e.target.value)}
                            />
                        </div>

                        {/* category, filter and date */}
                        <div className="an-row">
                            <div className="an-field">
                                <label htmlFor="an-category">Category</label>
                                <select id="an-category" value={form.category} onChange={(e) => setField('category', e.target.value)}>
                                    {CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}
                                </select>
                            </div>
                            <div className="an-field">
                                <label htmlFor="an-filter">Filter Tag</label>
                                <select id="an-filter" value={form.filter_tag} onChange={(e) => setField('filter_tag', e.target.value)}>
                                    {FILTER_TAGS.map((t) => <option key={t} value={t}>{t}</option>)}
                                </select>
                            </div>
                            <div className="an-field">
                                <label htmlFor="an-date">Publish Date</label>
                                <input
                                    id="an-date"
                                    type="date"
                                    value={form.published_at}
                                    onChange={(e) => setField('published_at', e.target.value)}
                                />
                            </div>
                        </div>

                        {/* excerpt */}
                        <div className="an-field">
                            <label htmlFor="an-excerpt">Excerpt</label>
                            <textarea
                                id="an-excerpt"
                                rows={3}
                                placeholder="Short summary shown on the news listing page"
                                value={form.excerpt}
                                onChange={(e) => setField('excerpt', e.target.value)}
                            />
                        </div>

                        {/* cover image */}
                        <div className="an-field">
                            <label>Cover Image</label>
                            <input
                                type="file"
                                accept="image/*"
                                className="an-file-input"
                                onChange={handleCoverUpload}
                                disabled={uploading.cover}
                            />
                            {uploading.cover && <span className="an-upload-status">Uploading…</span>}
                            {form.cover_image && (
                                <div className="an-img-preview">
                                    <img src={form.cover_image} alt="Cover preview" />
                                    <button type="button" className="an-img-preview__remove" onClick={() => setField('cover_image', '')}>×</button>
                                </div>
                            )}
                        </div>

                        {/* sections */}
                        <div className="an-sections">
                            <div className="an-sections__header">
                                <span className="an-sections__label">Content sections</span>
                                <button type="button" className="an-btn an-btn--ghost" onClick={addSection}>+ Add section</button>
                            </div>

                            {form.content.map((section, i) => (
                                <div key={section.id} className="an-section-block">
                                    <div className="an-section-block__num">#{i + 1}</div>
                                    <div className="an-section-block__fields">
                                        <input
                                            type="text"
                                            placeholder="Section heading"
                                            value={section.head}
                                            onChange={(e) => setSection(i, 'head', e.target.value)}
                                        />
                                        <textarea
                                            rows={4}
                                            placeholder="Section body text"
                                            value={section.body}
                                            onChange={(e) => setSection(i, 'body', e.target.value)}
                                        />
                                        <div className="an-section-img">
                                            <label className="an-section-img__label">Section image (optional)</label>
                                            <input
                                                type="file"
                                                accept="image/*"
                                                className="an-file-input"
                                                onChange={(e) => handleSectionImageUpload(e, i)}
                                                disabled={uploading[i]}
                                            />
                                            {uploading[i] && <span className="an-upload-status">Uploading…</span>}
                                            {section.image_url && (
                                                <div className="an-img-preview an-img-preview--small">
                                                    <img src={section.image_url} alt="Section preview" />
                                                    <button type="button" className="an-img-preview__remove" onClick={() => setSection(i, 'image_url', '')}>×</button>
                                                </div>
                                            )}
                                        </div>
                                    </div>
                                    {form.content.length > 1 && (
                                        <button type="button" className="an-section-block__remove" onClick={() => removeSection(i)} aria-label="Remove section">×</button>
                                    )}
                                </div>
                            ))}
                        </div>

                        {saveError && <p className="an-error">{saveError}</p>}

                        <div className="an-form__actions">
                            {editId && (
                                <button type="button" className="an-btn an-btn--ghost" onClick={cancelEdit}>Cancel</button>
                            )}
                            <button type="submit" className="an-btn an-btn--primary" disabled={saving}>
                                {saving ? 'Saving…' : editId ? 'Save Changes' : 'Publish Article'}
                            </button>
                        </div>
                    </form>
                </section>

                {/* live preview */}
                <section className="an-preview-section">
                    <h2 className="an-section-title">Live Preview</h2>
                    <ArticlePreview form={form} />
                </section>

                {/* article list */}
                <section className="an-list-section">
                    <h2 className="an-section-title">All Articles</h2>

                    {loading ? (
                        <p className="an-empty">Loading…</p>
                    ) : articles.length === 0 ? (
                        <p className="an-empty">No articles yet.</p>
                    ) : (
                        <ul className="an-list">
                            {articles.map((article) => (
                                <li key={article.id} className="an-list__item">
                                    <div className="an-list__info">
                                        <span className="an-list__cat">{article.category}</span>
                                        <span className="an-list__title">{article.title}</span>
                                        <span className="an-list__date">
                                            {new Date(article.published_at).toLocaleDateString('en-US', { year:'numeric', month:'short', day:'numeric' })}
                                        </span>
                                    </div>
                                    <div className="an-list__actions">
                                        <button type="button" className="an-btn an-btn--ghost" onClick={() => startEdit(article.id)}>Edit</button>
                                        {deleteId === article.id ? (
                                            <>
                                                <span className="an-list__confirm">Delete?</span>
                                                <button type="button" className="an-btn an-btn--danger" onClick={() => handleDelete(article.id)}>Yes</button>
                                                <button type="button" className="an-btn an-btn--ghost" onClick={() => setDeleteId(null)}>No</button>
                                            </>
                                        ) : (
                                            <button type="button" className="an-btn an-btn--danger" onClick={() => setDeleteId(article.id)}>Delete</button>
                                        )}
                                    </div>
                                </li>
                            ))}
                        </ul>
                    )}
                </section>
            </div>
        </div>
    );
}
