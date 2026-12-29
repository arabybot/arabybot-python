/** "https://Shop.Example.com/cart" becomes "shop.example.com"; what is not a domain becomes "". Arabic names stay readable. */
export function clean(text: string): string {
	const name = String(text || '')
		.trim()
		.toLowerCase()
		.replace(/^[a-z][a-z0-9+.-]*:\/\//, '')
		.replace(/^[^@/]*@/, '')
		.split(/[/?#:]/)[0]
		.replace(/^\*\./, '')
		.replace(/\.$/, '')
	return ascii(name) ? name : ''
}

/** The same name the way registries know it: مثال.شبكة becomes xn--mgbh0fb.xn--ngbc5azd */
export function ascii(name: string): string {
	if (!name || /[\s,;<>"'()[\]{}|\\]/.test(name)) return ''
	let host: string
	try {
		host = new URL(`http://${name}`).hostname
	} catch {
		return ''
	}
	return /^([a-z0-9]([a-z0-9-]*[a-z0-9])?\.)+([a-z]{2,}|xn--[a-z0-9-]+)$/.test(host) ? host : ''
}

/** Every domain in a text with one or more of them, without repeats. */
export function list(text: string): string[] {
	const names = new Map<string, string>()
	for (const word of String(text || '').split(/[\s,;،؛]+/)) {
		const name = clean(word)
		if (name && !names.has(ascii(name))) names.set(ascii(name), name)
	}
	return [...names.values()]
}
