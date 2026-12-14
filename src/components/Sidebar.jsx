import { NavLink, useNavigate } from 'react-router-dom';
import { Home, Search, Library, Heart, Power, User } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import './Sidebar.css';

const LANGUAGES = [
    { id: 'telugu', label: 'Telugu', code: 'TE', color: '#f59e0b' },
    { id: 'hindi', label: 'Hindi', code: 'HI', color: '#fb7185' },
    { id: 'tamil', label: 'Tamil', code: 'TA', color: '#ef4444' },
    { id: 'kannada', label: 'Kannada', code: 'KN', color: '#14b8a6' },
    { id: 'malayalam', label: 'Malayalam', code: 'ML', color: '#10b981' },
    { id: 'punjabi', label: 'Punjabi', code: 'PA', color: '#eab308' },
    { id: 'english', label: 'English', code: 'EN', color: '#8b5cf6' },
    { id: 'bengali', label: 'Bengali', code: 'BN', color: '#f97316' },
    { id: 'marathi', label: 'Marathi', code: 'MR', color: '#06b6d4' },
    { id: 'bhojpuri', label: 'Bhojpuri', code: 'BH', color: '#ec4899' },
];

export default function Sidebar() {
    const { user, logout } = useAuth();
    const navigate = useNavigate();

    return (
        <aside className="sidebar">
            <div className="sidebar-top-panel">
                <div className="sidebar-logo" onClick={() => navigate('/')} style={{ cursor: 'pointer' }}>
                    <img src="/soundwave-logo.png" alt="SoundWave" style={{ width: '32px', height: '32px', borderRadius: '8px' }} />
                    <span className="logo-text">SoundWave</span>
                    <span className="sidebar-hd-pill">ATMOS</span>
                </div>
                <nav className="sidebar-nav">
                    <NavLink to="/" className={({ isActive }) => `nav-item ${isActive ? 'active' : ''}`}>
                        <Home size={19} strokeWidth={2.2} className="nav-icon-svg" />
                        <span className="nav-label">Home</span>
                    </NavLink>
                    <NavLink to="/search" className={({ isActive }) => `nav-item ${isActive ? 'active' : ''}`}>
                        <Search size={19} strokeWidth={2.2} className="nav-icon-svg" />
                        <span className="nav-label">Search</span>
                    </NavLink>
                </nav>
            </div>

            <div className="sidebar-bottom-panel">
                <nav className="sidebar-nav lib-nav">
                    <NavLink to="/library" className={({ isActive }) => `nav-item ${isActive ? 'active' : ''}`}>
                        <Library size={19} strokeWidth={2.2} className="nav-icon-svg" />
                        <span className="nav-label">Your Library</span>
                    </NavLink>
                </nav>

                <div className="sidebar-liked-tile" onClick={() => navigate('/library')}>
                    <div className="sidebar-liked-badge">
                        <Heart size={16} fill="currentColor" strokeWidth={2} />
                    </div>
                    <div className="sidebar-liked-meta">
                        <div className="sidebar-liked-title">Liked Songs</div>
                        <div className="sidebar-liked-sub">Saved Collection</div>
                    </div>
                </div>

                <div className="sidebar-section-title">Browse Languages</div>
                <div className="language-list">
                    {LANGUAGES.map(lang => (
                        <NavLink
                            key={lang.id}
                            to={`/language/${lang.id}`}
                            className={({ isActive }) => `lang-item ${isActive ? 'active' : ''}`}
                            style={{ '--lang-color': lang.color }}
                        >
                            <span className="lang-code-pill">{lang.code}</span>
                            <span>{lang.label}</span>
                        </NavLink>
                    ))}
                </div>

                <div className="sidebar-bottom">
                    {user ? (
                        <div className="user-info">
                            <div className="user-avatar" onClick={() => navigate('/account')} style={{ cursor: 'pointer' }}>
                                {user.photoURL
                                    ? <img src={user.photoURL} alt="avatar" />
                                    : <span>{(user.displayName || user.email || 'U')[0].toUpperCase()}</span>
                                }
                            </div>
                            <div className="user-name" onClick={() => navigate('/account')} style={{ cursor: 'pointer' }}>
                                {user.displayName || user.email}
                            </div>
                            <button className="logout-btn" onClick={logout} title="Logout">
                                <Power size={16} />
                            </button>
                        </div>
                    ) : (
                        <button className="login-btn" onClick={() => navigate('/login')}>
                            Log In
                        </button>
                    )}
                </div>
            </div>

            {/* Mobile Floating Capsule Navigation Dock */}
            <nav className="mobile-nav" aria-label="Bottom Navigation">
                <NavLink to="/" end className={({ isActive }) => `nav-item ${isActive ? 'active' : ''}`}>
                    <Home size={20} strokeWidth={2.2} />
                    <span>Home</span>
                </NavLink>
                <NavLink to="/search" className={({ isActive }) => `nav-item ${isActive ? 'active' : ''}`}>
                    <Search size={20} strokeWidth={2.2} />
                    <span>Search</span>
                </NavLink>
                <NavLink to="/library" className={({ isActive }) => `nav-item ${isActive ? 'active' : ''}`}>
                    <Library size={20} strokeWidth={2.2} />
                    <span>Library</span>
                </NavLink>
                <NavLink
                    to={user ? '/account' : '/login'}
                    className={({ isActive }) => `nav-item nav-item--profile ${isActive ? 'active' : ''}`}
                    aria-label={user ? 'Account' : 'Sign In'}
                >
                    {user ? (
                        <div className="mobile-nav-avatar">
                            {user.photoURL
                                ? <img src={user.photoURL} alt="Profile" />
                                : <span>{(user.displayName || user.email || 'U')[0].toUpperCase()}</span>
                            }
                        </div>
                    ) : (
                        <User size={20} strokeWidth={2.2} />
                    )}
                    <span>{user ? 'You' : 'Sign In'}</span>
                </NavLink>
            </nav>
        </aside>
    );
}
