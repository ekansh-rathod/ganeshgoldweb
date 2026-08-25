'use strict';
/* Ganesh Gold — owner dashboard (#/admin). All state lives on the server. */

let me = null;        // logged-in username
let tab = 'items';
let inbox = [], stats = null, inboxFilter = 'all';

const toastEl = document.getElementById('toast');
let toastT;
function toast(msg){
  toastEl.textContent = msg; toastEl.classList.add('is-on');
  clearTimeout(toastT); toastT = setTimeout(()=>toastEl.classList.remove('is-on'), 2600);
}
const errMsg = (e)=>({
  featured_limit:'The home page shows 8 pieces — unstar one first.',
  image_required:'Choose a photo for this collection.',
  bad_image:'That image could not be read. Try a JPG or PNG under 4 MB.',
  name_required:'Give the collection a name.',
  bad_category:'Pick a category.',
  whatsapp_required:'A WhatsApp number is required.',
  wrong_password:'Current password is incorrect.',
  password_too_short:'Use at least 8 characters.',
  unauthorised:'Session expired — please sign in again.',
  payload_too_large:'That image is too large.',
})[e && e.body && e.body.error] || 'Something went wrong. Please try again.';

async function renderAdmin(){
  renderChrome();
  document.title = 'Owner Dashboard | Ganesh Gold';
  window.scrollTo(0,0);
  try{ me = (await api.get('/session')).user; }catch{ me = null; }
  if(!me){ app.innerHTML = loginView(); bindLogin(); return; }

  app.innerHTML = '<section class="admin"><div class="container">'+
    '<div class="admin__bar"><div><div class="admin__title">Owner Dashboard</div>'+
    '<div class="admin__sub">Signed in as '+esc(me)+' — changes go live immediately.</div></div>'+
    '<div class="btn-row" style="justify-content:flex-end"><a class="btn btn--outline-maroon" href="#/home">View site</a>'+
    '<button class="btn btn--maroon" id="logout">Sign out</button></div></div>'+
    '<div class="tabs">'+
      [['items','Collections'],['contact','Contact Details'],['msg','Enquiry Message'],['inbox','Enquiries'],['stats','Analytics'],['account','Account']]
        .map(([k,l])=>'<button data-tab="'+k+'"'+(tab===k?' class="is-active"':'')+'>'+l+'</button>').join('')+
    '</div><div id="admin-body"><div class="panel"><p class="panel__hint">Loading…</p></div></div></div></section>';

  app.querySelector('.tabs').addEventListener('click', e=>{
    const b = e.target.closest('button'); if(!b) return; tab = b.dataset.tab; renderAdmin();
  });
  document.getElementById('logout').addEventListener('click', async ()=>{
    await api.post('/logout'); me = null; location.hash = '#/home';
  });
  renderTab();
}

/* ---------- login ---------- */
function loginView(){
  return '<section class="admin"><div class="container"><div class="gate">'+
    '<h3 style="font-family:var(--font-serif);font-size:24px;color:var(--maroon);margin-bottom:6px">Owner Sign In</h3>'+
    '<p class="panel__hint">This area is for the shop owner.</p>'+
    '<div class="field"><label for="lg-u">Username</label><input id="lg-u" type="text" autocomplete="username"></div>'+
    '<div class="field"><label for="lg-p">Password</label><input id="lg-p" type="password" autocomplete="current-password"></div>'+
    '<button class="btn btn--maroon" id="lg-go" style="width:100%">Sign in</button>'+
    '<p class="form-note" id="lg-msg"></p></div></div></section>';
}
function bindLogin(){
  const go = async ()=>{
    const msg = document.getElementById('lg-msg');
    msg.textContent = 'Checking…';
    try{
      await api.post('/login', {username:document.getElementById('lg-u').value.trim(),
                                password:document.getElementById('lg-p').value});
      renderAdmin();
    }catch(e){
      msg.textContent = e.status===429
        ? 'Too many attempts. Try again in 15 minutes.'
        : 'Incorrect username or password.';
    }
  };
  document.getElementById('lg-go').addEventListener('click', go);
  document.getElementById('lg-p').addEventListener('keydown', e=>{ if(e.key==='Enter') go(); });
}

