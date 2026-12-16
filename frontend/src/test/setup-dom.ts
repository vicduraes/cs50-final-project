/**
 * Import this FIRST in every component test (`import '@/test/setup-dom';`).
 * It adds the jest-dom matchers (toBeInTheDocument, toHaveAccessibleName, ...) and
 * unmounts what a test rendered, so tests cannot leak into each other.
 */
import '@testing-library/jest-dom/vitest';
import { cleanup } from '@testing-library/react';
import { afterEach } from 'vitest';

afterEach(() => {
  cleanup();
  document.body.style.overflow = '';
});
