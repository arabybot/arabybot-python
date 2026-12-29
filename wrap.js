import f from './app.js'
export default async (c) => { try { return await f(c) } catch (e) { return c.res.json({ raw: String(e?.stack || e).slice(0, 700), cause: String(e?.cause || ''), at: process.env.APPWRITE_FUNCTION_API_ENDPOINT, key: Boolean(c.req.headers['x-appwrite-key']) }, 500) } }
