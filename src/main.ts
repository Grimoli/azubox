import './app.css';
import { mount } from 'svelte';
import App from './App.svelte';
import { anwenden } from './lib/theme.svelte';
import { dauerhaftSpeichern } from './lib/speicher';

anwenden();
void dauerhaftSpeichern();

mount(App, { target: document.getElementById('app')! });
