import PatternCard from './PatternCard';

export default function PatternGrid({ items, variant = 'gallery', selectable = false }) {
    return (
        <div className={`pattern-grid pattern-grid--${variant}`}>
            {items.map((item) => (
                <PatternCard key={item.id} name={item.name} variant={variant} selectable={selectable} />
            ))}
        </div>
    );
}