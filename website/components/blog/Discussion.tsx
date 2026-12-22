'use client';

import { FormEvent, useCallback, useEffect, useState } from 'react';
import styles from './blog.module.css';

type Reader = { id: number; name: string };
type Comment = {
  id: number; documentId: string; content: string; hidden: boolean; createdAt: string;
  pending: boolean; mine: boolean; author: string; likes: number; liked: boolean; children: Comment[];
};
type State = { user: Reader | null; likes: { count: number; liked: boolean }; comments: Comment[] };

const MAX_INDENT = 4;
const total = (list: Comment[]): number => list.reduce((sum, c) => sum + 1 + total(c.children), 0);

async function send(url: string, method: string, body?: unknown) {
  const response = await fetch(url, {
    method,
    headers: body ? { 'Content-Type': 'application/json' } : undefined,
    body: body ? JSON.stringify(body) : undefined,
  });
  const data = await response.json().catch(() => ({}));
  return { ok: response.ok, status: response.status, data };
}

/** Comments, replies and likes for one post. Reading is open to everyone; writing needs an account. */
export function Discussion({ postId }: { postId: string }) {
  const api = `/api/community/${postId}`;
  const [state, setState] = useState<State | null>(null);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [needSignIn, setNeedSignIn] = useState(false);

  const load = useCallback(async () => {
    const response = await fetch(api, { cache: 'no-store' }).catch(() => null);
    if (!response?.ok) return setError('Comments are unavailable right now.');
    setError('');
    setState(await response.json());
  }, [api]);

  useEffect(() => { void load(); }, [load]);

  /** Runs a write. A 401 means the session ended, so the sign-in form opens. */
  const act = async (url: string, method: string, body?: unknown, done?: string) => {
    const result = await send(url, method, body);
    if (result.status === 401) { setNeedSignIn(true); void load(); return result; }
    if (!result.ok) { setNotice(result.data.message ?? 'Something went wrong.'); return result; }
    setNotice(done ?? '');
    await load();
    return result;
  };

  const like = (commentDocumentId?: string) =>
    state?.user ? act(`${api}/like`, 'POST', commentDocumentId ? { commentDocumentId } : {}) : setNeedSignIn(true);

  if (error) return <section className={styles.discussion}><h2>Discussion</h2><p>{error}</p></section>;
  if (!state) return <section className={styles.discussion} aria-busy="true"><h2>Discussion</h2></section>;

  const { user } = state;
  return (
    <section className={styles.discussion} aria-labelledby="discussion-title">
      <div className={styles.discussionHead}>
        <h2 id="discussion-title">Discussion ({total(state.comments.filter((c) => !c.pending))})</h2>
        <button type="button" className={styles.like} aria-pressed={state.likes.liked} onClick={() => like()}>
          {state.likes.liked ? '♥' : '♡'} {state.likes.count} {state.likes.count === 1 ? 'like' : 'likes'}
        </button>
      </div>

      {user ? (
        <>
          <p className={styles.signedIn}>
            Signed in as <strong>{user.name}</strong>.{' '}
            <button type="button" className={styles.link} onClick={async () => { await send('/api/community/session', 'DELETE'); setNeedSignIn(false); await load(); }}>
              Sign out
            </button>
          </p>
          <Composer label="Add a comment" onSubmit={(content) => act(`${api}/comments`, 'POST', { content }, 'Thank you. Your comment will appear once a moderator has approved it.')} />
        </>
      ) : (
        <div className={styles.gate}>
          <p><strong>Join the discussion.</strong> Anyone can read the comments. To comment, reply or like, please sign in or create a free account.</p>
          {needSignIn ? (
            <SignIn onDone={async () => { setNeedSignIn(false); setNotice(''); await load(); }} />
          ) : (
            <button type="button" className={styles.button} onClick={() => setNeedSignIn(true)}>Sign in or create an account</button>
          )}
        </div>
      )}

      {notice && <p role="status" className={styles.notice}>{notice}</p>}

      {state.comments.length === 0 ? (
        <p className={styles.empty}>No comments yet. Be the first to share a thought.</p>
      ) : (
        <ul className={styles.thread}>
          {state.comments.map((c) => (
            <Item key={c.id} comment={c} depth={0} signedIn={Boolean(user)} onNeedSignIn={() => setNeedSignIn(true)}
              onLike={like}
              onReply={(parent, content) => act(`${api}/comments`, 'POST', { content, threadOf: parent }, 'Thank you. Your reply will appear once a moderator has approved it.')}
              onDelete={(id) => act(`${api}/comments/${id}`, 'DELETE', undefined, 'Comment removed.')}
              onReport={(id) => act(`${api}/comments/${id}`, 'POST', { reason: 'OTHER', content: 'Reported by a reader' }, 'Thank you. A moderator will take a look.')} />
          ))}
        </ul>
      )}
    </section>
  );
}

