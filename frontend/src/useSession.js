import {createRef, useCallback, useEffect, useEffectEvent, useRef, useState} from 'react';

export function useSession(api, accountBusy, setToast) {
  const [session, setSession] = useState(() => ({
    user: undefined, ready: false, sessionError: '', expired: false,
    draft: createRef(), revision: 0
  }));
  const active = useRef(null);

  const setUser = useCallback((user, expired = true) => {
    active.current?.abort();
    active.current = null;
    setSession(previous => {
      // Never carry one account's article, report or save setting into another.
      const changed = previous.user && previous.user.id !== user?.id;
      return {
        ...previous, user, ready: true, sessionError: '',
        expired: expired && !user && (!!previous.user || previous.expired),
        ...(changed && {draft: createRef(), revision: previous.revision + 1})
      };
    });
  }, []);

  const checkSession = useCallback(async () => {
    if (active.current) return;
    const request = new AbortController();
    active.current = request;
    const timer = setTimeout(() => request.abort(), 15000);
    setSession(s => ({...s, ready: false, sessionError: ''}));
    try {
      const {user} = await api('/auth/me', 'GET', undefined, request.signal);
      if (user !== null && (!Number.isSafeInteger(user?.id) || typeof user.name !== 'string')) throw new Error('Invalid session response.');
      if (active.current === request) setUser(user);
    } catch (error) {
      if (active.current !== request) return;
      const sessionError = request.signal.aborted ? 'Session check timed out. Please retry.' : error.message;
      setSession(s => ({...s, ready: true, sessionError}));
    } finally {
      clearTimeout(timer);
      if (active.current === request) active.current = null;
    }
  }, [api, setUser]);

  const resume = useEffectEvent(() => {
    if (!document.hidden && !accountBusy) checkSession();
  });
  useEffect(() => {
    function endSession() {
      setUser(null);
      setToast('');
    }
    function restore(event) {
      if (event.persisted) resume();
    }
    window.addEventListener('truthlens:session-ended', endSession);
    window.addEventListener('pageshow', restore);
    window.addEventListener('online', resume);
    document.addEventListener('visibilitychange', resume);
    checkSession();
    return () => {
      active.current?.abort();
      active.current = null;
      window.removeEventListener('truthlens:session-ended', endSession);
      window.removeEventListener('pageshow', restore);
      window.removeEventListener('online', resume);
      document.removeEventListener('visibilitychange', resume);
    };
  }, [checkSession, setUser, setToast]);

  return {...session, setUser, checkSession};
}
