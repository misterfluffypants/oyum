export default function EmptySvgIcon({ label, className = '' }) {
    return (
        <svg className={`empty-svg-icon ${className}`} role="img" aria-label={label} viewBox="0 0 24 24" focusable="false" />
    );
}