import './PublicFooter.scss';
import { IconX, IconGitHub, IconLinkedIn, IconInstagram } from '../assets/icons/SocialIcons';

export default function PublicFooter() {
    return (
        <footer className="pub-footer">
            <div className="pub-footer__left">
                <div className="pub-footer__social">
                    <a href="#" aria-label="X / Twitter"><IconX /></a>
                    <a href="#" aria-label="GitHub"><IconGitHub /></a>
                    <a href="#" aria-label="LinkedIn"><IconLinkedIn /></a>
                    <a href="#" aria-label="Instagram"><IconInstagram /></a>
                </div>
                <span className="pub-footer__copy">© 2026 All Rights Reserved, OYUM</span>
            </div>
            <div className="pub-footer__brand">
                <span className="pub-footer__by">by <em>Nurzhigit</em></span>
                <span className="pub-footer__logo">OYUM.AI</span>
            </div>
        </footer>
    );
}