async function renderTab(){
  const body = document.getElementById('admin-body');
  try{
    if(tab==='items'){ await refresh(); body.innerHTML = itemsTab(); bindItems(); }
    if(tab==='contact'){ await refresh(); body.innerHTML = contactTab(); bindContact(); }
    if(tab==='msg'){ await refresh(); body.innerHTML = msgTab(); bindMsg(); }
    if(tab==='inbox'){ inbox = await api.get('/wholesale?status='+inboxFilter); body.innerHTML = inboxTab(); bindInbox(); }
    if(tab==='stats'){ stats = await api.get('/stats'); body.innerHTML = statsTab(); }
    if(tab==='account'){ body.innerHTML = accountTab(); bindAccount(); }
  }catch(e){
    if(e.status===401){ me=null; app.innerHTML = loginView(); bindLogin(); return; }
    body.innerHTML = '<div class="panel"><p class="panel__hint">Could not load. Please refresh.</p></div>';
  }
}

/* ---------- collections ---------- */
function itemsTab(){
  const rows = DATA.items.map((it,i)=>`<div class="row" data-id="${it.id}" data-i="${i}">
    <img class="row__img" src="${esc(it.image)}" alt="">
    <div><div class="row__meta">${catLabel(it.cat)}</div><div class="row__name">${esc(it.name)}</div></div>
    <div class="row__acts">
      <button class="iconbtn" data-act="feature" title="${it.featured?'On the home page':'Not on the home page'}"><span class="star" style="color:${it.featured?'var(--gold)':'var(--line)'}">&#9733;</span></button>
      <button class="iconbtn" data-act="up" ${i===0?'disabled':''} title="Move up"><svg viewBox="0 0 24 24" stroke-linecap="round" stroke-linejoin="round"><path d="M12 19V5M5 12l7-7 7 7"/></svg></button>
      <button class="iconbtn" data-act="down" ${i===DATA.items.length-1?'disabled':''} title="Move down"><svg viewBox="0 0 24 24" stroke-linecap="round" stroke-linejoin="round"><path d="M12 5v14M19 12l-7 7-7-7"/></svg></button>
      <button class="iconbtn" data-act="edit" title="Edit"><svg viewBox="0 0 24 24" stroke-linecap="round" stroke-linejoin="round"><path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4z"/></svg></button>
      <button class="iconbtn iconbtn--danger" data-act="del" title="Delete"><svg viewBox="0 0 24 24" stroke-linecap="round" stroke-linejoin="round"><path d="M3 6h18M8 6V4h8v2M19 6l-1 14H6L5 6"/></svg></button>
    </div></div>`).join('');
  return '<div class="panel"><h3>Collections</h3>'+
    '<p class="panel__hint">The star marks the eight pieces shown on the home page. The order here is the order customers see.</p>'+
    '<button class="btn btn--maroon" id="add-item" style="margin-bottom:20px">+ Add collection</button>'+
    (rows||'<p class="panel__hint">No collections yet — add your first one.</p>')+'</div>';
}

function bindItems(){
  document.getElementById('add-item').addEventListener('click', ()=>openEditor(null));
  document.querySelectorAll('#admin-body .row').forEach(row=>{
    row.addEventListener('click', async e=>{
      const b = e.target.closest('button'); if(!b) return;
      const i = +row.dataset.i, id = row.dataset.id, it = DATA.items[i];
      try{
        if(b.dataset.act==='edit') return openEditor(i);
        if(b.dataset.act==='del'){
          if(!confirm('Delete "'+it.name+'"? This cannot be undone.')) return;
          await api.del('/items/'+id); toast('Collection deleted');
        }
        if(b.dataset.act==='feature'){
          await api.put('/items/'+id, {...it, featured:!it.featured});
          toast(!it.featured?'Added to home page':'Removed from home page');
        }
        if(b.dataset.act==='up'||b.dataset.act==='down'){
          const j = b.dataset.act==='up' ? i-1 : i+1;
          const ids = DATA.items.map(x=>x.id);
          [ids[i],ids[j]] = [ids[j],ids[i]];
          await api.post('/items/reorder', {ids}); toast('Reordered');
        }
        await renderTab();
      }catch(err){ toast(errMsg(err)); }
    });
  });
}

