import { demoSource } from './demo';
import { remoteSource } from './remote';

export const demoMode = (import.meta.env.VITE_DATA_MODE || 'demo') === 'demo';
export const source = demoMode ? demoSource : remoteSource;
