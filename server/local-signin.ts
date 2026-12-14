import { str } from './actions'
import { add, cut, profile, uid, type DB } from './model'
import { check } from './view'

// A test inbox for the SQLite development adapter only. No email is sent.
// Restrict the addresses to the reserved .test suffix to avoid collecting real addresses.
export function localAddress(value: unknown) {
  const email = str(value, 140).toLowerCase()
  check(
    /^[a-z0-9._+-]+@[a-z0-9.-]+\.test$/.test(email),
    'For this local demo use a sample address ending in .test.',
    400,
  )
  return email
}
export function issueCode(d: DB, addressHash: string, challenge: string) {
  cut(d, 'sessions', (s) => s.testAddress === addressHash)
  const code = String(100000 + (crypto.getRandomValues(new Uint32Array(1))[0] % 900000))
  add(d, 'sessions', { id: challenge, testAddress: addressHash, code, expires: Date.now() + 600000 })
  return code
}
export function redeemCode(d: DB, addressHash: string, challenge: string, code: string) {
  const test = d.sessions.find(
    (s) => s.id === challenge && s.testAddress === addressHash && s.expires > Date.now(),
  )
  check(test && test.code === code, 'That test code is incorrect or expired.', 400)
  cut(d, 'sessions', (s) => s === test)
  const found = d.accounts.find((a) => a.testAddress === addressHash && !a.deleted)
  if (found) {
    check(!found.suspended)
    return found.id
  }
  const id = uid()
  profile(d, id, 'Maple' + id.slice(0, 5), Math.floor(Math.random() * 9))
  d.accounts.find((r) => r.id === id)!.testAddress = addressHash
  return id
}
