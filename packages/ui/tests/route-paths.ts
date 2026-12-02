/**
 * The expected route table: the one list of paths, methods, and auth
 * postures registerLocalInferRoute serves. The route and bootstrap test
 * files derive the registered path order, the route count, each route's
 * wrong-method complement, and its declared auth posture from here, so
 * adding a route edits this list in one place.
 * @module dsh-plugin-local-infer/ui/tests/route-paths
 */

import type { WebAuthPolicy } from '../src/route.ts'

/**
 * EXPECTED_ROUTES lists the routes in registration order, each with the one
 * method it answers (every other method reads as a 405) and the auth
 * posture its record declares: every /local-infer route is 'required'
 * (the decision and its reasoning sit on WebAuthPolicy in src/route.ts).
 */
export const EXPECTED_ROUTES: ReadonlyArray<{
  path: string
  method: 'GET' | 'POST'
  auth: WebAuthPolicy
}> = [
  { path: '/local-infer/summary', method: 'GET', auth: 'required' },
  { path: '/local-infer/save', method: 'POST', auth: 'required' },
  { path: '/local-infer/provider-delete', method: 'POST', auth: 'required' },
  { path: '/local-infer/deps', method: 'GET', auth: 'required' },
  { path: '/local-infer/install', method: 'POST', auth: 'required' },
  { path: '/local-infer/download', method: 'POST', auth: 'required' },
  { path: '/local-infer/chat-template', method: 'POST', auth: 'required' },
  { path: '/local-infer/get', method: 'POST', auth: 'required' },
  { path: '/local-infer/launch', method: 'POST', auth: 'required' },
  { path: '/local-infer/stop', method: 'POST', auth: 'required' },
  { path: '/local-infer/logs', method: 'GET', auth: 'required' },
  { path: '/local-infer/register', method: 'POST', auth: 'required' },
  { path: '/local-infer/unregister', method: 'POST', auth: 'required' },
]

/**
 * EXPECTED_ROUTE_PATHS derives the registered path list, in order, from the
 * route table.
 */
export const EXPECTED_ROUTE_PATHS: string[] = EXPECTED_ROUTES.map((route) => route.path)

/**
 * wrongMethodFor returns the HTTP method the named route rejects: the
 * wrong-method request a 405 test sends.
 */
export function wrongMethodFor(path: string): 'GET' | 'POST' {
  const route = EXPECTED_ROUTES.find((entry) => entry.path === path)
  return route?.method === 'GET' ? 'POST' : 'GET'
}
