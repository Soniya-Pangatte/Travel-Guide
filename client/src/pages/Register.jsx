import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import SectionHeading from '../components/common/SectionHeading';
import FormField from '../components/ui/FormField';
import Button from '../components/ui/Button';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';

export default function Register() {
  const { register } = useAuth();
  const { notify } = useToast();
  const navigate = useNavigate();
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  async function submit(event) {
    event.preventDefault();
    setError('');
    if (password !== confirmPassword) {
      setError('Passwords do not match.');
      return;
    }

    setSubmitting(true);
    try {
      await register({ name: name.trim(), email: email.trim().toLowerCase(), password });
      setPassword('');
      setConfirmPassword('');
      notify('Account created. Welcome to RoveIndia!', 'success');
      navigate('/profile', { replace: true });
    } catch (requestError) {
      setError(requestError?.message || "We couldn't create your account. Check your details and try again.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <>
      <SectionHeading
        eyebrow="Start exploring"
        title="Create your account"
        description="Keep your travel profile and future trips in one place."
        level={1}
      />
      <form className="auth-form" onSubmit={submit}>
        <FormField
          label="Full name"
          type="text"
          name="name"
          autoComplete="name"
          maxLength={100}
          required
          value={name}
          onChange={(event) => setName(event.target.value)}
        />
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
          autoComplete="new-password"
          minLength={6}
          maxLength={72}
          required
          value={password}
          onChange={(event) => setPassword(event.target.value)}
        />
        <FormField
          label="Confirm password"
          type="password"
          name="confirmPassword"
          autoComplete="new-password"
          minLength={6}
          maxLength={72}
          required
          value={confirmPassword}
          onChange={(event) => setConfirmPassword(event.target.value)}
        />
        {error && <p className="auth-form__error" role="alert">{error}</p>}
        <Button type="submit" disabled={submitting}>
          {submitting ? 'Creating account…' : 'Create account'}
        </Button>
      </form>
      <p className="auth-switch">Already have an account? <Link to="/login">Sign in</Link></p>
    </>
  );
}
