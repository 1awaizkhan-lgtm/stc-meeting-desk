// Password gate for the whole site, including the PDFs under /docs.
// Set DESK_USER and DESK_PASS in Vercel > Project > Settings > Environment Variables.
// If either is missing, the site stays locked.
export const config = { matcher: '/:path*' };

function same(a, b) {
  if (a.length !== b.length) return false;
  let d = 0;
  for (let i = 0; i < a.length; i++) d |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return d === 0;
}

export default function middleware(request) {
  const user = process.env.DESK_USER, pass = process.env.DESK_PASS;
  if (!user || !pass) return new Response('Locked: DESK_USER and DESK_PASS are not set.', { status: 503 });
  const h = request.headers.get('authorization') || '';
  if (h.startsWith('Basic ')) {
    let got = '';
    try { got = atob(h.slice(6)); } catch (e) {}
    const i = got.indexOf(':');
    if (i > 0 && same(got.slice(0, i), user) && same(got.slice(i + 1), pass)) {
      return new Response(null, { headers: { 'x-middleware-next': '1' } });
    }
  }
  return new Response('Sign in required.', { status: 401, headers: { 'WWW-Authenticate': 'Basic realm="Aplomb Meeting Desk", charset="UTF-8"' } });
}
