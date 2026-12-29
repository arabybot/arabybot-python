import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { mkdtempSync, readFileSync, rmSync } from 'node:fs'
import { createServer as plain } from 'node:net'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { test } from 'node:test'
import { createServer } from 'node:tls'

// @ts-ignore: built by "yarn build"
const { Registries, day, text } = await import('../dist/registry.js')
// @ts-ignore
const { certificate } = await import('../dist/certificate.js')

const LIST = 'https://data.iana.org/rdap/dns.json'
const services = [
	[['com', 'net'], ['https://rdap.example/com/v1/']],
	[['uk'], ['https://rdap.example/uk/']],
]
const domain = (ends: string, status: string[] = []): any => ({
	objectClassName: 'domain',
	status,
	events: [{ eventAction: 'expiration', eventDate: ends }],
	entities: [{ roles: ['registrar'], vcardArray: ['vcard', [['fn', {}, 'text', 'Example Registrar']]] }],
})

function registries(pages: Record<string, any>, whois: Record<string, string | null> = {}, inUse = false): any {
	const asked: string[] = []
	const all: Record<string, any> = { [LIST]: { services }, ...pages }
	const made = new Registries(
		async (url: string) => {
			asked.push(url)
			const page = all[url]
			return typeof page === 'number' ? { status: page, data: null } : { status: page ? 200 : 404, data: page ?? null }
		},
		async (server: string, question: string) => whois[`${server} ${question}`] ?? null,
		async () => inUse,
	)
	return Object.assign(made, { asked })
}

test('a domain over RDAP', async () => {
	const r = registries({ 'https://rdap.example/com/v1/domain/example.com': domain('2099-08-13T04:00:00Z') })
	const found = await r.read('www.example.com')
	assert.deepEqual(found, {
		state: 'ok',
		name: 'example.com',
		ends: Date.UTC(2099, 7, 13, 4),
		registrar: 'Example Registrar',
	})
	await r.read('example.net')
	assert.equal(r.asked.filter((url: string) => url === LIST).length, 1, 'the list of registries is fetched once')
})

test('endings of two parts', async () => {
	const r = registries({ 'https://rdap.example/uk/domain/example.co.uk': domain('2099-01-01T00:00:00Z') })
	assert.equal((await r.read('shop.example.co.uk')).name, 'example.co.uk')
})

test('states', async () => {
	const at = 'https://rdap.example/com/v1/domain/a.com'
	assert.equal((await registries({ [at]: domain('2099-01-01', ['client hold']) }).read('a.com')).state, 'hold')
	assert.equal((await registries({ [at]: domain('2020-01-01') }).read('a.com')).state, 'expired')
	assert.equal(
		(await registries({ [at]: domain('2020-01-01', ['pending delete', 'redemption period']) }).read('a.com')).state,
		'deleted',
	)
	assert.equal((await registries({ [at]: 503 }).read('a.com')).state, 'silent')
	assert.equal((await registries({ [LIST]: 500 }).read('a.com')).state, 'silent')
	assert.equal((await registries({}).read('a.com')).state, 'free')
	assert.equal(
		(await registries({}, {}, true).read('a.com')).state,
		'none',
		'it has name servers, so it belongs to somebody',
	)
	assert.equal((await registries({}).read('a.nosuchending')).state, 'free')
})

test('a country without RDAP', async () => {
	const r = registries(
		{},
		{
			'whois.iana.org zz': 'domain: ZZ\nwhois:        whois.nic.zz\n',
			'whois.nic.zz example.com.zz': 'Domain Name: example.com.zz\nRegistrar: Local Names\nExpiry Date: 01-Mar-2099\n',
		},
	)
	assert.deepEqual(await r.read('www.example.com.zz'), {
		state: 'ok',
		name: 'example.com.zz',
		ends: Date.UTC(2099, 2, 1),
		registrar: 'Local Names',
	})
})

test('dates the way registries write them', () => {
	const want = Date.UTC(2027, 2, 1)
	for (const one of [
		'2027-03-01T10:00:00Z',
		'2027.03.01',
		'2027/03/01',
		'20270301',
		'2027-Mar-01',
		'01-Mar-2027',
		'1 March 2027',
		'Mon, Mar 1 2027',
		'01.03.2027',
	])
		assert.equal(day(one), want, one)
	assert.equal(day('03/01/2027'), 0, 'a day or a month? better no date than a wrong one')
	assert.equal(day('01-03-2027', true), want)
	assert.equal(day('soon'), 0)
	assert.equal(text('No match for "X.ZZ".').state, 'free')
})

test('certificates', async (t) => {
	const folder = mkdtempSync(join(tmpdir(), 'cert-'))
	t.after(() => rmSync(folder, { recursive: true }))
	const [key, cert] = [join(folder, 'key.pem'), join(folder, 'cert.pem')]
	execFileSync(
		'openssl',
		[
			'req',
			'-x509',
			'-newkey',
			'rsa:2048',
			'-nodes',
			'-days',
			'20',
			'-subj',
			'/CN=localhost/O=Test',
			'-keyout',
			key,
			'-out',
			cert,
		],
		{ stdio: 'ignore' },
	)
	const server = createServer({ key: readFileSync(key), cert: readFileSync(cert) }, (line) =>
		line.on('error', () => {}),
	)
	server.on('tlsClientError', () => {})
	const quiet = plain((line) => line.destroy())
	const port = await new Promise((done) => server.listen(0, '127.0.0.1', () => done((server.address() as any).port)))
	const other = await new Promise((done) => quiet.listen(0, '127.0.0.1', () => done((quiet.address() as any).port)))
	t.after(() => {
		server.close()
		quiet.close()
	})
	const found = await certificate('localhost', port)
	assert.deepEqual([found.state, found.issuer], ['untrusted', 'Test'])
	assert.ok(Math.abs(found.ends - Date.now() - 20 * 86_400_000) < 120_000)
	assert.equal((await certificate('localhost', other)).state, 'silent')
})
