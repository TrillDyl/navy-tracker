import { signInWithEmailAndPassword, signOut } from 'firebase/auth';
import { useState } from 'preact/hooks';
import { Icon } from '../components/Icon';
import { auth } from '../firebase';

const MESSAGES: Record<string, string> = {
  'auth/invalid-credential': 'That email and password don’t match.',
  'auth/invalid-email': 'That doesn’t look like an email address.',
  'auth/too-many-requests': 'Too many tries. Wait a minute and try again.',
  'auth/network-request-failed': 'No connection. Sign-in needs the internet once.',
  'auth/user-disabled': 'This account is disabled.',
};

/** Email + password only. There's no sign-up: accounts are created in the Firebase console. */
export function SignIn() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  return (
    <main class="signin">
      <div class="signin-mark" aria-hidden="true">
        <Icon name="paw" size={56} />
      </div>
      <h1>Navy</h1>
      <p class="muted">Sign in once; you'll stay signed in on this phone.</p>
      <form
        class="form"
        onSubmit={async (e) => {
          e.preventDefault();
          setBusy(true);
          setError(null);
          try {
            await signInWithEmailAndPassword(auth, email.trim(), password);
          } catch (err) {
            const code = (err as { code?: string }).code ?? '';
            setError(MESSAGES[code] ?? `Couldn't sign in (${code || 'unknown error'}).`);
          } finally {
            setBusy(false);
          }
        }}
      >
        <label class="field">
          <span class="field-label">Email</span>
          <input
            class="input"
            type="email"
            autoComplete="username"
            autoCapitalize="none"
            required
            value={email}
            onInput={(e) => setEmail((e.currentTarget as HTMLInputElement).value)}
          />
        </label>
        <label class="field">
          <span class="field-label">Password</span>
          <input
            class="input"
            type="password"
            autoComplete="current-password"
            required
            value={password}
            onInput={(e) => setPassword((e.currentTarget as HTMLInputElement).value)}
          />
        </label>
        {error && (
          <p class="form-error" role="alert">
            {error}
          </p>
        )}
        <button class="btn btn-primary btn-wide btn-big" disabled={busy}>
          {busy ? 'Signing in…' : 'Sign in'}
        </button>
      </form>
    </main>
  );
}

export function NotMember() {
  return (
    <main class="signin">
      <h1>Not set up yet</h1>
      <p class="muted">
        This account isn't part of Navy's household yet. Whoever set up the app can add your UID
        with the setup script.
      </p>
      <p class="small muted">UID: {auth.currentUser?.uid}</p>
      <button class="btn" onClick={() => signOut(auth)}>
        Sign out
      </button>
    </main>
  );
}

export function NotConfigured() {
  return (
    <main class="signin">
      <h1>Almost there</h1>
      <p class="muted">
        The Firebase config hasn't been added yet. Follow step 1 in SETUP.md, then redeploy.
      </p>
    </main>
  );
}
