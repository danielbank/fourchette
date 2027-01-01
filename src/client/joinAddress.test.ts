import { describe, expect, it } from 'vitest';
import { joinAddress } from './joinAddress.ts';

const server = { lanHosts: ['192.168.1.20'], port: 3000 };

describe('The address to share', () => {
  it('swaps localhost for the network address, keeping the page port', () => {
    expect(joinAddress({ protocol: 'http:', hostname: 'localhost', port: '5173' }, server)).toBe(
      'http://192.168.1.20:5173',
    );
  });

  it('keeps an address that other devices can already reach', () => {
    expect(joinAddress({ protocol: 'https:', hostname: 'game.example', port: '' }, server)).toBe(
      'https://game.example',
    );
  });

  it('falls back to the page address when the machine has no network address', () => {
    expect(
      joinAddress(
        { protocol: 'http:', hostname: 'localhost', port: '3000' },
        { ...server, lanHosts: [] },
      ),
    ).toBe('http://localhost:3000');
  });
});
