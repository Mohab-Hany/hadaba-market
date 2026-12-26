import React from 'https://esm.sh/react@18.3.1';
import htm from 'https://esm.sh/htm@3.1.1';
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.45.4';
export const html = htm.bind(React.createElement);
export const { useState, useEffect } = React;
export const db = createClient('https://mxwsomcctdvzhwancbsp.supabase.co', 'sb_publishable_5SawqtB-ILeYdifxJXi7dg_3tTSKIll');
export const check = ({ data, error }) => { if (error) throw error; return data; };

// ضغط الصورة ثم رفعها
export async function upload(file) {
  const bmp = await createImageBitmap(file);
  const scale = Math.min(1, 800 / Math.max(bmp.width, bmp.height));
  const c = document.createElement('canvas');
  c.width = bmp.width * scale; c.height = bmp.height * scale;
  c.getContext('2d').drawImage(bmp, 0, 0, c.width, c.height);
  const blob = await new Promise(r => c.toBlob(r, 'image/webp', 0.8));
  const name = crypto.randomUUID() + '.' + blob.type.split('/')[1];
  check(await db.storage.from('images').upload(name, blob, { contentType: blob.type, cacheControl: '31536000' }));
  return db.storage.from('images').getPublicUrl(name).data.publicUrl;
}
export const removeImage = url => url && db.storage.from('images').remove([url.split('/').pop()]);

// الوضع الليلي
const applyTheme = dark => { document.documentElement.dataset.theme = dark ? 'dark' : 'light'; };
let saved; try { saved = localStorage.getItem('theme'); } catch {}
applyTheme(saved ? saved === 'dark' : matchMedia('(prefers-color-scheme: dark)').matches);
export function ThemeButton() {
  const [dark, setDark] = useState(document.documentElement.dataset.theme === 'dark');
  const toggle = () => { applyTheme(!dark); setDark(!dark); try { localStorage.setItem('theme', dark ? 'light' : 'dark'); } catch {} };
  return html`<button type="button" class="theme" onClick=${toggle} aria-label=${dark ? 'الوضع الفاتح' : 'الوضع الليلي'}>${dark ? '☀️' : '🌙'}</button>`;
}