function openEditor(index){
  const it = index==null
    ? {id:null, cat:'kolhapuri', name:'', desc:'', image:'', featured:false, msg:''}
    : JSON.parse(JSON.stringify(DATA.items[index]));
  const opts = CATS.filter(c=>c[0]!=='all')
    .map(([k,v])=>`<option value="${k}"${it.cat===k?' selected':''}>${v}</option>`).join('');

  const wrap = document.createElement('div');
  wrap.className = 'modal';
  wrap.innerHTML = `<div class="modal__box">
    <h3>${index==null?'Add collection':'Edit collection'}</h3>
    <div class="grid2">
      <div class="stack">
        <img class="thumb" id="ed-thumb" src="${esc(it.image)}" alt="">
        <label class="btn btn--outline-maroon" style="cursor:pointer">Choose photo
          <input type="file" id="ed-file" accept="image/*" hidden></label>
        <p class="panel__hint" style="margin:0">Square photos look best. Large files are resized before upload.</p>
      </div>
      <div>
        <div class="field"><label for="ed-name">Name</label><input id="ed-name" type="text" value="${esc(it.name)}" placeholder="e.g. Kolhapuri Solid Saaj"></div>
        <div class="field"><label for="ed-cat">Category</label>
          <select id="ed-cat" style="width:100%;min-height:48px;padding:13px 15px;font:inherit;font-size:15px;background:var(--cream);border:1px solid var(--line)">${opts}</select></div>
        <div class="field"><label class="switch"><input type="checkbox" id="ed-feat"${it.featured?' checked':''}> Show on home page</label></div>
      </div>
    </div>
    <div class="field"><label for="ed-desc">Description</label><textarea id="ed-desc" placeholder="Describe the piece — materials, stones, styling.">${esc(it.desc)}</textarea></div>
    <div class="field"><label for="ed-msg">Custom enquiry message <span style="font-weight:400;color:var(--ink-soft)">(optional)</span></label>
      <textarea id="ed-msg" style="min-height:80px" placeholder="Leave blank to use your default message">${esc(it.msg)}</textarea></div>
    <div class="btn-row" style="justify-content:flex-end;margin-top:10px">
      <button class="btn btn--outline-maroon" id="ed-cancel">Cancel</button>
      <button class="btn btn--maroon" id="ed-save">${index==null?'Add collection':'Save changes'}</button>
    </div></div>`;
  document.body.appendChild(wrap);
  document.body.style.overflow = 'hidden';

  let imageData = '';
  document.getElementById('ed-file').addEventListener('change', async e=>{
    const f = e.target.files[0]; if(!f) return;
    try{ imageData = await shrink(f); document.getElementById('ed-thumb').src = imageData; }
    catch{ toast('Could not read that image'); }
  });

  const close = ()=>{ wrap.remove(); document.body.style.overflow=''; };
  document.getElementById('ed-cancel').addEventListener('click', close);
  wrap.addEventListener('click', e=>{ if(e.target===wrap) close(); });

  document.getElementById('ed-save').addEventListener('click', async ()=>{
    const payload = {
      cat: document.getElementById('ed-cat').value,
      name: document.getElementById('ed-name').value.trim(),
      desc: document.getElementById('ed-desc').value.trim(),
      msg: document.getElementById('ed-msg').value.trim(),
      featured: document.getElementById('ed-feat').checked,
      image: it.image,
    };
    if(imageData) payload.imageData = imageData;
    if(!payload.name){ toast('Give the collection a name'); return; }
    if(!payload.image && !imageData){ toast('Choose a photo'); return; }
    const btn = document.getElementById('ed-save');
    btn.disabled = true; btn.textContent = 'Saving…';
    try{
      if(index==null) await api.post('/items', payload);
      else await api.put('/items/'+it.id, payload);
      toast(index==null?'Collection added':'Collection updated');
      close(); await renderTab();
    }catch(err){
      toast(errMsg(err)); btn.disabled = false; btn.textContent = index==null?'Add collection':'Save changes';
    }
  });
}

/* Resize in the browser so uploads stay small. */
function shrink(file, max=900, q=.78){
  return new Promise((res,rej)=>{
    const fr = new FileReader();
    fr.onerror = rej;
    fr.onload = ()=>{
      const im = new Image();
      im.onerror = rej;
      im.onload = ()=>{
        const s = Math.min(1, max/Math.max(im.width, im.height));
        const cv = document.createElement('canvas');
        cv.width = Math.round(im.width*s); cv.height = Math.round(im.height*s);
        cv.getContext('2d').drawImage(im, 0, 0, cv.width, cv.height);
        res(cv.toDataURL('image/jpeg', q));
      };
      im.src = fr.result;
    };
    fr.readAsDataURL(file);
  });
}

