import { useEffect, useState } from 'preact/hooks';
import { Skeleton, TabBar, ToastHost } from './components/Chrome';
import { SheetHost } from './components/sheets';
import { authReady, loadError, loadState, user } from './data/store';
import { closeSheet } from './data/ui';
import { isConfigured } from './firebase';
import { History } from './screens/History';
import { Milestones } from './screens/Milestones';
import { Settings } from './screens/Settings';
import { NotConfigured, NotMember, SignIn } from './screens/SignIn';
import { Today } from './screens/Today';
import { Training } from './screens/Training';

const ROUTES = ['today', 'history', 'training', 'milestones', 'settings'] as const;
type Route = (typeof ROUTES)[number];

function readRoute(): Route {
  const r = location.hash.replace(/^#\/?/, '') as Route;
  return ROUTES.includes(r) ? r : 'today';
}

/** Hash routing keeps every screen inside the GitHub Pages subpath (no 404s on reload). */
function useRoute(): Route {
  const [route, setRoute] = useState(readRoute);
  useEffect(() => {
    const onHash = () => {
      setRoute(readRoute());
      closeSheet();
      window.scrollTo(0, 0);
    };
    addEventListener('hashchange', onHash);
    return () => removeEventListener('hashchange', onHash);
  }, []);
  return route;
}

export function App() {
  const route = useRoute();
  if (!isConfigured) return <NotConfigured />;
  if (!authReady.value) return <Skeleton lines={6} />;
  if (!user.value) return <SignIn />;
  if (loadState.value === 'not_member') return <NotMember />;

  let screen;
  if (loadState.value === 'loading' || loadState.value === 'idle') {
    screen = (
      <main class="screen">
        <Skeleton lines={6} />
      </main>
    );
  } else if (loadState.value === 'error') {
    screen = (
      <main class="screen">
        <div class="card">
          <h2 class="card-title">Something went wrong</h2>
          <p class="muted">{loadError.value}</p>
          <button class="btn" onClick={() => location.reload()}>
            Reload
          </button>
        </div>
      </main>
    );
  } else {
    screen =
      route === 'history' ? (
        <History />
      ) : route === 'training' ? (
        <Training />
      ) : route === 'milestones' ? (
        <Milestones />
      ) : route === 'settings' ? (
        <Settings />
      ) : (
        <Today />
      );
  }

  return (
    <div class="app">
      {screen}
      <TabBar current={route} />
      <ToastHost />
      <SheetHost />
    </div>
  );
}
