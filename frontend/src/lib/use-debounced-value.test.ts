// @vitest-environment jsdom
import '@/test/setup-dom';
import { act, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { useDebouncedValue } from '@/lib/use-debounced-value';

beforeEach(() => vi.useFakeTimers());
afterEach(() => vi.useRealTimers());

const advance = (ms: number) => act(() => void vi.advanceTimersByTime(ms));

describe('useDebouncedValue', () => {
  it('returns the first value immediately', () => {
    const { result } = renderHook(() => useDebouncedValue('first'));
    expect(result.current).toBe('first');
  });

  it('waits 300 ms by default before showing a new value', () => {
    const { result, rerender } = renderHook(({ value }) => useDebouncedValue(value), {
      initialProps: { value: 'a' },
    });

    rerender({ value: 'b' });
    advance(299);
    expect(result.current).toBe('a');
    advance(1);
    expect(result.current).toBe('b');
  });

  it('restarts the wait on every change and only emits the last value', () => {
    const { result, rerender } = renderHook(({ value }) => useDebouncedValue(value, 300), {
      initialProps: { value: 'd' },
    });

    for (const typed of ['du', 'dun', 'dune']) {
      rerender({ value: typed });
      advance(200); // always shorter than the delay: the timer keeps restarting
      expect(result.current).toBe('d');
    }
    advance(100);
    expect(result.current).toBe('dune');
  });

  it('honours a custom delay', () => {
    const { result, rerender } = renderHook(({ value }) => useDebouncedValue(value, 1000), {
      initialProps: { value: 'a' },
    });
    rerender({ value: 'b' });
    advance(999);
    expect(result.current).toBe('a');
    advance(1);
    expect(result.current).toBe('b');
  });

  it('leaves no timer running after unmount', () => {
    const { rerender, unmount } = renderHook(({ value }) => useDebouncedValue(value), {
      initialProps: { value: 'a' },
    });
    rerender({ value: 'b' });
    expect(vi.getTimerCount()).toBe(1);
    unmount();
    expect(vi.getTimerCount()).toBe(0);
  });
});
