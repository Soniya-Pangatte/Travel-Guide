import { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import SectionHeading from '../components/common/SectionHeading';
import FormField from '../components/ui/FormField';
import Button from '../components/ui/Button';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';

function destinationFromLocation(location) {
  const from = location.state?.from;
  return from ? `${from.pathname || ''}${from.search || ''}${from.hash || ''}` : '/profile';
}

export default function Login() {
  const { login } = useAuth();
  const { notify } = useToast();
  const location = useLocation();
  const navigate = useNavigate();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  async function submit(event) {
    event.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      const signedInUser = await login({ email: email.trim().toLowerCase(), password });
      setPassword('');
      notify(`Welcome back, ${signedInUser.name || 'traveller'}.`, 'success');
      navigate(destinationFromLocation(location), { replace: true });
    } catch (requestError) {
      setError(requestError?.message || "We couldn't sign you in. Check your details and try again.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <>
      <SectionHeading
        eyebrow="Welcome back"
        title="Sign in to RoveIndia"
        description="Your journeys and saved places are waiting."
        level={1}
      />
      <form className="auth-form" onSubmit={submit}>
        <FormField
          label="Email address"
          type="email"
          name="email"
          autoComplete="email"
          required
          value={email}
          onChange={(event) => setEmail(event.target.value)}
        />
        <FormField
          label="Password"
          type="password"
          name="password"
          autoComplete="current-password"
          minLength={6}
          required
          value={password}
          onChange={(event) => setPassword(event.target.value)}
        />
        {error && <p className="auth-form__error" role="alert">{error}</p>}
        <Button type="submit" disabled={submitting}>
          {submitting ? 'Signing in…' : 'Sign in'}
        </Button>
      </form>
      <p className="auth-switch">New to RoveIndia? <Link to="/register">Create an account</Link></p>
    </>
  );
}
