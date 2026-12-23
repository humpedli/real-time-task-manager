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

  it.each([
    ['https://example.com', 'https', true, true],
    ['https://example.com', 'https', false, false],
    ['http://example.com', 'http', true, true],
    ['https://evil.example', 'https', true, false],
    ['https://example.com', undefined, true, false],
    ['https://example.com', 'invalid', true, false],
    ['https://example.com', 'https,http', true, false],
    ['http://example.com', undefined, false, true],
    ['http://example.com', undefined, true, false],
    ['http://example.com', 'https', true, false],
  ])(
    'checks origin %s with forwarded proto %s and trustProxy=%s (expected %s)',
    (origin, forwardedProto, trustProxy, expected) => {
      const headers = {
        origin,
        host: 'example.com',
        'x-forwarded-proto': forwardedProto,
      };

      expect(isSameOrigin({ headers, socket: new Socket() }, trustProxy)).toBe(
        expected,
      );
    },
  );
});
