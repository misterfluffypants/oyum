import ExploreHero      from '../sections/ExploreHero';
import CommunitySection from '../sections/CommunitySection';
import JoinBanner       from '../sections/JoinBanner';
import './ExplorePage.scss';

export default function ExplorePage({ onNavigate, isLoggedIn, session, preloadedCommunityImages }) {
    return (
        <div className="explore-page">
            <ExploreHero onNavigate={onNavigate} isLoggedIn={isLoggedIn} />
            <CommunitySection session={session} preloadedImages={preloadedCommunityImages} />
            {!isLoggedIn && <JoinBanner onSignup={() => onNavigate('auth-gate')} />}
        </div>
    );
}