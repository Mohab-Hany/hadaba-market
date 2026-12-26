import { html, useState, useEffect, db, check, upload, removeImage } from './lib.js';

const useRows = (table, run) => {
  const [rows, set] = useState([]);
  const load = async () => set(check(await db.from(table).select('*').order('created_at', { ascending: false })));
  useEffect(() => { run(load); }, []);
  return [rows, load];
};

const save = async (table, row, file) => {
  const old = row.image_url;
  if (file?.size) row.image_url = await upload(file);
  const { id, created_at, updated_at, ...data } = row;
  check(await (id ? db.from(table).update(data).eq('id', id) : db.from(table).insert(data)));
  if (file?.size) removeImage(old);
};
const remove = async (table, row) => {
  check(await db.from(table).delete().eq('id', row.id));
  removeImage(row.image_url);
};

export function Products({ run }) {
  const [rows, load] = useRows('products', run);
  const [cats] = useRows('categories', run);
  const [edit, setEdit] = useState(null);
  const [q, setQ] = useState('');
  const submit = async e => {
    e.preventDefault();
    const f = new FormData(e.target);
    const row = { ...edit, name: f.get('name').trim(), description: f.get('description'), price: +f.get('price'),
      discount_price: f.get('discount_price') === '' ? null : +f.get('discount_price'),
      stock_quantity: +f.get('stock_quantity'), category_id: f.get('category_id'),
      is_available: f.has('is_available'), is_visible: f.has('is_visible') };
    if (await run(async () => { await save('products', row, f.get('image')); await load(); }, 'تم حفظ المنتج')) setEdit(null);
  };
  if (edit) return html`<form class="card" onSubmit=${submit}>
    <label>اسم المنتج<input name="name" required defaultValue=${edit.name}/></label>
    <label>القسم<select name="category_id" required defaultValue=${edit.category_id}>${cats.map(c => html`<option key=${c.id} value=${c.id}>${c.name}</option>`)}</select></label>
    <label>السعر (ج.م)<input name="price" type="number" step="0.01" min="0" required defaultValue=${edit.price}/></label>
    <label>سعر الخصم (اختياري)<input name="discount_price" type="number" step="0.01" min="0" defaultValue=${edit.discount_price ?? ''}/></label>
    <label>الكمية المتاحة<input name="stock_quantity" type="number" min="0" required defaultValue=${edit.stock_quantity ?? 0}/></label>
    <label>الوصف<textarea name="description" defaultValue=${edit.description}></textarea></label>
    <label>الصورة<input name="image" type="file" accept="image/*"/></label>
    <label class="check"><input name="is_available" type="checkbox" defaultChecked=${edit.is_available ?? true}/>متاح للطلب</label>
    <label class="check"><input name="is_visible" type="checkbox" defaultChecked=${edit.is_visible ?? true}/>ظاهر في المتجر</label>
    <div class="row"><button class="main">حفظ المنتج</button><button type="button" onClick=${() => setEdit(null)}>إلغاء</button></div>
  </form>`;
  return html`<div>
    <label><button class="main" onClick=${() => setEdit({})}>إضافة منتج</button></label>
    <label><input placeholder="ابحث باسم المنتج" value=${q} onChange=${e => setQ(e.target.value)}/></label>
    ${!rows.length && html`<p>مفيش منتجات لسه.</p>`}
    ${rows.filter(r => r.name.includes(q.trim())).map(r => html`<div class="card row" key=${r.id}>
      <img src=${r.image_url || undefined} alt="" loading="lazy"/>
      <div><b>${r.name}</b><br/>${r.discount_price ?? r.price} ج.م ${!r.is_visible && '(مخفي)'} ${!r.is_available && '(غير متاح)'}</div>
      <button onClick=${() => setEdit(r)}>تعديل</button>
      <button class="danger" onClick=${() => confirm('تمسح ' + r.name + '؟') && run(async () => { await remove('products', r); await load(); }, 'تم المسح')}>مسح</button>
    </div>`)}
  </div>`;
}

