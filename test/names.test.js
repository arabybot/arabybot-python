import assert from 'node:assert/strict';
import { test } from 'node:test';
import { domainToASCII } from 'node:url';
import { namesIn, toAscii } from '../src/names.js';

const shown = (...given) => namesIn(...given).map(name => name.shown);

test('finds the names in a text', () => {
  assert.deepEqual(shown('example.com'), ['example.com']);
  assert.deepEqual(shown('Renew https://Example.com/shop, then www.example.org.'), ['example.com', 'www.example.org']);
  assert.deepEqual(shown('a.com\nb.net;c.org\r\n\r\n a.com'), ['a.com', 'b.net', 'c.org']);
  assert.deepEqual(shown('https://example.com/index.html, or example.com/old.php'), ['example.com']);
});

test('leaves out what is not a domain name', () => {
  for (const text of ['', '   ', 'undefined', 'me@example.com', '1.2.60', '192.0.2.1', 'example', '-a.com-', 'a..b']) assert.deepEqual(shown(text), [], text);
  for (const value of [null, undefined, 5, true, {}, []]) assert.deepEqual(shown(value), []);
});

test('reads lists, and the items of a collection by their field', () => {
  assert.deepEqual(shown(['a.com', 'b.com', 'a.com']), ['a.com', 'b.com']);
  const items = [{ id: 1, domain: 'a.com', notes: 'see c.com' }, { id: 2, domain: null }, { id: 3, domain: 'https://b.com/' }];
  assert.deepEqual(namesIn(items), [{ shown: 'a.com', ascii: 'a.com', id: 1 }, { shown: 'b.com', ascii: 'b.com', id: 3 }]);
  assert.deepEqual(shown([{ id: 1, website: 'a.com' }], 'website'), ['a.com']);
  assert.deepEqual(shown([{ id: 1, website: 'a.com' }]), []);
});

test('turns other alphabets into the form registries know', () => {
  const names = ['مثال', 'موقع', 'السعودية', 'مصر', 'bücher', 'münchen-ost', '例え', 'пример', 'παράδειγμα', 'تجربة-123', 'a日本b', '𐌰𐌱'];
  for (const name of names) assert.equal(toAscii(name), domainToASCII(name), name);
  assert.deepEqual(namesIn('مثال.السعودية و EXAMPLE.شبكة'), [
    { shown: 'مثال.السعودية', ascii: 'xn--mgbh0fb.xn--mgberp4a5d4ar' },
    { shown: 'example.شبكة', ascii: 'example.xn--ngbc5azd' },
  ]);
});
