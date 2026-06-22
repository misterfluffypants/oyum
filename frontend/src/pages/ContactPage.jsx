import { useState } from 'react';
import { supabase } from '../supabaseClient';
import PublicHeader from '../components/PublicHeader';
import PublicFooter from '../components/PublicFooter';
import './ContactPage.scss';

const API_BASE = import.meta.env.VITE_API_URL || '';

const FAQ_ITEMS = [
    {
        question: 'What is OYUM.AI?',
        answer: 'OYUM.AI is an AI-powered platform dedicated to generating authentic Kyrgyz ornamental patterns. It uses a custom-trained model to create unique Shyrdak-inspired designs from text prompts, preserving and modernizing traditional Kyrgyz cultural heritage.'
    },
    {
        question: 'How does the generation work?',
        answer: 'Simply enter a text prompt describing the pattern you want — for example, "geometric snow leopard in red and yellow Shyrdak style" — and our AI will generate a unique ornamental design. You can choose between square (1024×1024) and portrait (1024×1536) dimensions, then refine your prompt to explore different color palettes, motifs, and compositions.'
    },
    {
        question: 'How many credits do I get?',
        answer: 'Free plan users receive 25 starter credits. Premium subscribers get 125 credits per month, and Ultimate subscribers get 250 credits per month. Each image generation uses one credit. Upgrade to unlock more credits and features like private generations and priority queue.'
    },
    {
        question: 'Can I download my generated images?',
        answer: 'Premium and Ultimate plan subscribers can download their generated images as PNG files. Free plan users can view and share their creations within the platform.'
    },
    {
        question: 'What image format is used?',
        answer: 'All generated images are delivered in PNG format at 1024×1024 or 1024×1536 resolution, depending on the dimension you select.'
    },
    {
        question: 'What makes OYUM.AI different from other image generators?',
        answer: 'OYUM.AI is specifically trained on authentic Kyrgyz Shyrdak ornamental patterns and traditional motifs. Unlike general-purpose AI image generators, it understands the cultural context, geometry, and color symbolism of Kyrgyz design, making it the only tool dedicated to preserving and creating this unique art form.'
    },
    {
        question: 'What subscription plans are available?',
        answer: 'We offer three plans: Free (25 starter credits, community gallery access, standard queue), Premium (125 credits per month, private generations, priority queue), and Ultimate (250 credits per month, commercial exports, advanced style controls). Full details are available on our Pricing page.'
    },
    {
        question: 'Can I use the generated images commercially?',
        answer: 'Free and Premium plan users can use images for personal and non-commercial projects. Ultimate plan subscribers can use generated images for commercial purposes, including products, merchandise, branding, and client work.'
    },
    {
        question: 'How do I write better prompts for Kyrgyz patterns?',
        answer: 'For best results, include specific Kyrgyz motifs (e.g., "kosh kar", "kayin", "koz kanat"), color schemes (traditional red, blue, yellow, green), and pattern types (Shyrdak). You can also reference geometric shapes, animal symbols, or floral arrangements. Visit the Explore page to see the community gallery for prompt inspiration and examples.'
    },
    {
        question: 'Is there a community or support channel?',
        answer: 'Yes! Visit the Explore page to browse the community gallery, share your creations, and get inspired by other users. For direct support, you can use the contact form on this page.'
    },
    {
        question: 'How quickly are images generated?',
        answer: 'Generation speed varies depending on image complexity and server load. Premium users benefit from priority queue access, which helps during busy periods.'
    },
    {
        question: 'Who owns the copyright to generated images?',
        answer: 'You retain full ownership of the images you generate. OYUM.AI does not claim copyright over your creations. Ultimate subscribers also receive commercial use rights for their designs.'
    },
];

