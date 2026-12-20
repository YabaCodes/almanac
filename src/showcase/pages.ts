import { Header, Today } from './Today';
import { Habits } from './Habits';
import { Goals } from './Goals';
import { Atlas } from './Atlas';
import { Year } from './Year';
import './font.css';
import './showcase.css';
import './pages.css';
export const layout = { Header, Today, pages: { habits: Habits, goals: Goals, atlas: Atlas, year: Year } };
