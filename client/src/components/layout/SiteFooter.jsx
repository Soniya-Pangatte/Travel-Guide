import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { getHealth } from '../../services/api';

export default function SiteFooter() {
  const [apiStatus, setApiStatus] = useState('checking');

  useEffect(() => {
    getHealth()
      .then((health) => setApiStatus(health.status === 'ok' ? 'online' : 'offline'))
      .catch(() => setApiStatus('offline'));
  }, []);

  return (
    <footer className="site-footer">
      <div className="bv-container site-footer__grid">
        <div className="site-footer__brand">
          <Link className="brand-mark" to="/">RoveIndia</Link>
          <p>Thoughtful journeys, regional stays, and intelligent trip planning rooted across India.</p>
        </div>
        <div className="site-footer__column">
          <h3>Discover</h3>
          <ul>
            <li><Link to="/explore">Explore Places</Link></li>
            <li><Link to="/states">Indian Destinations</Link></li>
            <li><Link to="/hotels">Featured Hotels</Link></li>
            <li><Link to="/guides">Local Guides</Link></li>
          </ul>
        </div>
        <div className="site-footer__column">
          <h3>Plan &amp; Tools</h3>
          <ul>
            <li><Link to="/planner">AI Trip Planner</Link></li>
            <li><Link to="/assistant">AI Travel Assistant</Link></li>
            <li><Link to="/trips">My Trips</Link></li>
            <li><Link to="/saved">Saved Items</Link></li>
          </ul>
        </div>
        <div className="site-footer__column">
          <h3>Account</h3>
          <ul>
            <li><Link to="/profile">Traveler Profile</Link></li>
            <li><Link to="/dashboard">Dashboard</Link></li>
            <li><Link to="/login">Sign in</Link></li>
            <li><Link to="/register">Create account</Link></li>
          </ul>
        </div>
      </div>

      <div className="bv-container site-footer__bottom">
        <span>RoveIndia AI — Crafted for curious travelers across India.</span>
        <span className={`service-status service-status--${apiStatus}`}>
          <span className="service-status__dot" aria-hidden="true" />
          {apiStatus === 'checking' ? 'Checking travel services' : `Travel services ${apiStatus}`}
        </span>
      </div>
    </footer>
  );
}