/* ---------- contact ---------- */
function contactTab(){
  const f = (id,label,val,hint)=>`<div class="field"><label for="${id}">${label}</label>
    <input id="${id}" type="text" value="${esc(val)}">${hint?`<p class="field__hint">${hint}</p>`:''}</div>`;
  return '<div class="panel"><h3>Contact Details</h3>'+
    '<p class="panel__hint">Used in the top bar, header, footer and Contact page. Changing the WhatsApp number updates every Enquire button.</p>'+
    '<div class="grid2">'+f('ct-landline','Landline',C.landline)+f('ct-mobile','Mobile',C.mobile)+'</div>'+
    f('ct-wa','WhatsApp number',C.whatsapp,'Include the country code, e.g. +91 70201 26801.')+
    '<div class="field"><label for="ct-addr">Address</label><textarea id="ct-addr" style="min-height:90px">'+esc(C.address)+'</textarea><p class="field__hint">Line breaks are kept. This also sets the map on the Contact page.</p></div>'+
    '<div class="field"><label for="ct-hours">Working hours</label><textarea id="ct-hours" style="min-height:80px">'+esc(C.hours)+'</textarea></div>'+
    '<button class="btn btn--maroon" id="ct-save">Save contact details</button></div>';
}
function bindContact(){
  document.getElementById('ct-save').addEventListener('click', async ()=>{
    try{
      DATA.contact = await api.put('/contact', {
        landline:document.getElementById('ct-landline').value.trim(),
        mobile:document.getElementById('ct-mobile').value.trim(),
        whatsapp:document.getElementById('ct-wa').value.trim(),
        address:document.getElementById('ct-addr').value.trim(),
        hours:document.getElementById('ct-hours').value.trim(),
      });
      renderChrome(); toast('Contact details saved');
    }catch(e){ toast(errMsg(e)); }
  });
}

/* ---------- enquiry message ---------- */
function msgTab(){
  const sample = DATA.items[0] || {name:'Kolhapuri Solid Saaj'};
  return '<div class="panel"><h3>Enquiry Message</h3>'+
    '<p class="panel__hint">When a customer taps <b>Enquire on WhatsApp</b>, their chat opens with this message already typed — they just press send. Use <span class="token">{product}</span> and the collection name is filled in automatically.</p>'+
    '<div class="field"><label for="m-prod">Message for a specific collection</label>'+
    '<textarea id="m-prod" style="min-height:110px">'+esc(DATA.enquiry.product)+'</textarea></div>'+
    '<div class="field"><label>Preview</label><div class="preview" id="m-prev"></div>'+
    '<p class="field__hint">Shown for "'+esc(sample.name)+'".</p></div>'+
    '<div class="field"><label for="m-gen">General message</label>'+
    '<textarea id="m-gen" style="min-height:90px">'+esc(DATA.enquiry.general)+'</textarea>'+
    '<p class="field__hint">Used by the WhatsApp buttons in the header, top bar and custom-order sections.</p></div>'+
    '<button class="btn btn--maroon" id="m-save">Save messages</button></div>';
}
function bindMsg(){
  const ta = document.getElementById('m-prod'), pv = document.getElementById('m-prev');
  const sample = DATA.items[0] || {name:'Kolhapuri Solid Saaj'};
  const upd = ()=>{ pv.textContent = ta.value.replace(/\{product\}/gi, sample.name) || '(empty)'; };
  ta.addEventListener('input', upd); upd();
  document.getElementById('m-save').addEventListener('click', async ()=>{
    try{
      DATA.enquiry = await api.put('/enquiry', {product:ta.value.trim(), general:document.getElementById('m-gen').value.trim()});
      renderChrome(); toast('Enquiry messages saved');
    }catch(e){ toast(errMsg(e)); }
  });
}

