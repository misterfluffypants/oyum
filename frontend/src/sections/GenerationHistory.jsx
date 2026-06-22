import { historyGroups } from '../constants/historyGroups';

const IconScrollTop = () => (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round">
        <polyline points="18 15 12 9 6 15"/>
    </svg>
);

export default function GenerationHistory() {
    const scrollTop = () => window.scrollTo({ top: 0, behavior: 'smooth' });

    return (
        <div className="gen-history">
            {historyGroups.map((group) => (
                <div key={group.date} className="gen-history__group">
                    <h2 className="gen-history__date">{group.date}</h2>

                    {group.items.map((item) => (
                        <div key={item.id} className="gen-card">
                            {/* image */}
                            <div className="gen-card__img">
                                <img src={item.src || ''} alt={`Generated: ${item.prompt}`} />
                            </div>

                            <div className="gen-card__info">
                                <p className="gen-card__prompt">{item.prompt}</p>
                                <div className="gen-card__tags">
                                    {item.tags.map((tag) => (
                                        <span key={tag} className="gen-card__tag">{tag}</span>
                                    ))}
                                </div>
                                <span className="gen-card__res">{item.resolution}</span>
                            </div>
                        </div>
                    ))}
                </div>
            ))}

            {/* back to top */}
            <button type="button" className="gen-history__backtop" onClick={scrollTop}>
                <IconScrollTop />
                Back to top
            </button>

            {/* footer */}
            <p className="gen-history__end">
                That's a wrap! Time to generate more <em>magic</em>.
            </p>
        </div>
    );
}