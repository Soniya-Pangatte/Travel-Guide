import { Link } from 'react-router-dom';
import Container from '../common/Container';
import { heroImage } from '../../utils/destinationImages';

export default function AuthLayout({ children }) {
  return (
    <div className="auth-page">
      <Container className="auth-layout">
        <section className="auth-story" aria-label="RoveIndia">
          <img className="auth-story__image" src={heroImage} alt="" />
          <span className="auth-story__shade" aria-hidden="true" />
          <Link className="auth-story__brand" to="/">RoveIndia</Link>
          <div>
            <p className="auth-story__eyebrow">Journeys begin with a hello</p>
            <p className="auth-story__line">Take the long way.<br />Find your India.</p>
          </div>
          <span className="auth-story__credit">Explore more, travel closer.</span>
        </section>
        <section className="auth-panel" aria-label="Account access">
          {children}
        </section>
      </Container>
    </div>
  );
}