export default function PatternCard({ name, variant = 'gallery', selectable = false }) {
    return (
        <article className={`pattern-card pattern-card--${variant}`}>
            <div className="pattern-card__image">
                <img src="" alt={name} />
                <span className="pattern-card__ornament" aria-hidden="true" />
            </div>
            {selectable && (
                <button className="pattern-card__select" type="button" aria-label={`Select ${name}`}>
                    <span>+</span>
                </button>
            )}
        </article>
    );
}