import { useState, useRef, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { APP_VERSION } from './PWAUpdatePrompt';
import './Navbar.css';

export default function Navbar() {
    const navigate = useNavigate();
    const { user, logout, openWelcomeNote } = useAuth();
    const [showDropdown, setShowDropdown] = useState(false);
    const [hasUnreadUpdate, setHasUnreadUpdate] = useState(() => {
        try {
            return localStorage.getItem('soundwave_seen_version') !== APP_VERSION;
        } catch {
            return false;
        }
    });
    const [isStandalone, setIsStandalone] = useState(() => (
        window.matchMedia('(display-mode: standalone)').matches ||
        window.navigator.standalone === true
    ));
    const dropdownRef = useRef(null);

    useEffect(() => {
        const onSeen = () => setHasUnreadUpdate(false);
        window.addEventListener('soundwave-whatsnew-seen', onSeen);
        return () => window.removeEventListener('soundwave-whatsnew-seen', onSeen);
    }, []);

    useEffect(() => {
        const mq = window.matchMedia('(display-mode: standalone)');
        const onChange = () => setIsStandalone(mq.matches || window.navigator.standalone === true);
        mq.addEventListener?.('change', onChange);
        window.addEventListener('appinstalled', onChange);
        return () => {
            mq.removeEventListener?.('change', onChange);
            window.removeEventListener('appinstalled', onChange);
        };
    }, []);

    useEffect(() => {
        const handleClickOutside = (event) => {
            if (dropdownRef.current && !dropdownRef.current.contains(event.target)) {
                setShowDropdown(false);
            }
        };
        // Use mousedown instead of click to prevent conflict with React's synthetic click events bubbling
        document.addEventListener('mousedown', handleClickOutside);
        return () => document.removeEventListener('mousedown', handleClickOutside);
    }, []);

    const handleLogout = async () => {
        try {
            await logout();
            setShowDropdown(false);
            navigate('/');
        } catch (error) {
            console.error('Logout error:', error);
        }
    };

    return (
        <header className="navbar">
            <div className="navbar-left">
                <button className="nav-arrow" onClick={() => navigate(-1)} aria-label="Back">◀</button>
                <button className="nav-arrow" onClick={() => navigate(1)} aria-label="Forward">▶</button>
                <button
                    className="navbar-search-pill"
                    onClick={() => navigate('/search')}
                    title="Search songs, movies, genres, artists"
                >
                    <span>🔍</span>
                    <span className="navbar-search-text">What do you want to play?</span>
                    <span className="navbar-search-kbd">⌘K</span>
                </button>
            </div>
            <div className="navbar-right">
                <button
                    className="whatsnew-nav-btn"
                    onClick={() => window.dispatchEvent(new Event('soundwave-open-whatsnew'))}
                    title="What's New in SoundWave"
                    aria-label="What's New"
                >
                    <span>🔔</span>
                    {hasUnreadUpdate && <span className="whatsnew-dot" />}
                </button>
                {!isStandalone && (
                    <button
                        className="install-nav-btn"
                        onClick={() => window.dispatchEvent(new Event('soundwave-open-install'))}
                        title="Install SoundWave on Phone"
                    >
                        <span>📲</span>
                        <span className="install-nav-label">Install App</span>
                    </button>
                )}
                {user ? (
                    <div className="nav-user-container" ref={dropdownRef}>
                        <div
                            className="nav-user"
                            onClick={(e) => {
                                e.stopPropagation();
                                setShowDropdown(prev => !prev);
                            }}
                            style={{ cursor: 'pointer' }}
                        >
                            <div className="nav-avatar">
                                {user.photoURL
                                    ? <img src={user.photoURL} alt="" />
                                    : <span>{(user.displayName || 'U')[0]}</span>
                                }
                            </div>
                            <span className="nav-username">{user.displayName || user.email}</span>
                            <span className="nav-dropdown-icon">{showDropdown ? '▲' : '▼'}</span>
                        </div>

                        {showDropdown && (
                            <div className="nav-dropdown-menu">
                                <button className="dropdown-item" onClick={() => {
                                    setShowDropdown(false);
                                    openWelcomeNote?.();
                                }}>
                                    ✨ Welcome Note
                                </button>
                                <button className="dropdown-item" onClick={() => {
                                    setShowDropdown(false);
                                    navigate('/account');
                                }}>
                                    Account Settings
                                </button>
                                <button className="dropdown-item" onClick={handleLogout}>
                                    Log out
                                </button>
                            </div>
                        )}
                    </div>
                ) : (
                    <div className="nav-auth">
                        <button className="btn-outline" onClick={() => navigate('/login')}>Sign up</button>
                        <button className="btn-filled" onClick={() => navigate('/login')}>Log in</button>
                    </div>
                )}
            </div>
        </header>
    );
}
