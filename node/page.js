async function post(path, fields) {
  const response = await fetch(`/auth/whatsapp/${path}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(fields),
  })
  return response.json()
}

// the button "Send the code"
const { requestId, error } = await post('send', { phone: '0100 123 4567' })

// the button "Sign in"
const { token } = await post('check', { requestId, code: '482913' })
const me = await fetch('/me', { headers: { Authorization: `Bearer ${token}` } })
