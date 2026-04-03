import { useState } from 'react';
import { useRouter } from 'next/router';
import { redirectIfAuthenticated } from '@/lib/auth';

export default function LoginPage() {
  const router = useRouter();
  const [mode, setMode] = useState('login');
  const [formState, setFormState] = useState({
    name: '',
    email: '',
    password: ''
  });
  const [errorMessage, setErrorMessage] = useState('');
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(event) {
    event.preventDefault();
    setSubmitting(true);
    setErrorMessage('');

    try {
      const endpoint = mode === 'login' ? '/api/auth/login' : '/api/auth/signup';
      const response = await fetch(endpoint, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify(formState)
      });
      const data = await response.json();

      if (!response.ok) {
        setErrorMessage(data.message || 'Could not continue.');
        return;
      }

      router.push('/');
    } catch (error) {
      setErrorMessage(error.message || 'Could not continue.');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="min-h-screen bg-white px-4 py-8">
      <div className="mx-auto max-w-md overflow-hidden rounded-[2rem] bg-white shadow-card">
        <div className="bg-gradient-to-r from-scoreboard-900 via-scoreboard-800 to-accent px-6 py-8 text-white">
          <p className="text-xs uppercase tracking-[0.4em] text-pitch-100">Hamro Cricket Score</p>
          <h1 className="mt-3 text-3xl font-semibold">Hamro Cricket Score</h1>
          <p className="mt-3 text-sm text-pitch-100">
            Every user gets a separate private workspace for teams, players, and matches.
          </p>
        </div>

        <div className="px-6 py-6">
          <div className="grid grid-cols-2 gap-2 rounded-2xl bg-pitch-50 p-2">
            <button
              className={
                'rounded-2xl px-4 py-3 text-sm font-semibold ' +
                (mode === 'login' ? 'bg-gradient-to-r from-scoreboard-900 to-accent text-white' : 'text-scoreboard-900')
              }
              type="button"
              onClick={function onClick() {
                setMode('login');
                setErrorMessage('');
              }}
            >
              Login
            </button>
            <button
              className={
                'rounded-2xl px-4 py-3 text-sm font-semibold ' +
                (mode === 'signup' ? 'bg-gradient-to-r from-scoreboard-900 to-accent text-white' : 'text-scoreboard-900')
              }
              type="button"
              onClick={function onClick() {
                setMode('signup');
                setErrorMessage('');
              }}
            >
              Sign Up
            </button>
          </div>

          <form className="mt-6 space-y-4" onSubmit={handleSubmit}>
            {mode === 'signup' ? (
              <input
                className="w-full rounded-2xl border border-pitch-100 px-4 py-3"
                placeholder="Your name"
                value={formState.name}
                onChange={function onChange(event) {
                  setFormState({
                    ...formState,
                    name: event.target.value
                  });
                }}
                required
              />
            ) : null}
            <input
              className="w-full rounded-2xl border border-pitch-100 px-4 py-3"
              placeholder="Email"
              type="email"
              value={formState.email}
              onChange={function onChange(event) {
                setFormState({
                  ...formState,
                  email: event.target.value
                });
              }}
              required
            />
            <input
              className="w-full rounded-2xl border border-pitch-100 px-4 py-3"
              placeholder="Password"
              type="password"
              value={formState.password}
              onChange={function onChange(event) {
                setFormState({
                  ...formState,
                  password: event.target.value
                });
              }}
              required
            />
            {errorMessage ? <p className="text-sm text-red-600">{errorMessage}</p> : null}
            <button
              className="w-full rounded-2xl bg-gradient-to-r from-scoreboard-900 to-accent px-5 py-3 font-semibold text-white disabled:cursor-not-allowed disabled:opacity-60"
              type="submit"
              disabled={submitting}
            >
              {submitting ? 'Please wait...' : mode === 'login' ? 'Login' : 'Create Account'}
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}

export async function getServerSideProps(context) {
  const redirect = await redirectIfAuthenticated(context);

  if (redirect) {
    return redirect;
  }

  return {
    props: {}
  };
}
