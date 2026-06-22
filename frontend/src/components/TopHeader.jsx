import Brand from './Brand';
import Button from './Button';
import EmptySvgIcon from './EmptySvgIcon';

export default function TopHeader({ title, onBack, onUpgrade, showBalance = true }) {
    return (
        <header className="top-header">
            <button className="top-header__back" type="button" onClick={onBack} aria-label="Back">
                <span aria-hidden="true">&lt;</span>
            </button>
            <Brand compact />
            <h1>{title}</h1>
            {showBalance && (
                <div className="top-header__actions">
          <span className="token-pill">
            <EmptySvgIcon label="Token balance icon" />
            150
          </span>
                    <Button variant="primary" className="top-header__upgrade" onClick={onUpgrade}>
                        Upgrade
                    </Button>
                </div>
            )}
        </header>
    );
}