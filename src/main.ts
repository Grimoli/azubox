import './app.css';
import { mount } from 'svelte';
import App from './App.svelte';
import { anwenden } from './lib/theme.svelte';

anwenden();

mount(App, { target: document.getElementById('app')! });
