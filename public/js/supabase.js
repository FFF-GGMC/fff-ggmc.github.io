/* Supabase client + compatibility API for GitHub Pages. */
const GGMC_CONFIG = window.GGMC_SUPABASE_CONFIG || {};
const SUPABASE_URL = GGMC_CONFIG.url || '';
const SUPABASE_PUBLISHABLE_KEY = GGMC_CONFIG.publishableKey || '';
if (!window.supabase) throw new Error('Supabase library failed to load. Check the CDN connection.');
if (!SUPABASE_URL || !SUPABASE_PUBLISHABLE_KEY) {
  document.addEventListener('DOMContentLoaded', () => {
    const notice = document.createElement('div');
    notice.setAttribute('role', 'alert');
    notice.style.cssText = 'margin:24px;padding:18px;border:2px solid #b7791f;border-radius:12px;background:#fff8e6;color:#553c0a;font:16px/1.5 sans-serif';
    notice.textContent = 'Website setup needed: configure your new Supabase URL and publishable key in public/js/config.js.';
    document.body.prepend(notice);
  });
  throw new Error('Missing Supabase configuration. Set GGMC_SUPABASE_CONFIG in public/js/config.js.');
}
const sb = window.supabase.createClient(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY, {
  auth: {
    persistSession: true,
    autoRefreshToken: true,
    detectSessionInUrl: true,
    storage: window.localStorage
  }
});
const MEDIA_BUCKET = 'church-media';
const moduleConfig = window.CHURCH_MODULES || {};
const isAdmin = async () => {
  const { data: { user } } = await sb.auth.getUser();
  if (!user) return false;
  const { data } = await sb.from('profiles').select('role,username').eq('id', user.id).maybeSingle();
  return data?.role === 'admin';
};
const recordsFor = async (module, publicOnly = false) => {
  let q = sb.from('church_records').select('id,module,data,published,created_at').eq('module', module).order('id', { ascending:false });
  if (publicOnly && module !== 'about') q = q.eq('published', true);
  const { data, error } = await q;
  if (error) throw error;
  return (data || []).map(r => ({ ...r.data, id:r.id, published:r.published }));
};
const photoUrl = value => {
  if (!value) return '';
  if (/^(https?:|data:|blob:)/i.test(String(value))) return value;
  return sb.storage.from(MEDIA_BUCKET).getPublicUrl(String(value)).data.publicUrl;
};
const photoList = value => {
  let items = value;
  if (typeof items === 'string') {
    try { items = JSON.parse(items); } catch { items = []; }
  }
  return Array.isArray(items) ? items.map(photoUrl) : [];
};
async function uploadDataUrl(dataUrl) {
  const response = await fetch(dataUrl);
  if (!response.ok) throw new Error('Hindi mabasa ang napiling file.');
  const blob = await response.blob();
  const contentType = blob.type || 'application/octet-stream';
  const ext = contentType.includes('pdf') ? 'pdf'
    : contentType.includes('png') ? 'png'
    : contentType.includes('webp') ? 'webp' : 'jpg';
  const path = `${crypto.randomUUID()}.${ext}`;
  const { error } = await sb.storage.from(MEDIA_BUCKET).upload(path, blob, {
    contentType, upsert:false
  });
  if (error) throw error;
  return path;
}
window.photoUrl = photoUrl;
window.churchApi = async (endpoint, method='GET', body) => {
  const [name, id] = endpoint.split('/');
  if (name === 'me') {
    const { data: sessionData, error: sessionError } = await sb.auth.getSession();
    if (sessionError) throw new Error(`Session error: ${sessionError.message}`);
    let user = sessionData.session?.user || null;
    if (!user) {
      const { data, error } = await sb.auth.getUser();
      if (error) throw new Error(`Hindi ma-verify ang login: ${error.message}`);
      user = data.user;
    }
    if (!user) throw new Error('Walang active login session. Mag-login ulit.');

    const { data:profile, error:pe } = await sb.from('profiles')
      .select('id,username,role').eq('id',user.id).maybeSingle();
    if (pe) throw new Error(`Hindi mabasa ang user profile: ${pe.message}`);
    if (!profile) throw new Error('Walang profile ang account na ito. I-check ang public.profiles table.');

    const role = profile.role === 'admin' ? 'admin' : 'user';
    const mods = Object.fromEntries(Object.entries(moduleConfig)
      .filter(([,m]) => role === 'admin' || m.public));
    return { user:{ id:user.id, username:profile.username || user.email, email:user.email, role }, modules:mods };
  }
  if (name === 'logout') { const {error}=await sb.auth.signOut(); if(error) throw error; return {ok:true}; }
  if (name === 'password') {
    const {current,next}=body||{}; if(String(next||'').length<8) throw new Error('Minimum 8 characters ang bagong password.'); const {data:{user}}=await sb.auth.getUser();
    const {error:check}=await sb.auth.signInWithPassword({email:user.email,password:current}); if(check) throw new Error('Mali ang current password');
    const {error}=await sb.auth.updateUser({password:next}); if(error) throw error; return {ok:true};
  }
  if (name === 'users') throw new Error('Gumawa muna ng user sa Supabase Dashboard > Authentication > Users. Pagkatapos, itakda ang role nito sa profiles bilang admin o user.');
  if (name === 'stats') {
    const [{count:users},{data:rows}] = await Promise.all([
      sb.from('profiles').select('*',{count:'exact',head:true}), sb.from('church_records').select('module,data')
    ]);
    const list = m => (rows||[]).filter(x=>x.module===m).map(x=>x.data);
    const att=list('attendance').filter(a=>!['Absent','Excused'].includes(a.status)).sort((a,b)=>String(a.date||'').localeCompare(String(b.date||'')));
    const people=new Map(att.map(a=>[String(a.name).toLowerCase(),a.type]));
    const sum=a=>a.reduce((x,n)=>x+(+n||0),0), thanks=sum(list('thanksgiving').map(r=>[1,2,3,4,5].filter(w=>r['w'+w]).length*20));
    const pledges=list('pledges'); const core=sum(pledges.filter(x=>x.group==='CORE').map(x=>x.amount)); const officers=sum(pledges.filter(x=>x.group==='OFFICERS').map(x=>x.amount));
    return {'Registered users':users||0,'Total attendees':people.size,'New attendees':[...people.values()].filter(x=>x==='New Attendee').length,'Regular attendees':[...people.values()].filter(x=>x==='Regular Attendee').length,'Upcoming events':list('masterplan').filter(x=>x.status==='Upcoming').length,'Thanksgiving ₱':thanks,'CORE ₱':core,'Officers ₱':officers,'TOTAL FUNDS ₱':thanks+core+officers,'Additional (hiwalay) ₱':sum(list('additional').map(x=>x.amount))};
  }
  if (name === 'logs') { const {data,error}=await sb.from('church_logs').select('*').order('id',{ascending:false}).limit(200); if(error) throw error; return data||[]; }
  if (name === 'photo' && method === 'POST') { const path=await uploadDataUrl(body.data); return {id:path}; }
  if (name === 'home') {
    const names=['sermons','activities','events','about','ministries','leaders','gallery','faq'];
    const results=await Promise.all(names.map(async n=>[n,await recordsFor(n,true)]));
    const d=Object.fromEntries(results); const about={...(d.about[0]||{})};
    ['mimage','yimage'].forEach(k=>{ about[k]=about[k]?photoUrl(about[k]):''; }); const today=new Date().toLocaleDateString('en-CA');
    return {info:{address:about.maddress||'Multipurpose Hall, Avignon St., Goodwill 3, San Antonio, Paranaque City',schedule:about.mtime||'To be announced'},about,
      sermons:d.sermons.map(s=>({...s,image:s.image?photoUrl(s.image):'',hasLesson:!!s.lesson,lesson:s.lesson?photoUrl(s.lesson):''})).sort((a,b)=>String(b.date||'').localeCompare(String(a.date||''))),
      activities:d.activities.map(a=>({...a,images:photoList(a.images)})).sort((a,b)=>String(b.date||'').localeCompare(String(a.date||''))),
      events:d.events.filter(e=>e.date>=today).sort((a,b)=>a.date.localeCompare(b.date)),
      ministries:d.ministries.map(m=>({...m,image:m.image?photoUrl(m.image):''})),
      leaders:d.leaders.map(l=>({...l,image:l.image?photoUrl(l.image):''})),
      gallery:d.gallery.map(g=>({...g,images:photoList(g.images)})),faq:d.faq};
  }
  if (name === 'inbox' && method === 'POST') {
    const kind=body.kind; const module={rsvp:'rsvps',prayer:'prayers',subscribe:'subscribers'}[kind]; if(!module) throw new Error('Invalid request');
    const data={...body}; delete data.kind; data.received=new Date().toISOString();
    if(kind==='subscribe') data.email=String(data.email||'').trim().toLowerCase();
    const {error}=await sb.from('church_records').insert({module,data,published:false}); if(error) throw error; return {ok:true};
  }
  if (name === 'lesson') {
    const {data,error}=await sb.from('church_records').select('data').eq('id',Number(id)).eq('module','sermons').single();
    if(error) throw error; const lesson=data?.data?.lesson; if(!lesson) throw new Error('Walang lesson'); return photoUrl(lesson);
  }
  if (name === 'photo' && method === 'GET') return photoUrl(id);
  if (method === 'GET') return recordsFor(name, !(await isAdmin()));
  if (!(await isAdmin())) throw new Error('Admin lang ang maaaring magbago ng records.');
  if (method === 'POST' || method === 'PUT') {
    const data={...body}; delete data.id;
    for (const [k,v] of Object.entries(data)) {
      if (typeof v==='string' && (v.startsWith('data:image/') || v.startsWith('data:application/pdf'))) data[k]=await uploadDataUrl(v);
      if (k==='images' && Array.isArray(v)) data[k]=await Promise.all(v.map(async x=>typeof x==='string'&&x.startsWith('data:image/')?uploadDataUrl(x):x));
    }
    const row={module:name,data,published:data.published===true};
    const q=method==='POST'?sb.from('church_records').insert(row):sb.from('church_records').update(row).eq('id',Number(id));
    const {error}=await q; if(error) throw error; return {ok:true};
  }
  if (method==='DELETE') { const {error}=await sb.from('church_records').delete().eq('id',Number(id)); if(error) throw error; return {ok:true}; }
  throw new Error('Unsupported request');
};
window.churchPhoto = photoUrl;
