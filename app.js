import { createRoot } from 'https://esm.sh/react-dom@18.3.1/client?deps=react@18.3.1';
import { html, useState, useEffect, db, check, ThemeButton } from './lib.js';
import { Store } from './store.js';
import { Products, Categories, Settings } from './admin.js';

function Login({ run }) {
  const submit = e => {
    e.preventDefault();
    const f = new FormData(e.target);
    run(async () => check(await db.auth.signInWithPassword({ email: f.get('user').trim() + '@hadaba.local', password: f.get('pass') })));
  };
  return html`<main><form class="card" onSubmit=${submit}>
    <label>اسم المستخدم<input name="user" required autoCapitalize="none"/></label>
    <label>كلمة المرور<input name="pass" type="password" required/></label>
    <button class="main">دخول</button></form></main>`;
}

function App() {
  const [admin, setAdmin] = useState(false);
  const [tab, setTab] = useState('p');
  const [msg, setMsg] = useState('');
  const [busy, setBusy] = useState(false);
  const verify = async session => setAdmin(!!session && (await db.rpc('is_admin')).data === true);
  useEffect(() => {
    const { data } = db.auth.onAuthStateChange((_, s) => setTimeout(() => verify(s)));
    return () => data.subscription.unsubscribe();
  }, []);
  // ينفذ العملية ويعرض النتيجة
  const run = async (fn, ok) => {
    setBusy(true); setMsg('');
    try { await fn(); setMsg(ok || ''); return true; }
    catch (e) {
      setMsg(e.code === '23503' ? 'القسم فيه منتجات. انقلها لقسم تاني الأول.'
        : e.code === '23505' ? 'الاسم ده موجود قبل كده.'
        : e.code === '23514' ? 'راجع البيانات: سعر الخصم لازم يكون أقل من السعر.'
        : e.code === 'invalid_credentials' ? 'اسم المستخدم أو كلمة المرور غلط.'
        : 'حصلت مشكلة: ' + e.message);
      return false;
    } finally { setBusy(false); setTimeout(() => setMsg(''), 5000); }
  };
  const Page = { p: Products, c: Categories, s: Settings }[tab];
  return html`<div>
    <header><b>لوحة تحكم الهضبة</b><a href="#/">المتجر</a><${ThemeButton}/>${admin && html`<button onClick=${() => db.auth.signOut()}>خروج</button>`}</header>
    ${!admin ? html`<${Login} run=${run}/>` : html`<main>
      <nav>${[['p', 'المنتجات'], ['c', 'الأقسام'], ['s', 'الإعدادات']].map(([k, t]) => html`<button key=${k} class=${tab === k ? 'main' : ''} onClick=${() => setTab(k)}>${t}</button>`)}</nav>
      <fieldset disabled=${busy} style=${{ border: 0, padding: 0, minWidth: 0 }}><${Page} run=${run}/></fieldset></main>`}
    ${(msg || busy) && html`<div class="msg" role="status">${busy ? 'لحظة…' : msg}</div>`}
  </div>`;
}
function Root() {
  const [hash, setHash] = useState(location.hash);
  useEffect(() => { const f = () => setHash(location.hash); addEventListener('hashchange', f); return () => removeEventListener('hashchange', f); }, []);
  return hash === '#admin' ? html`<${App}/>` : html`<${Store} hash=${hash}/>`;
}
createRoot(document.getElementById('root')).render(html`<${Root}/>`);