/* ---------- wholesale inbox ---------- */
function inboxTab(){
  const chips = [['all','All'],['new','New'],['contacted','Contacted'],['closed','Closed']]
    .map(([k,l])=>`<button class="btn ${inboxFilter===k?'btn--maroon':'btn--outline-maroon'}" data-f="${k}" style="min-height:40px;padding:8px 16px;font-size:13px">${l}</button>`).join('');
  const rows = inbox.map(w=>`<div class="row" style="grid-template-columns:1fr auto" data-id="${w.id}">
    <div>
      <div class="row__meta">${esc(w.created_at)} · ${esc(w.business_type||'—')} · <b style="color:var(--maroon)">${esc(w.status)}</b></div>
      <div class="row__name">${esc(w.name)}${w.business?' — '+esc(w.business):''}</div>
      <div style="font-size:14px;color:var(--ink-soft);margin-top:4px">
        ${esc(w.city||'')} ${w.phone?'· <a href="tel:'+esc(TEL(w.phone))+'">'+esc(w.phone)+'</a>':''}
        ${w.whatsapp?'· <a href="https://wa.me/'+digits(w.whatsapp)+'" target="_blank" rel="noopener">WhatsApp</a>':''}
      </div>
      ${w.products?'<div style="font-size:14px;color:var(--ink-soft);margin-top:4px">Interested in: '+esc(w.products)+'</div>':''}
      ${w.message?'<div class="preview" style="margin-top:8px">'+esc(w.message)+'</div>':''}
    </div>
    <div class="row__acts">
      <button class="iconbtn" data-act="contacted" title="Mark contacted">✓</button>
      <button class="iconbtn" data-act="closed" title="Mark closed">•</button>
      <button class="iconbtn iconbtn--danger" data-act="del" title="Delete"><svg viewBox="0 0 24 24" stroke-linecap="round" stroke-linejoin="round"><path d="M3 6h18M8 6V4h8v2M19 6l-1 14H6L5 6"/></svg></button>
    </div></div>`).join('');
  return '<div class="panel"><h3>Wholesale Enquiries</h3>'+
    '<p class="panel__hint">Everyone who submits the wholesale form on your site appears here.</p>'+
    '<div class="btn-row" style="justify-content:flex-start;margin-bottom:18px">'+chips+'</div>'+
    (rows||'<p class="panel__hint">No enquiries yet.</p>')+'</div>';
}
function bindInbox(){
  document.querySelectorAll('#admin-body [data-f]').forEach(b=>
    b.addEventListener('click', ()=>{ inboxFilter = b.dataset.f; renderTab(); }));
  document.querySelectorAll('#admin-body .row').forEach(row=>{
    row.addEventListener('click', async e=>{
      const b = e.target.closest('button[data-act]'); if(!b) return;
      try{
        if(b.dataset.act==='del'){
          if(!confirm('Delete this enquiry?')) return;
          await api.del('/wholesale/'+row.dataset.id);
        } else {
          await api.put('/wholesale/'+row.dataset.id, {status:b.dataset.act});
        }
        renderTab();
      }catch(err){ toast(errMsg(err)); }
    });
  });
}

/* ---------- analytics ---------- */
function statsTab(){
  const c = stats.clicks;
  const max = Math.max(1, ...c.byDay.map(d=>d.n));
  const bars = c.byDay.map(d=>
    `<div title="${d.day}: ${d.n}" style="flex:1;min-width:4px;height:${Math.max(3, Math.round(d.n/max*90))}px;background:var(--gold);opacity:.85"></div>`).join('');
  const top = c.byItem.map(r=>`<div class="row" style="grid-template-columns:1fr auto;padding:10px 12px">
    <div class="row__name" style="font-size:15px">${esc(r.name||'—')}</div>
    <div style="font-weight:600;color:var(--maroon)">${r.n}</div></div>`).join('');
  const stat = (l,v)=>`<div class="panel" style="padding:20px"><div class="row__meta">${l}</div>
    <div style="font-family:var(--font-serif);font-size:30px;color:var(--maroon)">${v}</div></div>`;
  return '<div class="grid2" style="margin-bottom:20px">'+
      stat('Enquiry clicks · 30 days', c.last30)+stat('Enquiry clicks · all time', c.total)+
    '</div><div class="grid2" style="margin-bottom:20px">'+
      stat('Collections live', stats.items)+stat('New wholesale enquiries', stats.newEnquiries)+
    '</div>'+
    '<div class="panel" style="margin-bottom:20px"><h3>Last 30 days</h3>'+
    '<div style="display:flex;align-items:flex-end;gap:2px;height:100px;margin-top:14px">'+(bars||'<p class="panel__hint">No clicks yet.</p>')+'</div></div>'+
    '<div class="panel"><h3>Most enquired pieces</h3><p class="panel__hint">Last 30 days. '+c.general+' general WhatsApp clicks in the same period.</p>'+
    (top||'<p class="panel__hint">No product enquiries yet.</p>')+'</div>';
}

/* ---------- account ---------- */
function accountTab(){
  return '<div class="panel"><h3>Change Password</h3>'+
    '<p class="panel__hint">Signed in as <b>'+esc(me)+'</b>.</p>'+
    '<div class="field"><label for="ac-cur">Current password</label><input id="ac-cur" type="password" autocomplete="current-password"></div>'+
    '<div class="field"><label for="ac-new">New password</label><input id="ac-new" type="password" autocomplete="new-password"><p class="field__hint">At least 8 characters.</p></div>'+
    '<button class="btn btn--maroon" id="ac-save">Update password</button></div>';
}
function bindAccount(){
  document.getElementById('ac-save').addEventListener('click', async ()=>{
    try{
      await api.put('/password', {current:document.getElementById('ac-cur').value,
                                  next:document.getElementById('ac-new').value});
      document.getElementById('ac-cur').value=''; document.getElementById('ac-new').value='';
      toast('Password updated');
    }catch(e){ toast(errMsg(e)); }
  });
}