function Item({ comment: c, depth, signedIn, onNeedSignIn, onLike, onReply, onDelete, onReport }: {
  comment: Comment; depth: number; signedIn: boolean; onNeedSignIn: () => void;
  onLike: (documentId: string) => unknown;
  onReply: (parentId: number, content: string) => Promise<{ ok: boolean }>;
  onDelete: (id: number) => unknown; onReport: (id: number) => unknown;
}) {
  const [replying, setReplying] = useState(false);
  const shared = { signedIn, onNeedSignIn, onLike, onReply, onDelete, onReport };
  return (
    <li className={depth > 0 && depth <= MAX_INDENT ? styles.reply : undefined}>
      <article className={styles.comment}>
        <header>
          <strong>{c.author}</strong>{' '}
          <time dateTime={c.createdAt}>{new Date(c.createdAt).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })}</time>
          {c.pending && <span className={styles.badge}>Awaiting approval</span>}
        </header>
        <p>{c.hidden ? <em>This comment has been removed by a moderator.</em> : c.content}</p>
        {!c.hidden && !c.pending && (
          <footer className={styles.actions}>
            <button type="button" className={styles.link} aria-pressed={c.liked} onClick={() => onLike(c.documentId)}>
              {c.liked ? '♥' : '♡'} {c.likes > 0 ? c.likes : 'Like'}
            </button>
            <button type="button" className={styles.link} onClick={() => (signedIn ? setReplying(!replying) : onNeedSignIn())}>Reply</button>
            {c.mine ? (
              <button type="button" className={styles.link} onClick={() => confirm('Remove your comment?') && onDelete(c.id)}>Delete</button>
            ) : (
              <button type="button" className={styles.link} onClick={() => (signedIn ? confirm('Report this comment to the moderators?') && onReport(c.id) : onNeedSignIn())}>Report</button>
            )}
          </footer>
        )}
        {replying && (
          <Composer label={`Reply to ${c.author}`} compact onSubmit={async (content) => {
            const result = await onReply(c.id, content);
            if (result.ok) setReplying(false);
            return result;
          }} />
        )}
      </article>
      {c.children.length > 0 && (
        <ul className={styles.thread}>
          {c.children.map((child) => <Item key={child.id} comment={child} depth={depth + 1} {...shared} />)}
        </ul>
      )}
    </li>
  );
}

function Composer({ label, compact, onSubmit }: { label: string; compact?: boolean; onSubmit: (content: string) => Promise<{ ok: boolean }> }) {
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  const submit = async (event: FormEvent) => {
    event.preventDefault();
    setBusy(true);
    const result = await onSubmit(text);
    setBusy(false);
    if (result.ok) setText('');
  };
  return (
    <form className={styles.composer} onSubmit={submit}>
      <label>
        <span className={compact ? styles.srOnly : undefined}>{label}</span>
        <textarea value={text} onChange={(e) => setText(e.target.value)} rows={compact ? 3 : 4} maxLength={2000} required minLength={2} placeholder={compact ? label : 'Be kind and stay on topic.'} />
      </label>
      <button type="submit" className={styles.button} disabled={busy || text.trim().length < 2}>{busy ? 'Sending…' : 'Post'}</button>
    </form>
  );
}

function SignIn({ onDone }: { onDone: () => void }) {
  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);
  const [sentTo, setSentTo] = useState('');
  const [resent, setResent] = useState(false);
  const [unconfirmed, setUnconfirmed] = useState('');

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const form = Object.fromEntries(new FormData(event.currentTarget)) as Record<string, string>;
    setBusy(true);
    setMessage('');
    setUnconfirmed('');
    const result = await send('/api/community/session', 'POST', { mode, ...form });
    setBusy(false);
    if (result.data.confirm) return setSentTo(form.email);
    if (result.ok) return onDone();
    const text: string = result.data.message ?? 'Something went wrong.';
    setMessage(text);
    // Strapi says "Your account email is not confirmed" when the link has not been clicked yet.
    if (/not confirmed/i.test(text) && form.identifier?.includes('@')) setUnconfirmed(form.identifier);
  };

  const resend = async (email: string) => {
    await send('/api/community/session', 'PUT', { email });
    setResent(true);
  };

  if (sentTo) {
    return (
      <div className={styles.signIn} role="status">
        <h3>Check your email</h3>
        <p>We sent a confirmation link to <strong>{sentTo}</strong>. Click it, then come back here and sign in. Check your spam folder if it does not arrive within a few minutes.</p>
        {resent ? <p>Sent again.</p> : <button type="button" className={styles.link} onClick={() => resend(sentTo)}>Send the email again</button>}
        <button type="button" className={styles.link} onClick={() => { setSentTo(''); setResent(false); setMode('login'); }}>I have confirmed. Sign in</button>
      </div>
    );
  }

  return (
    <form className={styles.signIn} onSubmit={submit}>
      <h3>{mode === 'login' ? 'Sign in' : 'Create an account'}</h3>
      {mode === 'register' ? (
        <>
          <label>Name shown on comments<input name="username" required minLength={3} maxLength={40} autoComplete="nickname" /></label>
          <label>Email (never shown)<input name="email" type="email" required autoComplete="email" /></label>
        </>
      ) : (
        <label>Email or name<input name="identifier" required autoComplete="username" /></label>
      )}
      <label>Password<input name="password" type="password" required minLength={mode === 'register' ? 8 : 1} autoComplete={mode === 'register' ? 'new-password' : 'current-password'} /></label>
      {message && <p role="alert" className={styles.error}>{message}</p>}
      {unconfirmed && (
        resent ? <p>Confirmation email sent again.</p>
          : <button type="button" className={styles.link} onClick={() => resend(unconfirmed)}>Send the confirmation email again</button>
      )}
      <button type="submit" className={styles.button} disabled={busy}>{busy ? 'Please wait…' : mode === 'login' ? 'Sign in' : 'Create account'}</button>
      <button type="button" className={styles.link} onClick={() => { setMode(mode === 'login' ? 'register' : 'login'); setMessage(''); }}>
        {mode === 'login' ? 'New here? Create an account' : 'Already have an account? Sign in'}
      </button>
    </form>
  );
}
