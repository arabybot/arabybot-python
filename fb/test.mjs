import { initializeApp } from 'firebase/app'
import { getAuth, connectAuthEmulator, signInWithCustomToken, signOut } from 'firebase/auth'
import { getFunctions, connectFunctionsEmulator, httpsCallable } from 'firebase/functions'
import { getFirestore, connectFirestoreEmulator, getDoc, doc } from 'firebase/firestore'
const app = initializeApp({ projectId: 'demo-otp', apiKey: 'demo' }), auth = getAuth(app), fn = getFunctions(app), db = getFirestore(app)
connectAuthEmulator(auth, 'http://127.0.0.1:9099', { disableWarnings: true }); connectFunctionsEmulator(fn, '127.0.0.1', 5001); connectFirestoreEmulator(db, '127.0.0.1', 8080)
const say = (n, ok, x) => { console.log(ok ? 'ok  ' : 'FAIL', n, ok ? '' : JSON.stringify(x)?.slice(0, 500)); if (!ok) process.exitCode = 1 }
const go = async (name, data) => { try { return (await httpsCallable(fn, name)(data)).data } catch (e) { return { code: e.code, message: e.message } } }
const phone = '201001234567'
let r = await go('sendWhatsAppCode', { phone }); say('code asked', r.sent === true, r)
r = await go('checkWhatsAppCode', { phone, code: '111111' }); say('wrong code refused', r.code === 'functions/permission-denied', r)
r = await go('checkWhatsAppCode', { phone: '201009999999', code: '482913' }); say('other number refused', r.code === 'functions/permission-denied', r)
r = await go('checkWhatsAppCode', { phone, code: '482913' }); say('right code answers a token', !!r.token, r)
let u = (await signInWithCustomToken(auth, r.token)).user; say('signed in, with the number', u.phoneNumber === '+' + phone, u); const id = u.uid; await signOut(auth)
r = await go('checkWhatsAppCode', { phone, code: '482913' }); say('same code twice refused', !!r.message, r)
await go('sendWhatsAppCode', { phone }); r = await getDoc(doc(db, 'whatsappCodes', phone)).then(() => 'READ', (e) => e.code); say('the request ids are closed to visitors', r === 'permission-denied', r)
r = await go('checkWhatsAppCode', { phone, code: '482913' }); u = (await signInWithCustomToken(auth, r.token)).user; say('second sign-in is the same person', u.uid === id, u.uid)
r = await go('sendWhatsAppCode', { phone: '201001230000' }); say('limit told', r.code === 'functions/resource-exhausted' && r.message.startsWith('cooldown'), r)
r = await go('sendWhatsAppCode', { phone: '../x' }); say('bad number refused', r.code === 'functions/resource-exhausted' && r.message.startsWith('invalid_phone'), r)
await go('sendWhatsAppCode', { phone: '+٩٦٥ ٥٠٠ ١٢٣٤٥' }); r = await go('checkWhatsAppCode', { phone: '96550012345', code: '٤٨٢٩١٣' }); say('Arabic digits', !!r.token, r)
r = await go('sendWhatsAppCode', {}); say('no number', !!r.code, r)
process.exit()
