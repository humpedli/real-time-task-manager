import { Socket } from 'node:net';
import { describe, expect, it } from 'vitest';
import { isSameOrigin } from './is-same-origin';

describe('isSameOrigin', () => {
  it.each([
    { origin: undefined, expected: true },
    { origin: 'http://localhost:8080', expected: true },
    { origin: 'https://localhost:8080', expected: false },
    { origin: 'http://localhost:9999', expected: false },
    { origin: 'https://evil.example', expected: false },
    { origin: 'null', expected: false },
  ])('returns $expected for origin $origin', ({ origin, expected }) => {
    const headers = { origin, host: 'localhost:8080' };

    expect(isSameOrigin({ headers, socket: new Socket() })).toBe(expected);
  });
});
