/**
 * Takes the flow's failure path with a reason. It is thrown as JSON text because Directus keeps nothing of an Error that
 * leaves the sandbox: the flow's log would only show {}.
 */
export function fail(code, message, more = {}) {
  throw JSON.stringify({ message, code, ...more });
}
