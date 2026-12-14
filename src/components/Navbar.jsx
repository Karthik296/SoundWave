import { useState, useRef, useEffect } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import { ChevronLeft, ChevronRight, Search, Bell, Download, Sparkles, User, LogOut, ChevronDown, X, Sun, Moon } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';
import { APP_VERSION } from './PWAUpdatePrompt';
import './Navbar.css';

export default function Navbar() {
    const navigate = useNavigate();
    const location = useLocation();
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
    const searchInputRef = useRef(null);
    const { user, logout, openWelcomeNote } = useAuth();
    const { theme, toggleTheme } = useTheme();
    const navSearchQuery = location.pathname === '/search'
        ? (new URLSearchParams(location.search).get('q') || '')
        : '';

    useEffect(() => {
        const onSeen = () => setHasUnreadUpdate(false);
        window.addEventListener('soundwave-whatsnew-seen', onSeen);
        return () => window.removeEventListener('soundwave-whatsnew-seen', onSeen);
    }, []);

    useEffect(() => {
        const onKey = (e) => {
            if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
                e.preventDefault();
                if (location.pathname !== '/search') navigate('/search');
                setTimeout(() => searchInputRef.current?.focus(), 0);
            }
        };
        window.addEventListener('keydown', onKey);
        return () => window.removeEventListener('keydown', onKey);
    }, [navigate, location.pathname]);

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

    const handleNavSearchChange = (e) => {
        const val = e.target.value;
        const nextUrl = val ? `/search?q=${encodeURIComponent(val)}` : '/search';
        navigate(nextUrl, { replace: location.pathname === '/search' });
    };

    const handleNavSearchSubmit = (e) => {
        e.preventDefault();
        const nextUrl = navSearchQuery.trim()
            ? `/search?q=${encodeURIComponent(navSearchQuery.trim())}`
            : '/search';
        navigate(nextUrl, { replace: location.pathname === '/search' });
    };

    return (
        <header className="navbar">
            <div className="navbar-left">
                <button className="nav-arrow" onClick={() => navigate(-1)} aria-label="Back">
                    <ChevronLeft size={18} />
                </button>
                <button className="nav-arrow nav-arrow-forward" onClick={() => navigate(1)} aria-label="Forward">
                    <ChevronRight size={18} />
                </button>
                <form
                    className={`navbar-search-pill ${location.pathname === '/search' ? 'is-search-route' : ''}`}
                    onSubmit={handleNavSearchSubmit}
                    role="search"
                >
                    <Search size={15} strokeWidth={2.2} className="navbar-search-ico" />
                    <input
                        ref={searchInputRef}
                        type="search"
                        className="navbar-search-input"
                        placeholder="Search songs, movies, stars..."
                        value={navSearchQuery}
                        onFocus={() => {
                            if (location.pathname !== '/search') navigate('/search');
                        }}
                        onChange={handleNavSearchChange}
                        aria-label="Search music"
                    />
                    {navSearchQuery ? (
                        <button
                            type="button"
                            className="navbar-search-clear"
                            onClick={() => navigate('/search', { replace: true })}
                            aria-label="Clear search"
                        >
                            <X size={14} />
                        </button>
                    ) : (
                        <span className="navbar-search-kbd">Ctrl K</span>
                    )}
                </form>
            </div>
            <div className="navbar-right">
                <button
                    className="theme-nav-btn"
                    onClick={toggleTheme}
                    title={theme === 'light' ? 'Switch to Dark Theme' : 'Switch to White Theme'}
                    aria-label={theme === 'light' ? 'Switch to Dark Theme' : 'Switch to White Theme'}
                >
                    {theme === 'light' ? <Moon size={16} /> : <Sun size={16} />}
                </button>
                <button
                    className="whatsnew-nav-btn"
                    onClick={() => window.dispatchEvent(new Event('soundwave-open-whatsnew'))}
                    title="What's New in SoundWave"
                    aria-label="What's New"
                >
                    <Bell size={16} />
                    {hasUnreadUpdate && <span className="whatsnew-dot" />}
                </button>
                {!isStandalone && (
                    <button
                        className="install-nav-btn"
                        onClick={() => window.dispatchEvent(new Event('soundwave-open-install'))}
                        title="Install SoundWave"
                    >
                        <Download size={14} />
                        <span className="install-nav-label">Install</span>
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
                                    : <span>{(user.displayName || user.email || 'U')[0].toUpperCase()}</span>
                                }
                            </div>
                            <span className="nav-username">{user.displayName || user.email}</span>
                            <ChevronDown size={14} className="nav-dropdown-icon" />
                        </div>

                        {showDropdown && (
                            <div className="nav-dropdown-menu">
                                <button className="dropdown-item" onClick={() => {
                                    setShowDropdown(false);
                                    toggleTheme();
                                }}>
                                    {theme === 'light' ? <Moon size={14} /> : <Sun size={14} />}
                                    {theme === 'light' ? 'Dark Theme' : 'White Theme'}
                                </button>
                                <button className="dropdown-item" onClick={() => {
                                    setShowDropdown(false);
                                    openWelcomeNote?.();
                                }}>
                                    <Sparkles size={14} /> Welcome Note
                                </button>
                                <button className="dropdown-item" onClick={() => {
                                    setShowDropdown(false);
                                    navigate('/account');
                                }}>
                                    <User size={14} /> Account Settings
                                </button>
                                <button className="dropdown-item" onClick={handleLogout}>
                                    <LogOut size={14} /> Log out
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
