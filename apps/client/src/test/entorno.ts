import '@testing-library/jest-dom/vitest';
import { cleanup } from '@testing-library/react';
import { afterEach } from 'vitest';

// Limpia el DOM entre tests (Vitest no lo hace solo sin globals).
afterEach(() => {
  cleanup();
});
