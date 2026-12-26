import { html, useState, useEffect, db, check, ThemeButton } from './lib.js';

const price = p => Number(p.discount_price ?? p.price);
const money = n => Math.round(n * 100) / 100 + ' ج.م';
const canBuy = p => p.is_available && p.stock_quantity > 0;
const latin = s => s.replace(/[٠-٩]/g, d => '٠١٢٣٤٥٦٧٨٩'.indexOf(d));
const readCart = () => { try { return JSON.parse(localStorage.getItem('cart')) || {}; } catch { return {}; } };

const paths = { home: 'M3 11l9-8 9 8v10h-6v-6H9v6H3z', grid: 'M4 4h6v6H4zM14 4h6v6h-6zM4 14h6v6H4zM14 14h6v6h-6z',
  cart: 'M3 4h3l2.5 11h10L21 7H7M9 20h.1M18 20h.1', chat: 'M4 5h16v11H9l-5 4z' };
const icon = n => html`<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d=${paths[n]}/></svg>`;

export function Store({ hash }) {
  const [data, setData] = useState(null);
  const [error, setError] = useState('');
  const [cart, setCart] = useState(readCart);
  const [q, setQ] = useState('');
  const [note, setNote] = useState('');
  useEffect(() => { (async () => {
    try {
      const [products, cats, s] = await Promise.all([
        db.from('products').select('*').eq('is_visible', true).order('created_at', { ascending: false }),
        db.from('categories').select('*').order('name'),
        db.from('store_settings').select('*').single()]);
      setData({ products: check(products), cats: check(cats), s: check(s) });
    } catch { setError('مش قادرين نحمل المتجر. اتأكد من النت وحدّث الصفحة.'); }
  })(); }, []);
  useEffect(() => { try { localStorage.setItem('cart', JSON.stringify(cart)); } catch {} }, [cart]);
  useEffect(() => { scrollTo(0, 0); }, [hash]);
  if (!data) return html`<main>${error || 'جاري التحميل…'}</main>`;
  const { products, cats, s } = data;
  document.title = s.store_name;

  const items = products.filter(p => cart[p.id] > 0 && canBuy(p)).map(p => ({ ...p, qty: Math.min(cart[p.id], p.stock_quantity) }));
  const count = items.reduce((n, i) => n + i.qty, 0);
  const setQty = (p, n) => setCart({ ...cart, [p.id]: Math.max(0, Math.min(n, p.stock_quantity)) });
  const add = (p, n = 1) => { setQty(p, (cart[p.id] || 0) + n); setNote('اتضاف للسلة: ' + p.name); setTimeout(() => setNote(''), 2000); };

  const Card = p => html`<article class="item" key=${p.id}>
    <a href=${'#/p/' + p.id}>${p.image_url ? html`<img class="big" src=${p.image_url} alt=${p.name} loading="lazy"/>` : html`<div class="big ph">${icon('cart')}</div>`}<b>${p.name}</b></a>
    <div class="buy"><div class="price">${money(price(p))}${p.discount_price != null && html` <s>${money(p.price)}</s>`}${!canBuy(p) && html`<small>غير متاح</small>`}</div>
    <button class="plus" disabled=${!canBuy(p)} onClick=${() => add(p)} aria-label=${'أضف ' + p.name}>+</button></div></article>`;
  const section = (title, list) => list.length > 0 && html`<section><h2>${title}</h2><div class="grid">${list.map(Card)}</div></section>`;

  const feeFor = sub => s.free_delivery_over != null && sub >= s.free_delivery_over ? 0 : s.delivery_fee;
  const saved = (() => { try { return JSON.parse(localStorage.getItem('customer')) || {}; } catch { return {}; } })();
  const closed = s.is_open === false;
  const send = e => {
    e.preventDefault();
    const f = new FormData(e.target);
    let wa = (s.whatsapp_number || '').replace(/\D/g, '');
    if (wa.startsWith('0')) wa = '2' + wa;
    const phone = latin(f.get('phone')).replace(/\s/g, '');
    if (!wa) return setNote('المحل لسه ما أضافش رقم الواتساب.');
    if (!/^01[0125]\d{8}$/.test(phone)) return setNote('اكتب رقم موبايل صحيح من 11 رقم.');
    if (!f.get('name').trim() || !f.get('address').trim()) return setNote('اكتب الاسم والعنوان.');
    const sub = items.reduce((n, i) => n + price(i) * i.qty, 0);
    const fee = feeFor(sub);
    if (closed) return setNote('المحل مقفول دلوقتي.');
    if (s.min_order != null && sub < s.min_order) return setNote('أقل طلب ' + money(s.min_order));
    try { localStorage.setItem('customer', JSON.stringify({ name: f.get('name'), phone, address: f.get('address'), mark: f.get('mark') })); } catch {}
    const lines = [`طلب جديد من ${s.store_name}`, '', `الاسم: ${f.get('name')}`, `الموبايل: ${phone}`, `العنوان: ${f.get('address')}`,
      f.get('mark') && `علامة مميزة: ${f.get('mark')}`, '', 'الطلبات:',
      ...items.map(i => `- ${i.name} × ${i.qty} (سعر الواحدة ${money(price(i))}) = ${money(price(i) * i.qty)}`),
      '', `إجمالي المنتجات: ${money(sub)}`,
      fee == null ? 'التوصيل: يتحدد عند التأكيد' : `التوصيل: ${money(fee)}`,
      fee != null && `الإجمالي: ${money(sub + Number(fee))}`,
      f.get('notes') && `ملاحظات: ${f.get('notes')}`].filter(l => typeof l === 'string');
    location.href = `https://wa.me/${wa}?text=${encodeURIComponent(lines.join('\n'))}`;
  };

  const [, page, id] = hash.split('/');
  let view;
  if (page === 'cart') {
    const sub = items.reduce((n, i) => n + price(i) * i.qty, 0);
    view = !items.length ? html`<div class="card">السلة فاضية. <a href="#/">ابدأ التسوق</a></div>` : html`<div>
      ${items.map(i => html`<div class="card row" key=${i.id}><img src=${i.image_url || undefined} alt=""/>
        <div><b>${i.name}</b><br/>${money(price(i) * i.qty)}</div>
        <button onClick=${() => setQty(i, i.qty - 1)} aria-label="أقل">−</button><span>${i.qty}</span>
        <button onClick=${() => setQty(i, i.qty + 1)} aria-label="أكتر">+</button>
        <button class="danger" onClick=${() => setQty(i, 0)}>حذف</button></div>`)}
      <div class="card">المنتجات: ${money(sub)}<br/>التوصيل: ${feeFor(sub) == null ? 'يتحدد عند التأكيد' : money(feeFor(sub))}<br/>
        ${s.free_delivery_over != null && sub < s.free_delivery_over && html`<small>ضيف بـ ${money(s.free_delivery_over - sub)} والتوصيل يبقى مجاني<br/></small>`}
        ${s.min_order != null && sub < s.min_order && html`<small>أقل طلب ${money(s.min_order)}<br/></small>`}
        ${feeFor(sub) != null && html`<b>الإجمالي: ${money(sub + Number(feeFor(sub)))}</b>`}</div>
      <form class="card" onSubmit=${send}>
        <label>الاسم بالكامل<input name="name" required defaultValue=${saved.name}/></label>
        <label>رقم الموبايل<input name="phone" inputMode="tel" required defaultValue=${saved.phone}/></label>
        <label>العنوان بالتفصيل<textarea name="address" required defaultValue=${saved.address}></textarea></label>
        <label>علامة مميزة (اختياري)<input name="mark" defaultValue=${saved.mark}/></label>
        <label>ملاحظات (اختياري)<textarea name="notes"></textarea></label>
        <p>التوصيل للمنزل. المحل هيأكد الطلب معاك على واتساب.</p>
        <button class="main" disabled=${closed}>${closed ? 'المحل مقفول دلوقتي' : 'إرسال الطلب عبر واتساب'}</button></form></div>`;
  } else if (page === 'p') {
    const p = products.find(x => x.id === id);
    view = !p ? html`<p>المنتج مش موجود.</p>` : html`<div class="card">
      ${p.image_url && html`<img class="big" src=${p.image_url} alt=${p.name}/>`}
      <h1>${p.name}</h1><div class="price">${money(price(p))} ${p.discount_price != null && html`<s>${money(p.price)}</s>`}</div>
      <p>${p.description}</p><p>${canBuy(p) ? 'المتاح: ' + p.stock_quantity : 'غير متاح حالياً'}</p>
      ${canBuy(p) && html`<form key=${p.id} class="row" onSubmit=${e => { e.preventDefault(); add(p, Number(new FormData(e.target).get('n'))); }}>
        <div><input name="n" type="number" min="1" max=${p.stock_quantity} defaultValue="1" aria-label="الكمية"/></div>
        <button class="main">أضف للسلة</button></form>`}</div>`;
  } else if (q.trim()) {
    const found = products.filter(p => p.name.includes(q.trim()));
    view = found.length ? section('نتائج البحث', found) : html`<p>مفيش منتج بالاسم ده.</p>`;
  } else if (page === 'c') {
    const list = products.filter(p => p.category_id === id);
    view = list.length ? section(cats.find(c => c.id === id)?.name, list) : html`<p>مفيش منتجات في القسم ده لسه.</p>`;
  } else if (page === 'cats') {
    view = html`<section><h2>الأقسام</h2><div class="grid">${cats.map(c => html`<a class="item" key=${c.id} href=${'#/c/' + c.id}>
      ${c.image_url && html`<img class="big" src=${c.image_url} alt=""/>`}<b>${c.name}</b><small>${products.filter(p => p.category_id === c.id).length} منتج</small></a>`)}</div></section>`;
  } else {
    const offers = products.filter(p => p.discount_price != null);
    const off = Math.max(0, ...offers.map(p => Math.round((1 - p.discount_price / p.price) * 100)));
    const hero = s.banner_url || cats.find(c => c.image_url)?.image_url;
    view = html`<div>
      <div class="hero"><div><h1>${s.banner_title || (off ? 'عروض طازجة' : 'طلباتك لحد البيت')}</h1><p>${s.banner_text || 'اطلب بسهولة على واتساب'}</p>
        <span class="tag">${off ? 'خصم لحد ' + off + '%' : 'توصيل للمنزل'}</span></div>${hero && html`<img src=${hero} alt=""/>`}</div>
      <div class="strip">${cats.map(c => html`<a key=${c.id} href=${'#/c/' + c.id}>${c.image_url && html`<img src=${c.image_url} alt=""/>`}<span>${c.name}</span></a>`)}</div>
      ${section('العروض', offers)}
      ${section('كل المنتجات', products)}</div>`;
  }

  const tab = (href, name, label, active) => html`<a href=${href} class=${active ? 'on' : ''} onClick=${() => setQ('')}>${icon(name)}<span>${label}</span></a>`;
  const wa = (s.whatsapp_number || '').replace(/\D/g, '').replace(/^0/, '20');
  return html`<div class="shop">
    <div class="top"><div class="adm"><${ThemeButton}/> <a href="#admin">⚙️ الإدارة</a></div><a class="brand" href="#/">${icon('cart')}<div><b>${s.store_name}</b><small>El Hadaba Supermarket</small></div></a>
      <input type="search" placeholder="ابحث عن منتجات…" value=${q} onChange=${e => { setQ(e.target.value); if (page) location.hash = '#/'; }}/></div>
    <main>${closed && html`<div class="card">المحل مقفول دلوقتي. تقدر تجهز سلتك وتبعتها لما نفتح.</div>`}${view}
      <footer><p>${s.store_description}</p><a href="#admin">دخول الإدارة</a></footer></main>
    <nav class="bar">${tab('#/', 'home', 'الرئيسية', !page)}${tab('#/cats', 'grid', 'الأقسام', page === 'cats' || page === 'c')}
      <a href="#/cart" class=${page === 'cart' ? 'on' : ''}>${icon('cart')}<span>السلة</span>${count > 0 && html`<i>${count}</i>`}</a>
      ${wa && html`<a href=${'https://wa.me/' + wa}>${icon('chat')}<span>كلمنا</span></a>`}</nav>
    ${note && html`<div class="msg" role="status">${note}</div>`}</div>`;
}
