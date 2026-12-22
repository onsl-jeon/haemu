// 실시간 연결: Firebase Realtime Database 위의 얇은 통신층
import * as F from '../vendor/firebase.js';
import CFG from './config.js';
export const ready = () => !!(CFG && CFG.apiKey) || !!window.__NET;
export async function connect() {
  const app = F.initializeApp(window.__NET?.cfg || CFG); let uid, db;
  if (window.__NET) { uid = window.__NET.uid; db = F.getDatabase(app); F.connectDatabaseEmulator(db, '127.0.0.1', window.__NET.port, { mockUserToken: { sub: uid, user_id: uid } }); }
  else { const au = F.initializeAuth(app, { persistence: F.browserSessionPersistence }); uid = (await F.signInAnonymously(au)).user.uid; db = F.getDatabase(app); }
  let off = 0, R = '', me = null, on = 1; F.onValue(F.ref(db, '.info/serverTimeOffset'), s => { off = s.val() || 0; }); const r = p => F.ref(db, `r/${R}/${p}`), bad = e => { console.warn('net', e?.code || e?.message || e); };
  const now = () => Date.now() + off, api = {
    uid, now, status: null, async count(k) { const s = await new Promise((ok, no) => { const t = setTimeout(() => no(new Error('timeout')), 12000); F.onValue(F.ref(db, `r/${k}/p`), v => { clearTimeout(t); ok(v); }, e => { clearTimeout(t); no(e); }, { onlyOnce: true }); }); let n = 0; s.forEach(c => { if (now() - (c.val().t || 0) < 20000) n++; }); return n; },
    async enter(room, o, h) {
      R = room; me = r('p/' + uid); F.onDisconnect(me).remove().catch(bad); await F.set(me, { ...o, t: F.serverTimestamp() });
      F.onChildAdded(r('p'), s => h.peer(s.key, s.val()), bad); F.onChildChanged(r('p'), s => h.peer(s.key, s.val()), bad); F.onChildRemoved(r('p'), s => h.gone(s.key), bad);
      const q = F.query(r('e'), F.orderByChild('t'), F.startAt(now() - 1500)), seen = new Set(); F.onChildAdded(q, s => { const v = s.val(); if (seen.has(s.key)) return; seen.add(s.key); if (v.f !== uid && (!v.to || v.to === uid) && now() - v.t < 6000) h.ev(v); }, bad);
      F.onChildAdded(r('c'), s => h.car(s.key, s.val()), bad); F.onChildChanged(r('c'), s => h.car(s.key, s.val()), bad); F.onChildRemoved(r('c'), s => h.car(s.key, null), bad); F.onValue(r('b'), s => h.box(s.val()), bad);
      let first = 1; F.onValue(F.ref(db, '.info/connected'), s => { const c = !!s.val(); h.link(c); if (c && !first && on) { F.onDisconnect(me).remove().catch(bad); h.back(); } if (c) first = 0; });
    },
    put(o, t) { return F.update(me, t ? { ...o, t: F.serverTimestamp() } : o).catch(bad); }, rejoin(o) { return F.set(me, { ...o, t: F.serverTimestamp() }).catch(bad); },
    send(o) { const x = F.push(r('e')); F.set(x, { ...o, f: uid, t: F.serverTimestamp() }).then(() => setTimeout(() => F.remove(x).catch(() => { }), 5000)).catch(bad); },
    car(k, v) { (v === null ? F.remove(r('c/' + k)) : F.set(r('c/' + k), v)).catch(bad); }, async claim(n) { try { const t = await F.runTransaction(r('b'), c => c && c.n >= n ? undefined : { n, u: uid }); return t.committed && t.snapshot.val()?.u === uid; } catch (e) { bad(e); return false; } },
    prune(k) { F.remove(r('p/' + k)).catch(() => { }); }, async leave() { on = 0; if (me) await F.remove(me).catch(() => { }); }
  }; return api;
}
