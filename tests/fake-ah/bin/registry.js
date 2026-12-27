const T = Date.now(), D = 86400000, A = { 'calm.com': 300, 'soon.com': 12, 'gone.com': -3, 'xn--mgbh0fb.xn--ngbc5azd': 90 };
export class Registries { async read(name) { const part = name.replace(/^www\./, ''); return part in A ? { state: A[part] < 0 ? 'expired' : 'ok', name: part, ends: T + A[part] * D, registrar: 'R' } : { state: 'silent', name: '', ends: 0, registrar: '' }; } }