export function Categories({ run }) {
  const [rows, load] = useRows('categories', run);
  const submit = row => async e => {
    e.preventDefault();
    const form = e.target, f = new FormData(form);
    const ok = await run(async () => { await save('categories', { ...row, name: f.get('name').trim() }, f.get('image')); await load(); }, 'تم حفظ القسم');
    if (ok && !row.id) form.reset();
  };
  return html`<div>${[{}, ...rows].map(c => html`<form class="card" key=${c.id || 'new'} onSubmit=${submit(c)}>
    <div class="row">${c.id && html`<img src=${c.image_url || undefined} alt=""/>`}<div><input name="name" required placeholder="اسم قسم جديد" defaultValue=${c.name}/></div></div>
    <label><input name="image" type="file" accept="image/*"/></label>
    <div class="row"><button class="main">${c.id ? 'حفظ' : 'إضافة قسم'}</button>
    ${c.id && html`<button type="button" class="danger" onClick=${() => confirm('تمسح القسم؟') && run(async () => { await remove('categories', c); await load(); }, 'تم المسح')}>مسح</button>`}</div>
  </form>`)}</div>`;
}

export function Settings({ run }) {
  const [s, setS] = useState(null);
  useEffect(() => { run(async () => setS(check(await db.from('store_settings').select('*').single()))); }, []);
  const submit = e => {
    e.preventDefault();
    const f = new FormData(e.target);
    run(async () => check(await db.from('store_settings').update({ store_name: f.get('name'), whatsapp_number: f.get('wa').replace(/\D/g, ''),
      delivery_fee: f.get('fee') === '' ? null : +f.get('fee'), store_description: f.get('desc') }).eq('id', 1)), 'تم حفظ الإعدادات');
  };
  const shop = e => {
    e.preventDefault();
    const f = new FormData(e.target), num = k => f.get(k) === '' ? null : +f.get(k), file = f.get('image');
    run(async () => {
      const row = { is_open: f.has('open'), min_order: num('min'), free_delivery_over: num('free'), banner_title: f.get('title').trim(), banner_text: f.get('text').trim() };
      if (file?.size) row.banner_url = await upload(file);
      check(await db.from('store_settings').update(row).eq('id', 1));
      if (file?.size) { removeImage(s.banner_url); setS({ ...s, ...row }); }
    }, 'تم الحفظ');
  };
  const password = e => {
    e.preventDefault();
    const form = e.target, f = new FormData(form);
    run(async () => {
      const { user } = check(await db.auth.getUser());
      check(await db.auth.signInWithPassword({ email: user.email, password: f.get('old') }));
      check(await db.auth.updateUser({ password: f.get('new') }));
      form.reset();
    }, 'تم تغيير كلمة المرور');
  };
  const backup = () => run(async () => {
    const all = {};
    for (const t of ['categories', 'products', 'store_settings']) all[t] = check(await db.from(t).select('*'));
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([JSON.stringify(all)], { type: 'application/json' }));
    a.download = 'hadaba-backup.json'; a.click();
  });
  if (!s) return null;
  return html`<div>
    <form class="card" onSubmit=${submit}>
      <label>اسم المحل<input name="name" required defaultValue=${s.store_name}/></label>
      <label>رقم واتساب (بكود الدولة، مثال 2010…)<input name="wa" inputMode="tel" defaultValue=${s.whatsapp_number}/></label>
      <label>رسوم التوصيل<input name="fee" type="number" min="0" step="0.01" defaultValue=${s.delivery_fee ?? ''}/></label>
      <label>نبذة عن المحل<textarea name="desc" defaultValue=${s.store_description}></textarea></label>
      <button class="main">حفظ الإعدادات</button></form>
    <form class="card" onSubmit=${shop}>
      <label class="check"><input name="open" type="checkbox" defaultChecked=${s.is_open}/>المحل فاتح وبيستقبل طلبات</label>
      <label>أقل مبلغ للطلب (اختياري)<input name="min" type="number" min="0" step="0.01" defaultValue=${s.min_order ?? ''}/></label>
      <label>توصيل مجاني من مبلغ (اختياري)<input name="free" type="number" min="0" step="0.01" defaultValue=${s.free_delivery_over ?? ''}/></label>
      <label>عنوان البانر<input name="title" maxLength="40" defaultValue=${s.banner_title ?? ''}/></label>
      <label>كلام البانر<input name="text" maxLength="80" defaultValue=${s.banner_text ?? ''}/></label>
      <label>صورة البانر<input name="image" type="file" accept="image/*"/></label>
      <button class="main">حفظ المحل والعروض</button></form>
    <form class="card" onSubmit=${password}>
      <label>كلمة المرور الحالية<input name="old" type="password" required/></label>
      <label>الجديدة<input name="new" type="password" minLength="8" required/></label>
      <button>تغيير كلمة المرور</button></form>
    <button onClick=${backup}>تنزيل نسخة احتياطية (بدون ملفات الصور)</button>
  </div>`;
}