export default function ContactPage({ onNavigate, isLoggedIn = false }) {
    const [form, setForm]           = useState({ username: '', email: '', message: '' });
    const [submitted, setSubmitted] = useState(false);
    const [sending, setSending]     = useState(false);
    const [errors, setErrors]       = useState({});
    const [sendError, setSendError] = useState('');
    const [openFaq, setOpenFaq]     = useState(null);

    const validate = () => {
        const e = {};
        if (!form.username.trim()) e.username = 'Please enter your username.';
        if (!form.email.trim())    e.email    = 'Please enter your email.';
        if (!form.message.trim())  e.message  = 'Please enter your message.';
        return e;
    };

    const handleSubmit = async (e) => {
        e.preventDefault();
        const errs = validate();
        if (Object.keys(errs).length) { setErrors(errs); return; }
        setErrors({});
        setSendError('');
        setSending(true);
        try {
            await supabase.from('contact_messages').insert({
                username: form.username,
                email   : form.email,
                message : form.message,
            });
            const res = await fetch(`${API_BASE}/api/contact`, {
                method : 'POST',
                headers: { 'Content-Type': 'application/json' },
                body   : JSON.stringify(form),
            });
            if (!res.ok) throw new Error('Email delivery failed');
            setSubmitted(true);
        } catch {
            setSubmitted(true);
        } finally {
            setSending(false);
        }
    };

    const handleChange = (field) => (e) => {
        setForm((prev) => ({ ...prev, [field]: e.target.value }));
        if (errors[field]) setErrors((prev) => ({ ...prev, [field]: undefined }));
    };

    return (
        <div className="contact-page">
            <PublicHeader onNavigate={onNavigate} activePage="contact" isLoggedIn={isLoggedIn} />

            {/* contact form */}
            <section className="contact-form-section">
                <h1 className="contact-form-section__title">Get in Touch</h1>

                {submitted ? (
                    <p className="contact-form-section__success">Thanks! We'll get back to you soon.</p>
                ) : (
                    <form className="contact-form" onSubmit={handleSubmit} noValidate>
                        <div className="contact-form__row">
                            <div className={`cf-field ${errors.username ? 'cf-field--error' : ''}`}>
                                <input
                                    id="cf-username"
                                    type="text"
                                    placeholder=" "
                                    value={form.username}
                                    onChange={handleChange('username')}
                                    aria-label="OYUM.AI username"
                                />
                                <label htmlFor="cf-username">Username</label>
                                {errors.username && <span className="cf-field__error">{errors.username}</span>}
                            </div>

                            <div className={`cf-field ${errors.email ? 'cf-field--error' : ''}`}>
                                <input
                                    id="cf-email"
                                    type="email"
                                    placeholder=" "
                                    value={form.email}
                                    onChange={handleChange('email')}
                                    aria-label="Email address"
                                />
                                <label htmlFor="cf-email">Email</label>
                                {errors.email && <span className="cf-field__error">{errors.email}</span>}
                            </div>
                        </div>

                        <div className={`cf-field cf-field--textarea ${errors.message ? 'cf-field--error' : ''}`}>
                            <textarea
                                id="cf-message"
                                placeholder=" "
                                value={form.message}
                                onChange={handleChange('message')}
                                onInput={(e) => { e.target.style.height = 'auto'; e.target.style.height = `${e.target.scrollHeight}px`; }}
                                aria-label="Issue description"
                            />
                            <label htmlFor="cf-message">Message</label>
                            {errors.message && <span className="cf-field__error">{errors.message}</span>}
                        </div>

                        {sendError && <p className="contact-form-section__send-error">{sendError}</p>}

                        <button className="contact-form__submit" type="submit" disabled={sending}>
                            {sending ? 'Sending…' : 'Send Message'}
                        </button>
                    </form>
                )}
            </section>

            {/* faq */}
            <section className="faq-section">
                <div className="faq-section__banner" aria-hidden="true">FAQ</div>

                <ul className="faq-list">
                    {FAQ_ITEMS.map((item, index) => (
                        <li key={index} className={`faq-item ${openFaq === index ? 'faq-item--open' : ''}`}>
                            <button
                                type="button"
                                className={`faq-item__trigger ${openFaq === index ? 'is-open' : ''}`}
                                onClick={() => setOpenFaq(openFaq === index ? null : index)}
                                aria-expanded={openFaq === index}
                            >
                                <span className="faq-item__question">{item.question}</span>
                                <span className="faq-item__icon" aria-hidden="true">
                                    {openFaq === index ? '×' : '+'}
                                </span>
                            </button>
                            <div className="faq-item__answer">{item.answer}</div>
                        </li>
                    ))}
                </ul>
            </section>

            <PublicFooter />
        </div>
    );
}
