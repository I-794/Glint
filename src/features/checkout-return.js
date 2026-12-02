// Glint Pro groundwork: reading the way back from Stripe's checkout. DOM-free
// so the regression tests can run it.
//
// Stripe sends the person to /editor/#pro=success&session_id=cs_... (the
// server asks for that with Stripe's {CHECKOUT_SESSION_ID} placeholder). The
// browser also remembers the checkout it started (glint_pro_checkout), but
// that copy can be missing: another browser or device, cleared storage,
// private mode, or a return after a day. So the address wins, the saved copy
// is the fallback, and a success with neither still has to say something.

const SESSION_ID = /^cs_(test|live)_[A-Za-z0-9]{8,200}$/;

export function isSessionId(id) {
  return typeof id === 'string' && SESSION_ID.test(id);
}

// hash / search: window.location.hash and .search. saved: pendingCheckout().
// Returns { result, sessionId, cameBack, fromSaved, clean }:
// result is 'success', 'cancel' or null; sessionId is the checkout to confirm
// (or null); clean says the address carried checkout params to remove.
export function readCheckoutReturn(hash, search, saved) {
  const fromHash = new URLSearchParams(String(hash || '').replace(/^#/, ''));
  const fromQuery = new URLSearchParams(String(search || '').replace(/^\?/, ''));
  const raw = fromHash.get('pro') || fromQuery.get('pro');
  const result = raw === 'success' || raw === 'cancel' ? raw : null;
  const urlId = fromHash.get('session_id') || fromQuery.get('session_id');
  const savedId = saved && isSessionId(saved.id) ? saved.id : null;
  let sessionId = null;
  let fromSaved = false;
  if (result !== 'cancel') {
    if (result === 'success' && isSessionId(urlId)) sessionId = urlId;
    else if (savedId) { sessionId = savedId; fromSaved = true; }
  }
  return {
    result,
    sessionId,
    cameBack: result === 'success',
    fromSaved,
    clean: !!raw || fromQuery.has('session_id') || fromHash.has('session_id')
  };
}
