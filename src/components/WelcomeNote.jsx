import { createPortal } from 'react-dom';
import { useAuth } from '../context/AuthContext';
import { WELCOME_FEATURES } from '../utils/welcomeContent';
import './WelcomeNote.css';

export default function WelcomeNote() {
    const {
        user,
        showWelcomeNote,
        welcomeUserName,
        welcomeEmailStatus,
        dismissWelcomeNote,
    } = useAuth();

    if (!user || !showWelcomeNote) return null;

    return createPortal(
        <div
            className="welcome-overlay"
            role="dialog"
            aria-modal="true"
            aria-label="Personal Welcome Note"
            onClick={dismissWelcomeNote}
        >
            <div className="welcome-modal" onClick={(e) => e.stopPropagation()}>
                <button
                    className="welcome-close-btn"
                    onClick={dismissWelcomeNote}
                    aria-label="Close welcome note"
                >
                    ✕
                </button>

                <div className="welcome-hero">
                    <div className="welcome-avatar">
                        {user.photoURL
                            ? <img src={user.photoURL} alt={welcomeUserName} />
                            : <span>{(welcomeUserName || 'M')[0].toUpperCase()}</span>
                        }
                    </div>
                    <div className="welcome-hero-text">
                        <span className="welcome-pill">WELCOME TO SOUNDWAVE</span>
                        <h2 className="welcome-heading">Hey {welcomeUserName}! 🎧</h2>
                        {user.email && <p className="welcome-account-email">{user.email}</p>}
                    </div>
                </div>

                <p className="welcome-tagline">
                    Your personal spatial audio studio is ready. Explore crisp studio sound &amp;{' '}
                    <strong>enjoy the music experience!</strong>
                </p>

                <div className="welcome-logos-section">
                    <div className="welcome-logos-label">SUPPORTED AUDIO ENGINES</div>
                    <div className="welcome-logos-row">
                        <div className="welcome-logo-card">
                            <img src="/dolby-atmos-badge.png" alt="Dolby Atmos" />
                        </div>
                        <div className="welcome-logo-card">
                            <img src="/dts-x-logo.png" alt="DTS:X" />
                        </div>
                        <div className="welcome-logo-card">
                            <img src="/spatial-3d-logo.png" alt="3D Spatial Audio" />
                        </div>
                    </div>
                </div>

                <div className="welcome-features-grid">
                    {WELCOME_FEATURES.map((feat) => (
                        <div key={feat.title} className="welcome-feature-card">
                            <span className="welcome-feature-icon">{feat.icon}</span>
                            <div>
                                <div className="welcome-feature-title">{feat.title}</div>
                                <div className="welcome-feature-desc">{feat.desc}</div>
                            </div>
                        </div>
                    ))}
                </div>

                {welcomeEmailStatus === 'sent' && user.email && (
                    <div className="welcome-mail-status sent">
                        ✉️ Welcome email delivered to <strong>{user.email}</strong>
                    </div>
                )}

                <div className="welcome-footer">
                    <button className="welcome-cta-btn" onClick={dismissWelcomeNote}>
                        🎵 Enjoy the Music Experience
                    </button>
                </div>
            </div>
        </div>,
        document.body
    );
}
