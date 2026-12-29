import type { Request } from 'express';
import { deviceOf, networkOf, visitorOf } from './visitor.js';

describe('visitorOf', () => {
  it('reads an IPv4 address inside IPv6, and limits the size of the browser name', () => {
    const request = { ip: '::ffff:203.0.113.7', get: () => 'x'.repeat(1000) };
    const visitor = visitorOf(request as unknown as Request);
    expect(visitor.ip).toBe('203.0.113.7');
    expect(visitor.userAgent).toHaveLength(400);
  });
});

describe('networkOf', () => {
  it.each([
    ['203.0.113.7', '203.0.113.7'],
    ['2001:db8:1:2:3:4:5:6', '2001:db8:1:2'],
    ['2001:0DB8:0001:0002::1', '2001:db8:1:2'],
    ['2001:db8::1', '2001:db8:0:0'],
    ['2001:db8:0:0:1::', '2001:db8:0:0'],
    ['::1', '0:0:0:0'],
  ])('puts %s in the network %s', (ip, network) => {
    expect(networkOf(ip)).toBe(network);
  });
});

describe('deviceOf', () => {
  const chrome = 'AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0.0.0 Safari/537.36';
  it.each([
    [`Mozilla/5.0 (Windows NT 10.0; Win64; x64) ${chrome}`, 'Chrome no Windows'],
    [`Mozilla/5.0 (Windows NT 10.0; Win64; x64) ${chrome} Edg/140.0.0.0`, 'Edge no Windows'],
    [`Mozilla/5.0 (Linux; Android 15) ${chrome}`, 'Chrome no Android'],
    [
      'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) Version/18.0 Mobile/15E148 Safari/604.1',
      'Safari no iPhone',
    ],
    ['Mozilla/5.0 (X11; Linux x86_64; rv:140.0) Gecko/20100101 Firefox/140.0', 'Firefox no Linux'],
    ['curl/8.0', 'Dispositivo desconhecido'],
    [null, 'Dispositivo desconhecido'],
  ])('describes %s', (userAgent, device) => {
    expect(deviceOf(userAgent)).toBe(device);
  });
});
