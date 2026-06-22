import logoSrc from '../assets/favicon.svg';

export default function JoinBanner({ onSignup }) {
  return (
    <aside className="join-banner" aria-label="Join OYUM community">
      <div className="join-banner__brand">
        <img className="join-banner__logo-img" src={logoSrc} alt="OYUM.AI logo" />
        <span className="join-banner__logo-text">OYUM.AI</span>
      </div>

      <div className="join-banner__copy">
        <strong>Want to see more?</strong>
        <p>Join the OYUM community for free and start generating authentic Kyrgyz patterns.</p>
      </div>

      <button className="join-banner__btn" type="button" onClick={onSignup}>
        Create Free Account
      </button>
    </aside>
  );
}
