import { useEffect, useRef, useState } from 'react';
import { Link, NavLink, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import NotificationBell from './NotificationBell';

const navLinks = [
  { to: '/', label: 'Home', end: true },
  { to: '/explore', label: 'Explore' },
  { to: '/states', label: 'Destinations' },
  { to: '/hotels', label: 'Hotels' },
  { to: '/guides', label: 'Local Guides' },
  { to: '/planner', label: 'AI Planner' },
  { to: '/assistant', label: 'AI Assistant' },
];

export default function SiteHeader() {
  const [menuOpen, setMenuOpen] = useState(false);
  const [dropdownOpen, setDropdownOpen] = useState(false);
  const { user, loading, logout } = useAuth();
  const { notify } = useToast();
  const navigate = useNavigate();
  const location = useLocation();
  const dropdownRef = useRef(null);

  useEffect(() => {
    setMenuOpen(false);
    setDropdownOpen(false);
  }, [location.pathname, location.search]);

  useEffect(() => {
    if (!dropdownOpen) return undefined;
    function handleOutsideClick(event) {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target)) {
        setDropdownOpen(false);
      }
    }
    function handleEscape(event) {
      if (event.key === 'Escape') setDropdownOpen(false);
    }
    document.addEventListener('mousedown', handleOutsideClick);
    window.addEventListener('keydown', handleEscape);
    return () => {
      document.removeEventListener('mousedown', handleOutsideClick);
      window.removeEventListener('keydown', handleEscape);
    };
  }, [dropdownOpen]);

  function handleLogout() {
    logout();
    setMenuOpen(false);
    setDropdownOpen(false);
    notify('You have been signed out.', 'info');
    navigate('/login', { replace: true });
  }

  const initials = user?.name?.trim().split(/\s+/).slice(0, 2).map((part) => part[0]).join('').toUpperCase() || 'RI';

  return (
    <header className="app-header">
      <div className="app-header__inner">
        <NavLink className="brand-lockup" to="/" aria-label="RoveIndia home">
          <span className="brand-badge" aria-hidden="true">RI</span>
          <span className="brand-lockup__text">
            <span className="brand-mark">RoveIndia</span>
            <span className="brand-tagline">AI Travel Editorial</span>
          </span>
        </NavLink>

        <button
          className="menu-toggle"
          type="button"
          aria-label={menuOpen ? 'Close navigation menu' : 'Open navigation menu'}
          aria-expanded={menuOpen}
          aria-controls="primary-navigation"
          onClick={() => setMenuOpen((open) => !open)}
        >
          <span />
          <span />
        </button>

        <nav
          className={`app-nav${menuOpen ? ' app-nav--open' : ''}`}
          id="primary-navigation"
          aria-label="Main navigation"
        >
          <div className="app-nav__links">
            {navLinks.map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.end}
                className={item.to === '/planner' ? 'app-nav__link app-nav__link--highlight' : 'app-nav__link'}
                onClick={() => setMenuOpen(false)}
              >
                {item.label}
              </NavLink>
            ))}
          </div>

          <div className="app-nav__auth">
            {!loading && (user ? (
              <>
                <NotificationBell />
                <div className="user-menu" ref={dropdownRef}>
                  <button
                    className="user-menu__trigger"
                    type="button"
                    aria-expanded={dropdownOpen}
                    aria-haspopup="menu"
                    onClick={() => setDropdownOpen((open) => !open)}
                  >
                    {user.avatar ? (
                      <img className="user-menu__avatar" src={user.avatar} alt="" />
                    ) : (
                      <span className="user-menu__avatar user-menu__avatar--initials" aria-hidden="true">{initials}</span>
                    )}
                    <span className="user-menu__name">{user.name || 'Account'}</span>
                    <span className="user-menu__chevron" aria-hidden="true">▾</span>
                  </button>
                  {dropdownOpen && (
                    <div className="user-menu__dropdown" role="menu" aria-label="Account menu">
                      <Link role="menuitem" to="/dashboard" onClick={() => setDropdownOpen(false)}>Dashboard</Link>
                      <Link role="menuitem" to="/profile" onClick={() => setDropdownOpen(false)}>Profile</Link>
                      <Link role="menuitem" to="/trips" onClick={() => setDropdownOpen(false)}>My Trips</Link>
                      <Link role="menuitem" to="/saved" onClick={() => setDropdownOpen(false)}>Saved Items</Link>
                      <Link role="menuitem" to="/guide-portal" onClick={() => setDropdownOpen(false)}>Guide Portal</Link>
                      {user.role === 'admin' && (
                        <Link role="menuitem" to="/admin" onClick={() => setDropdownOpen(false)}>Admin Console</Link>
                      )}
                      <hr className="user-menu__divider" />
                      <button role="menuitem" type="button" onClick={handleLogout}>Log out</button>
                    </div>
                  )}
                </div>
                <div className="app-nav__mobile-account">
                  <NavLink to="/dashboard" onClick={() => setMenuOpen(false)}>Dashboard</NavLink>
                  <NavLink to="/trips" onClick={() => setMenuOpen(false)}>My Trips</NavLink>
                  <NavLink to="/saved" onClick={() => setMenuOpen(false)}>Saved Items</NavLink>
                  <NavLink to="/guide-portal" onClick={() => setMenuOpen(false)}>Guide Portal</NavLink>
                  {user.role === 'admin' && (
                    <NavLink to="/admin" onClick={() => setMenuOpen(false)}>Admin Console</NavLink>
                  )}
                  <NavLink to="/profile" onClick={() => setMenuOpen(false)}>Profile</NavLink>
                  <button className="app-nav__logout" type="button" onClick={handleLogout}>Log out</button>
                </div>
              </>
            ) : (
              <div className="app-nav__guest">
                <NavLink className="app-nav__login" to="/login" onClick={() => setMenuOpen(false)}>Log in</NavLink>
                <NavLink className="bv-button bv-button--primary app-nav__cta" to="/register" onClick={() => setMenuOpen(false)}>
                  Get started
                </NavLink>
              </div>
            ))}
          </div>
        </nav>
      </div>
    </header>
  );
}
