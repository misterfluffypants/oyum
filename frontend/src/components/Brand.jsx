const AUTHOR_NAME = 'Nurzhigit';
export default function Brand({ compact = false }) {
    return (
        <div className={`brand ${compact ? 'brand--compact' : ''}`}>
            <div className="brand__mark" aria-hidden="true"><img src="" alt="" /></div>
            <div className="brand__copy">
                <span className="brand__logo">OYUM.AI</span>
                <span className="brand__signature">by {AUTHOR_NAME}</span>
            </div>
        </div>
    );
}