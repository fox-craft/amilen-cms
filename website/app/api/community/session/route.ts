import { clearSession, cmsCall, fail, isSameSite, messageFrom, saveSession } from '@/lib/community/server';

/** Who is signed in. */
export async function GET() {
  const { status, data } = await cmsCall('users/me', { auth: 'optional' });
  if (status !== 200 || !data?.id) return Response.json({ user: null });
  return Response.json({ user: { id: data.id, name: data.username } });
}

const text = (value: unknown, max: number) => (typeof value === 'string' ? value.trim().slice(0, max) : '');

/** Sign in, or create a reader account and sign in. */
export async function POST(request: Request) {
  if (!isSameSite(request)) return fail(403, 'Not allowed.');
  const body = await request.json().catch(() => null);
  const password = text(body?.password, 128);
  if (!password) return fail(400, 'Enter your password.');

  const register = body?.mode === 'register';
  let call;
  if (register) {
    const username = text(body?.username, 40);
    const email = text(body?.email, 254);
    if (username.length < 3 || !/^\S+@\S+\.\S+$/.test(email)) return fail(400, 'Enter a name (3+ characters) and a valid email.');
    if (password.length < 8) return fail(400, 'Use a password of at least 8 characters.');
    call = await cmsCall('auth/local/register', { method: 'POST', body: { username, email, password } });
  } else {
    const identifier = text(body?.identifier, 254);
    if (!identifier) return fail(400, 'Enter your email or name.');
    call = await cmsCall('auth/local', { method: 'POST', body: { identifier, password } });
  }

  const { status, data } = call;
  // With email confirmation on, sign-up succeeds but gives no token until the link is clicked.
  if (register && status === 200 && data?.user && !data.jwt) return Response.json({ confirm: true });
  if (status !== 200 || !data?.jwt) {
    return fail(status === 429 ? 429 : 400, messageFrom(data, register ? 'Could not create the account.' : 'Wrong email, name or password.'));
  }
  await saveSession(data.jwt, data.refreshToken);
  return Response.json({ user: { id: data.user.id, name: data.user.username } });
}

/** Sends the confirmation email again. The answer is always the same, so it cannot be used to find out who has an account. */
export async function PUT(request: Request) {
  if (!isSameSite(request)) return fail(403, 'Not allowed.');
  const body = await request.json().catch(() => null);
  const email = text(body?.email, 254);
  if (/^\S+@\S+\.\S+$/.test(email)) {
    await cmsCall('auth/send-email-confirmation', { method: 'POST', body: { email } }).catch(() => null);
  }
  return Response.json({ ok: true });
}

export async function DELETE(request: Request) {
  if (!isSameSite(request)) return fail(403, 'Not allowed.');
  // Ends the session in the CMS too; the cookies are cleared either way.
  await cmsCall('auth/logout', { method: 'POST', body: {}, auth: 'optional' }).catch(() => null);
  await clearSession();
  return Response.json({ user: null });
}
