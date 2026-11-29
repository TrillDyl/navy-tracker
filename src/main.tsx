import { render } from 'preact';
import { App } from './app';
import { initStore } from './data/store';
import './styles/app.css';

initStore();
render(<App />, document.getElementById('app') as HTMLElement);
