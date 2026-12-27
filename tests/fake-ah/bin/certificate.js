export const certificate = async host => host === 'badname.com' ? { state: 'name', ends: Date.now() + 9e9, issuer: 'X' } : { state: 'ok', ends: Date.now() + 60 * 86400000, issuer: 'X' };
