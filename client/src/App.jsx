import { Link, Navigate, Outlet, Route, Routes, useLocation } from 'react-router-dom';
import SiteHeader from './components/layout/SiteHeader';
import SiteFooter from './components/layout/SiteFooter';
import AuthLayout from './components/auth/AuthLayout';
import Container from './components/common/Container';
import SectionHeading from './components/common/SectionHeading';
import { useAuth } from './context/AuthContext';
import Explore from './pages/Explore';
import Login from './pages/Login';
import Register from './pages/Register';
import Profile from './pages/Profile';
import Home from './pages/Home';
import GuideDetail from './pages/GuideDetail';
import Guides from './pages/Guides';
import HotelDetail from './pages/HotelDetail';
import Hotels from './pages/Hotels';
import PlaceDetail from './pages/PlaceDetail';
import Planner from './pages/Planner';
import States from './pages/States';
import StateDetail from './pages/StateDetail';
import Assistant from './pages/Assistant';
import Trips from './pages/Trips';
import TripDetail from './pages/TripDetail';
import SharedTrip from './pages/SharedTrip';
import Saved from './pages/Saved';
import GuidePortal from './pages/GuidePortal';
import AdminDashboard from './pages/AdminDashboard';

function RequireAuth() {
  const { user, loading } = useAuth();
  const location = useLocation();

  if (loading) return <div className="auth-route-loading" role="status">Checking your session…</div>;
  if (!user) return <Navigate to="/login" state={{ from: location }} replace />;
  return <Outlet />;
}

function RequireAdmin() {
  const { user, loading } = useAuth();
  const location = useLocation();

  if (loading) return <div className="auth-route-loading" role="status">Checking administrator permissions…</div>;
  if (!user) return <Navigate to="/login" state={{ from: location }} replace />;
  if (user.role !== 'admin') return <Navigate to="/trips" replace />;
  return <Outlet />;
}

function GuestOnly() {
  const { user, loading } = useAuth();
  if (loading) return <div className="auth-route-loading" role="status">Checking your session…</div>;
  return user ? <Navigate to="/profile" replace /> : <Outlet />;
}

function RoutePlaceholder() {
  return (
    <Container className="route-placeholder">
      <SectionHeading
        eyebrow="Still being mapped"
        title="This part of the journey is not available yet"
        description="This destination is not part of the current frontend. You can continue exploring India from the home page."
      />
      <Link className="bv-button bv-button--primary" to="/">Return to RoveIndia</Link>
    </Container>
  );
}

function App() {
  const location = useLocation();

  return (
    <div className="app-shell">
      <SiteHeader />
      <main className="app-main" key={location.pathname}>
        <div className="bv-page-enter">
          <Routes>
            <Route path="/" element={<Home />} />
            <Route path="/explore" element={<Explore />} />
            <Route path="/places" element={<Explore />} />
            <Route path="/states" element={<Container className="states-page-container"><States /></Container>} />
            <Route path="/states/:slug" element={<StateDetail />} />
            <Route path="/places/:id" element={<PlaceDetail />} />
            <Route path="/planner" element={<Planner />} />
            <Route path="/assistant" element={<Assistant />} />
            <Route path="/hotels" element={<Hotels />} />
            <Route path="/hotels/:id" element={<HotelDetail />} />
            <Route path="/guides" element={<Guides />} />
            <Route path="/guides/:id" element={<GuideDetail />} />
            <Route path="/shared/:slug" element={<SharedTrip />} />
            <Route element={<GuestOnly />}>
              <Route path="/login" element={<AuthLayout><Login /></AuthLayout>} />
              <Route path="/register" element={<AuthLayout><Register /></AuthLayout>} />
            </Route>
            <Route element={<RequireAuth />}>
              <Route path="/profile" element={<Profile />} />
              <Route path="/trips" element={<Trips />} />
              <Route path="/trips/:id" element={<TripDetail />} />
              <Route path="/dashboard" element={<Trips />} />
              <Route path="/my-trips" element={<Trips />} />
              <Route path="/saved" element={<Saved />} />
              <Route path="/guide-portal" element={<GuidePortal />} />
            </Route>
            <Route element={<RequireAdmin />}>
              <Route path="/admin" element={<AdminDashboard />} />
            </Route>
            <Route path="*" element={<RoutePlaceholder />} />
          </Routes>
        </div>
      </main>
      <SiteFooter />
    </div>
  );
}

export default App;
