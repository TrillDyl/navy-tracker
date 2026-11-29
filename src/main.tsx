import { render } from 'preact';
import { App } from './app';
import { consumeJoinHash } from './data/session';
import { initStore } from './data/store';
import './styles/app.css';

consumeJoinHash();
initStore();
render(<App />, document.getElementById('app') as HTMLElement);
