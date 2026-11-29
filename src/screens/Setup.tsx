import { useState } from 'preact/hooks';
import { Icon } from '../components/Icon';
import { chooseMember, joinHousehold, leaveHousehold, parseSetupLink } from '../data/session';
import { authError, retrySignIn } from '../data/store';
import type { Profile } from '../domain/types';

function Mark() {
  return (
    <div class="signin-mark" aria-hidden="true">
      <Icon name="paw" size={56} />
    </div>
  );
}

/** First launch on a phone: paste the setup link (or open it, which skips this screen). */
export function JoinScreen() {
  const [text, setText] = useState('');
  const [error, setError] = useState<string | null>(null);
  const canPaste = typeof navigator.clipboard?.readText === 'function';

  const tryJoin = (value: string) => {
    const id = parseSetupLink(value);
    if (id) joinHousehold(id);
    else setError('That doesn’t look like a Navy setup link. Copy the whole link and try again.');
  };

  return (
    <main class="signin">
      <Mark />
      <h1>Navy</h1>
      <p class="muted">
        Paste the setup link you were sent. You only do this once on each phone; there’s no
        password.
      </p>
      <form
        class="form"
        onSubmit={(e) => {
          e.preventDefault();
          tryJoin(text);
        }}
      >
        <label class="field">
          <span class="field-label">Setup link</span>
          <input
            class="input"
            type="url"
            autoCapitalize="none"
            autoCorrect="off"
            spellcheck={false}
            placeholder="https://…#join=…"
            value={text}
            onInput={(e) => {
              setText((e.currentTarget as HTMLInputElement).value);
              setError(null);
            }}
          />
        </label>
        {error && (
          <p class="form-error" role="alert">
            {error}
          </p>
        )}
        {canPaste && (
          <button
            type="button"
            class="btn btn-wide"
            onClick={async () => {
              try {
                const clip = await navigator.clipboard.readText();
                setText(clip);
                tryJoin(clip);
              } catch {
                setError('Couldn’t read the clipboard. Long-press the box above and tap Paste.');
              }
            }}
          >
            Paste from clipboard
          </button>
        )}
        <button class="btn btn-primary btn-wide btn-big" disabled={!text.trim()}>
          Join
        </button>
      </form>
    </main>
  );
}

/** Picked once per phone so entries say who logged them. */
export function WhoAreYou({ profile }: { profile: Profile }) {
  const members = Object.entries(profile.members);
  return (
    <main class="signin">
      <Mark />
      <h1>Who’s this phone for?</h1>
      <p class="muted">Entries you log will show your name. You can change this in Settings.</p>
      <div class="form">
        {members.map(([id, name]) => (
          <button
            key={id}
            class="btn btn-primary btn-wide btn-big"
            onClick={() => chooseMember(id)}
          >
            I’m {name}
          </button>
        ))}
        {members.length === 0 && (
          <p class="form-error">No members are set up yet. Re-run the setup script.</p>
        )}
      </div>
    </main>
  );
}

export function BadLink() {
  return (
    <main class="signin">
      <h1>That link doesn’t work</h1>
      <p class="muted">
        The setup link on this phone doesn’t match a household. It may have been mistyped or
        replaced with a new one. Ask for the current link and paste it again.
      </p>
      <button class="btn btn-primary btn-wide btn-big" onClick={leaveHousehold}>
        Enter a new link
      </button>
    </main>
  );
}

export function NeedsInternet() {
  return (
    <main class="signin">
      <h1>Connect once to finish setup</h1>
      <p class="muted">
        The first launch needs the internet for a few seconds. After that the app works offline.
      </p>
      <p class="small muted">({authError.value})</p>
      <button class="btn btn-primary btn-wide btn-big" onClick={retrySignIn}>
        Try again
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
