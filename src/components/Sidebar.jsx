import { NavLink, useNavigate } from 'react-router-dom';
import { Home, LayoutGrid, Library, Heart, Power } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import './Sidebar.css';

const LANGUAGES = [
    { id: 'telugu', label: 'Telugu', code: 'TE', color: '#fa243c' },
    { id: 'hindi', label: 'Hindi', code: 'HI', color: '#ff375f' },
    { id: 'tamil', label: 'Tamil', code: 'TA', color: '#ff453a' },
    { id: 'kannada', label: 'Kannada', code: 'KN', color: '#ff9f0a' },
    { id: 'malayalam', label: 'Malayalam', code: 'ML', color: '#30d158' },
    { id: 'punjabi', label: 'Punjabi', code: 'PA', color: '#ffd60a' },
    { id: 'english', label: 'English', code: 'EN', color: '#bf5af2' },
    { id: 'bengali', label: 'Bengali', code: 'BN', color: '#ff6482' },
    { id: 'marathi', label: 'Marathi', code: 'MR', color: '#64d2ff' },
    { id: 'bhojpuri', label: 'Bhojpuri', code: 'BH', color: '#ff375f' },
];

export default function Sidebar() {
    const { user, logout } = useAuth();
    const navigate = useNavigate();

    return (
        <aside className="sidebar">
            <div className="sidebar-top-panel">
                <div className="sidebar-logo" onClick={() => navigate('/')} style={{ cursor: 'pointer' }}>
                    <img src="/soundwave-logo.png" alt="SoundWave" className="sidebar-brand-icon" />
                    <span className="logo-text">Music</span>
                    <span className="sidebar-hd-pill">SPATIAL</span>
                </div>
                <nav className="sidebar-nav">
                    <NavLink to="/" className={({ isActive }) => `nav-item ${isActive ? 'active' : ''}`}>
                        <Home size={18} strokeWidth={2.2} className="nav-icon-svg" />
                        <span className="nav-label">Listen Now</span>
                    </NavLink>
                    <NavLink to="/search" className={({ isActive }) => `nav-item ${isActive ? 'active' : ''}`}>
                        <LayoutGrid size={18} strokeWidth={2.2} className="nav-icon-svg" />
                        <span className="nav-label">Browse</span>
                    </NavLink>
                    <NavLink to="/library" className={({ isActive }) => `nav-item ${isActive ? 'active' : ''}`}>
                        <Library size={18} strokeWidth={2.2} className="nav-icon-svg" />
                        <span className="nav-label">Library</span>
                    </NavLink>
                </nav>
            </div>

            <div className="sidebar-bottom-panel">
                <div className="sidebar-liked-tile" onClick={() => navigate('/library')}>
                    <div className="sidebar-liked-badge">
                        <Heart size={15} fill="currentColor" strokeWidth={2} />
                    </div>
                    <div className="sidebar-liked-meta">
                        <div className="sidebar-liked-title">Favorite Songs</div>
                        <div className="sidebar-liked-sub">Your Collection</div>
                    </div>
                </div>

                <div className="sidebar-section-title">Stations &amp; Regions</div>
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
                            Sign In
                        </button>
                    )}
                </div>
            </div>

            {/* iOS Apple Music Bottom Tab Bar */}
            <nav className="mobile-nav">
                <NavLink to="/" className={({ isActive }) => `nav-item ${isActive ? 'active' : ''}`}>
                    <Home size={21} strokeWidth={2.1} />
                    <span>Home</span>
                </NavLink>
                <NavLink to="/search" className={({ isActive }) => `nav-item ${isActive ? 'active' : ''}`}>
                    <LayoutGrid size={21} strokeWidth={2.1} />
                    <span>Browse</span>
                </NavLink>
                <NavLink to="/library" className={({ isActive }) => `nav-item ${isActive ? 'active' : ''}`}>
                    <Library size={21} strokeWidth={2.1} />
                    <span>Library</span>
                </NavLink>
            </nav>
        </aside>
    );
}
