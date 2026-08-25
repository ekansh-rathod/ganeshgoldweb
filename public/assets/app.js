'use strict';
/* Ganesh Gold — public site. Data comes from the server (/api/site). */

const PAGES = [['home','Home'],['about','About Us'],['collections','Collections'],['wholesale','Wholesale'],['reviews','Reviews'],['contact','Contact Us']];
const CATS = [['all','All Collections'],['kolhapuri','Kolhapuri Classics'],['tik','Tik Jewellery'],['necklaces','Necklaces &amp; Malas'],['ear','Ear Jewellery'],['light','Lightweight Jewellery'],['bangles','Bangles &amp; Kada']];

let DATA = { contact:{}, enquiry:{}, items:[] };
let C = {};
let WA = '';

/* ---------- api ---------- */
const api = {
  async get(p){ const r = await fetch('/api'+p, {credentials:'same-origin'});
    if(!r.ok) throw Object.assign(new Error('request_failed'), {status:r.status, body:await r.json().catch(()=>({}))});
    return r.status===204 ? null : r.json(); },
  async send(method,p,body){
    const r = await fetch('/api'+p, {method, credentials:'same-origin',
      headers:{'Content-Type':'application/json'}, body: body===undefined?undefined:JSON.stringify(body)});
    if(!r.ok) throw Object.assign(new Error('request_failed'), {status:r.status, body:await r.json().catch(()=>({}))});
    return r.status===204 ? null : r.json().catch(()=>null); },
  post:(p,b)=>api.send('POST',p,b), put:(p,b)=>api.send('PUT',p,b), del:(p)=>api.send('DELETE',p),
};

/* ---------- helpers ---------- */
const svgPhone='<svg class="icon" viewBox="0 0 24 24" stroke-linecap="round" stroke-linejoin="round"><path d="M22 16.9v3a2 2 0 0 1-2.2 2 19.8 19.8 0 0 1-8.6-3.1 19.5 19.5 0 0 1-6-6A19.8 19.8 0 0 1 2.1 4.2 2 2 0 0 1 4.1 2h3a2 2 0 0 1 2 1.7c.1 1 .4 1.9.7 2.8a2 2 0 0 1-.5 2.1L8.1 9.9a16 16 0 0 0 6 6l1.3-1.3a2 2 0 0 1 2.1-.4c.9.3 1.8.6 2.8.7a2 2 0 0 1 1.7 2z"/></svg>';
const svgWA='<svg class="icon" viewBox="0 0 24 24" stroke-linecap="round" stroke-linejoin="round"><path d="M21 11.5a8.4 8.4 0 0 1-9 8.4 8.5 8.5 0 0 1-3.9-.9L3 20.5l1.5-4.4A8.4 8.4 0 0 1 12.5 3a8.4 8.4 0 0 1 8.5 8.5z"/></svg>';
const svgCheck='<svg viewBox="0 0 24 24" stroke-linecap="round" stroke-linejoin="round"><path d="M20 6L9 17l-5-5"/></svg>';
const div='<div class="divider"><i></i></div>';

const esc=s=>String(s==null?'':s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const br=s=>esc(s).replace(/\n/g,'<br>');
const TEL=s=>String(s||'').replace(/[^\d+]/g,'');
const digits=s=>String(s||'').replace(/\D/g,'');
const catLabel=k=>{const f=CATS.find(c=>c[0]===k);return f?f[1]:'COLLECTION'};
const featured=()=>DATA.items.filter(i=>i.featured).slice(0,8);
const usedCats=()=>{const used=new Set(DATA.items.map(i=>i.cat));return CATS.filter(([k])=>k==='all'||used.has(k))};

/* The message the owner writes in the dashboard; {product} becomes the name. */
function enqText(it){
  const t=(it&&it.msg&&it.msg.trim())?it.msg:(DATA.enquiry.product||'');
  return t.replace(/\{product\}/gi, it?it.name:'').replace(/\s+/g,' ').trim();
}
const enq=it=>WA+'?text='+encodeURIComponent(enqText(it));
const gEnq=()=>WA+'?text='+encodeURIComponent(DATA.enquiry.general||'');

const card=(it,showMeta)=>`<article class="card reveal" data-category="${it.cat}" data-id="${it.id}" data-name="${esc(it.name)}">
<div class="card__media"><img src="${esc(it.image)}" alt="${esc(it.name)}" loading="lazy"></div>
<div class="card__body">${showMeta?`<p class="card__cat">${catLabel(it.cat)}</p>`:''}<h3 class="card__title">${esc(it.name)}</h3>
${showMeta&&it.desc?`<p class="card__desc">${esc(it.desc)}</p>`:''}
<a class="card__link" href="${enq(it)}" target="_blank" rel="noopener">${svgWA}Enquire on WhatsApp</a></div></article>`;

const careGrid=()=>CARE.map(([t,p,d])=>`<article class="tile reveal"><div class="tile__icon"><svg viewBox="0 0 24 24" stroke-linecap="round" stroke-linejoin="round">${p}</svg></div><h3>${t}</h3><p>${d}</p></article>`).join('');
const pageHero=(e,h,l)=>`<section class="page-hero"><div class="container"><p class="eyebrow">${e}</p><h1>${h}</h1>${div}<p>${l}</p></div></section>`;
const careSection=()=>`<section class="section section--cream"><div class="container"><div class="reveal"><p class="eyebrow">Jewellery Care</p><h2 class="section-title">Caring for Your Gold Jewellery</h2>${div}<p class="lede" style="margin-bottom:52px">With the right care, your Maharashtrian gold jewellery will retain its beauty and value for generations. Follow these simple tips to preserve the lustre and longevity of every piece.</p></div><div class="grid-3">${careGrid()}</div></div></section>`;
const CARE=[
['Avoid Chemicals','<path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/><path d="M9.5 9.5l5 5M14.5 9.5l-5 5"/>','Keep gold jewellery away from perfumes, cosmetics, detergents, and household cleaners. Chemicals can dull the surface and affect the shine of your ornaments.'],
['Keep Dry','<path d="M12 3s5 5.6 5 9a5 5 0 0 1-10 0c0-3.4 5-9 5-9z"/>','Remove jewellery before bathing, swimming, or washing hands. Prolonged exposure to water and moisture can weaken delicate threading and clasps over time.'],
['Clean Gently','<path d="M12 2l2.4 5.6L20 10l-5.6 2.4L12 18l-2.4-5.6L4 10l5.6-2.4z"/><path d="M18 16l1 2.2L21 19l-2 .8L18 22l-1-2.2L15 19l2-.8z"/>','Use a soft, dry cloth to wipe your jewellery after each use. For a deeper clean, use warm water with mild soap and a soft brush — never use abrasive materials.'],
['Store Separately','<rect x="3" y="7" width="18" height="13" rx="1.5"/><path d="M3 12h18M10 7V4h4v3"/>','Store each piece individually in a soft cloth pouch or a lined jewellery box to prevent scratches and tangling, especially for delicate items like Thushi and Saaj.'],
['Avoid Friction','<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>','Remove jewellery during physical activity or heavy work. Friction and impact can bend delicate gold work and loosen stones or beads over time.'],
['Professional Polish','<circle cx="12" cy="12" r="9"/><path d="M8.5 12.5l2.5 2.5 4.5-5"/>','Bring your jewellery to Ganesh Gold once a year for a professional cleaning and polish. This restores the original lustre and keeps your pieces looking new for generations.']];

const PILLARS=[
['Our Legacy','For 35 years, Ganesh Gold has stood as a cornerstone of Kolhapur\'s jewellery heritage. What began as a small workshop driven by passion has grown into a respected name trusted by families, retailers, and jewellers across Maharashtra. Our legacy is built on consistency, authenticity, and an unwavering commitment to the art of traditional gold jewellery.'],
['Our Craftsmanship','Every piece at Ganesh Gold is the result of meticulous handwork, from the initial wax modelling to detailed engraving, careful setting, and final polishing. Our artisans carry forward techniques passed down through generations, ensuring that each ornament reflects the precision and artistry that defines true Maharashtrian craftsmanship.'],
['Our Trust','Trust is the foundation of Ganesh Gold. We believe in transparent dealings, hallmarked gold purity, fair pricing, and honest service. For three decades, families and businesses have chosen us because they know that a Ganesh Gold ornament carries not just beauty, but integrity and reliability in every gram.'],
['Our Specialization in Maharashtrian Jewellery','From the iconic Kolhapuri Saaj and Thushi to elegant tik designs, wax creations, and lightweight pieces, our specialization lies in preserving and innovating within the rich Maharashtrian jewellery tradition. We offer a collection that honours heritage while meeting the evolving tastes of modern customers.']];

const TIMELINE=[
['1990','The Beginning','Ganesh Gold was founded as a small workshop in Kolhapur, driven by a passion for traditional Maharashtrian gold jewellery.'],
['1997','Growing Trust','Expanded our presence, earning the trust of local families and retailers across Kolhapur and neighbouring regions.'],
['2005','Crafting Excellence','Mastered the art of Kolhapuri Saaj, Thushi, and wax-cast designs, becoming a sought-after name for authentic craftsmanship.'],
['2012','Wholesale Expansion','Extended our services to wholesale partners, supplying finely crafted pieces to jewellers across Maharashtra.'],
['2018','Modern Heritage','Blended traditional techniques with contemporary lightweight designs, appealing to a new generation of customers.'],
['2025','35 Years of Trust','Celebrating three and a half decades of purity, craftsmanship, and lasting relationships with families and businesses alike.']];

const PROCESS=[
['01','Design &amp; Wax Modelling','Master craftsmen hand-carve a detailed wax model, shaping every motif and curve that defines the traditional Maharashtrian design.'],
['02','Mould Creation','The wax model is encased in a heat-resistant investment mould. Once set, the mould is heated to melt away the wax, leaving a perfect negative impression.'],
['03','Gold Casting','Pure, hallmarked gold is melted and poured into the hollow mould. As it cools, the liquid gold takes the exact shape of the original wax design.'],
['04','Finishing &amp; Polishing','The cast piece is carefully removed, filed, and polished by hand. Artisans refine every detail, add textures, and set stones where the design calls for them.'],
['05','Hallmarking &amp; Quality Check','Each finished ornament is verified for gold purity and hallmarked, ensuring authenticity and trust in every gram before it reaches you.']];

const WHY=['35+ Years of Legacy','Traditional Kolhapuri Expertise','Trusted by Retailers and Families','Wholesale and Retail Service','Custom Orders Accepted','Quality and Purity Focused'];

const BENEFITS=['Competitive wholesale pricing','Direct manufacturer advantage','Traditional Kolhapuri jewellery expertise','Large Maharashtrian jewellery collection','Custom orders accepted','Lightweight jewellery options','Reliable service and support','35 years of trusted legacy'];

const REVIEWS=[
['We have trusted Ganesh Gold for years because of their quality, designs, and service.','Dhairya','Pune'],
['The lightweight Kolhapuri collection is perfect for today\'s customers. Traditional look with comfortable wear.','Vijay','Kolhapur'],
['The craftsmanship is beautiful. Ganesh Gold keeps the traditional Maharashtrian jewellery style alive with excellent finishing.','Rajeev','Kolhapur']];

const TRUST=['35+ Years of Legacy','Hallmarked Gold Purity','Direct Manufacturer','Wholesale Expertise','Custom Orders','Traditional Maharashtrian Designs','Trusted Quality'];
const VIEWS = {
home: () => `
<section class="hero">
<div class="hero__media"><img src="assets/img/hero.jpg" alt="Traditional Kolhapuri gold necklace with Lakshmi coin drops, jhumka earrings and maang tikka set, displayed on maroon velvet"></div>
<div class="hero__veil"></div><div class="hero__veil hero__veil--side"></div>
<div class="hero__frame hero__frame--outer"></div><div class="hero__frame hero__frame--inner"></div>
<div class="hero__inner">
<span class="hero__badge">Since 1990 — Kolhapur, Maharashtra</span>
<h1 class="hero__title">Celebrating 35 Years of Trust, Craftsmanship &amp; Timeless Elegance</h1>${div}
<p class="hero__text">For over three decades, Ganesh Gold has been preserving the beauty of Maharashtrian jewellery through trusted purity, fine craftsmanship, and timeless Kolhapuri designs.</p>
<p class="hero__tagline">Heritage Crafted. Luxury Preserved.</p>
<div class="btn-row"><a class="btn btn--gold" href="#/collections">Explore Collections</a>
<a class="btn btn--outline-gold" href="${WA}" target="_blank" rel="noopener">${svgWA}WhatsApp Us</a>
<a class="btn btn--outline-gold" href="tel:${TEL(C.mobile)}">${svgPhone}Call: ${C.mobile}</a></div></div></section>

<section class="trust" aria-label="Our strengths"><div class="trust__track">${(TRUST.concat(TRUST)).map(t=>`<span>${t}</span>`).join('')}</div></section>

<section class="section section--cream"><div class="container reveal"><p class="eyebrow">Our Commitment</p><h2 class="section-title">Our Promise</h2>${div}
<p class="lede">At Ganesh Gold, every ornament is crafted with dedication, precision, and respect for tradition. We promise authentic Maharashtrian craftsmanship, trusted quality, elegant finishing, transparent service, and timeless designs that become part of your family's story. For 35 years, our commitment has remained the same — to create jewellery that carries trust, beauty, and heritage in every detail.</p></div></section>

<section class="section section--cream" style="padding-top:0"><div class="container">
<div class="reveal"><p class="eyebrow">Curated Collection</p><h2 class="section-title">Special Collections</h2>${div}</div>
<div class="grid-collections">${featured().map(it=>card(it,false)).join('')}</div>
<div class="btn-row" style="margin-top:48px"><a class="btn btn--maroon" href="#/collections">View All Collections</a></div></div></section>

<section class="section section--maroon"><div class="container"><div class="split reveal">
<div class="split__media"><img src="assets/img/craft.jpg" alt="Artisan hand-shaping a wax model for traditional gold casting" loading="lazy"></div>
<div><p class="eyebrow">Craftsmanship</p><h2 class="section-title">The Art of Making</h2>${div}
<p>Every Ganesh Gold creation begins with inspiration from Maharashtra's rich cultural heritage. From wax modelling and detailed design work to careful finishing and final quality checking, every piece goes through a thoughtful journey before it reaches our customers. Our jewellery is not just made to be worn. It is crafted to be remembered.</p></div></div></div></section>

<section class="section section--cream"><div class="container reveal"><p class="eyebrow">For Everyone</p>
<h2 class="section-title">For Retail Customers, Jewellers &amp; Wholesale Partners</h2>${div}
<p class="lede">Whether you are looking for traditional Maharashtrian jewellery for a special occasion or searching for a trusted wholesale partner, Ganesh Gold brings together 35 years of craftsmanship, collection variety, and reliable service.</p>
<div class="btn-row" style="margin-top:36px"><a class="btn btn--maroon" href="#/collections">Explore Collections</a>
<a class="btn btn--soft" href="#/wholesale">Wholesale Inquiry</a>
<a class="btn btn--outline-maroon" href="${WA}" target="_blank" rel="noopener">${svgWA}WhatsApp Us</a></div></div></section>

<section class="section section--maroon"><div class="container">
<div class="reveal"><p class="eyebrow">Testimonials</p><h2 class="section-title">What Our Clients Say</h2>${div}</div>
<div class="grid-3">${REVIEWS.map(([t,n,l])=>`<blockquote class="quote reveal"><div class="quote__mark">&ldquo;</div><div class="quote__stars">&#9733; &#9733; &#9733; &#9733; &#9733;</div><p class="quote__text">${t}</p><div class="quote__by">— ${n}</div><div class="quote__loc">${l}</div></blockquote>`).join('')}</div>
<div class="btn-row" style="margin-top:44px"><a class="btn btn--gold" href="#/reviews">Read All Reviews</a><a class="btn btn--outline-gold" href="#/reviews">Write a Review</a></div></div></section>

${careSection()}

<section class="section section--cream" style="padding-top:0"><div class="container"><div class="cta-panel reveal">
<h2>Experience 35 Years of Ganesh Gold Legacy</h2>${div}
<p>Contact us today for authentic Maharashtrian jewellery collections crafted with trust, craftsmanship, and timeless elegance.</p>
<div class="btn-row"><a class="btn btn--maroon" href="tel:${TEL(C.mobile)}">${svgPhone}Call: ${C.mobile}</a>
<a class="btn btn--outline-maroon" href="tel:${TEL(C.landline)}">${svgPhone}Landline: ${C.landline}</a>
<a class="btn btn--soft" href="${WA}" target="_blank" rel="noopener">${svgWA}WhatsApp Now</a></div></div></div></section>`,

about: () => pageHero('Our Story','About Ganesh Gold','35 Years of Maharashtrian Jewellery Excellence') + `
<section class="section section--cream"><div class="container reveal">
<p class="lede">Ganesh Gold Kolhapur has been a trusted name in traditional Maharashtrian and Kolhapuri gold jewellery for over three decades. Built on trust, craftsmanship, and timeless elegance, Ganesh Gold continues to preserve the beauty of Maharashtra's jewellery heritage through carefully crafted designs and dependable service.</p>
<p class="lede" style="margin-top:20px">Our collection reflects the richness of Kolhapuri tradition, from classic Saaj and Thushi designs to elegant lightweight jewellery, wax pieces, tik designs, malas, and bridal-inspired creations.</p>
<p class="lede" style="margin-top:20px">For 35 years, our goal has remained simple — to create jewellery that represents purity, tradition, and lasting value.</p>
<div class="grid-3" style="margin-top:60px">${PILLARS.map(([t,d])=>`<article class="tile reveal"><h3>${t}</h3><p>${d}</p></article>`).join('')}</div></div></section>

<section class="section section--cream" style="padding-top:0"><div class="container">
<div class="reveal"><p class="eyebrow">Our Journey</p><h2 class="section-title">35 Years of Ganesh Gold</h2>${div}
<p class="lede" style="margin-bottom:56px">A legacy built milestone by milestone — from a humble workshop to a trusted name across Maharashtra.</p></div>
<div class="timeline">${TIMELINE.map(([y,t,d])=>`<div class="timeline__item reveal"><div class="timeline__year">${y}</div><div><h3>${t}</h3><p>${d}</p></div></div>`).join('')}</div></div></section>

<section class="section section--maroon"><div class="container">
<div class="reveal"><p class="eyebrow">Our Process</p><h2 class="section-title">The Traditional Gold Casting Process</h2>${div}
<p class="lede" style="margin-bottom:52px">For centuries, Maharashtrian goldsmiths have used the lost-wax casting technique to create intricate jewellery. At Ganesh Gold, we preserve this time-honoured method — every piece passes through these five stages before it reaches you.</p></div>
<div class="steps">${PROCESS.map(([n,t,d])=>`<article class="step reveal"><div class="step__num">${n}</div><h3>${t}</h3><p>${d}</p></article>`).join('')}</div>
<p class="lede" style="margin-top:48px;font-family:var(--font-serif);font-style:italic;font-size:19px;color:var(--gold-light)">Every Ganesh Gold ornament carries 35 years of this tradition — purity, precision, and trust cast in gold.</p></div></section>

${careSection()}

<section class="section section--maroon"><div class="container">
<div class="reveal"><p class="eyebrow">Legacy Highlights</p><h2 class="section-title">Why Ganesh Gold</h2>${div}</div>
<ul class="benefits reveal" style="max-width:760px;margin-inline:auto;columns:2;column-gap:48px">${WHY.map(w=>`<li style="break-inside:avoid">${svgCheck}${w}</li>`).join('')}</ul></div></section>

<section class="section section--cream"><div class="container"><div class="cta-panel reveal">
<h2>Experience Our Heritage</h2>${div}<p>Discover the timeless beauty of Ganesh Gold's Maharashtrian jewellery collections.</p>
<div class="btn-row"><a class="btn btn--maroon" href="#/collections">Explore Collections</a>
<a class="btn btn--soft" href="${WA}" target="_blank" rel="noopener">${svgWA}WhatsApp Us</a>
<a class="btn btn--outline-maroon" href="tel:${TEL(C.mobile)}">${svgPhone}Call: ${C.mobile}</a></div></div></div></section>`,

collections: () => pageHero('Our Treasury','Collections','Explore our curated collection of authentic Maharashtrian and Kolhapuri gold jewellery, crafted with 35 years of heritage and precision.') + `
<section class="section section--cream"><div class="container">
<div class="filters">${usedCats().map(([k,v],i)=>`<button data-filter="${k}"${i===0?' class="is-active"':''}>${v}</button>`).join('')}</div>
<div class="grid-collections">${DATA.items.length?DATA.items.map(it=>card(it,true)).join(''):'<p class="lede">No collections yet.</p>'}</div>
<div class="cta-panel reveal" style="margin-top:72px"><h2>Can't find what you're looking for?</h2>${div}
<div class="btn-row"><a class="btn btn--maroon" href="${gEnq()}" target="_blank" rel="noopener">${svgWA}WhatsApp Us for Custom Orders</a></div>
</div></div></section>`,

wholesale: () => pageHero('B2B Partnership','Partner with Ganesh Gold for Authentic Maharashtrian Jewellery','With 35 years of trust, craftsmanship, and timeless elegance, Ganesh Gold offers authentic Kolhapuri and Maharashtrian jewellery collections for retailers, wholesalers, and jewellery businesses.') + `
<section class="section section--maroon" style="padding-block:72px"><div class="container reveal">
<p class="lede">Ganesh Gold offers trusted wholesale supply, custom manufacturing, competitive pricing, traditional Kolhapuri designs, lightweight jewellery options, and reliable service for jewellers and retailers.</p></div></section>

<section class="section section--cream"><div class="container"><div class="split" style="align-items:start">
<div class="reveal" style="background:var(--maroon);padding:44px 38px;border:1px solid var(--line)">
<h2 class="section-title" style="text-align:left;color:var(--gold-light);font-size:28px;margin-bottom:8px">Wholesale Benefits</h2>
<div class="divider" style="justify-content:flex-start;margin:16px 0 24px"><i></i></div>
<ul class="benefits">${BENEFITS.map(b=>`<li>${svgCheck}${b}</li>`).join('')}</ul></div>

<div class="form-card reveal"><h2>Wholesale Inquiry</h2>
<p>Tell us about your business and we'll get back to you with collections, availability, and pricing.</p>
<form id="wholesale-form" novalidate>
<div class="field"><label for="w1">Full Name *</label><input id="w1" name="name" type="text" placeholder="Full Name *" required></div>
<div class="field"><label for="w2">Business Name *</label><input id="w2" name="business" type="text" placeholder="Business Name *" required></div>
<div class="field"><label for="w3">City *</label><input id="w3" name="city" type="text" placeholder="City *" required></div>
<div class="field"><label for="w4">Contact Number *</label><input id="w4" name="phone" type="tel" placeholder="Contact Number *" required></div>
<div class="field"><label for="w5">WhatsApp Number</label><input id="w5" name="whatsapp" type="tel" placeholder="WhatsApp Number"></div>
<div class="field"><label>Type of Business *</label><div class="radio-row">
<label><input type="radio" name="businessType" value="Retailer" checked> Retailer</label>
<label><input type="radio" name="businessType" value="Wholesaler"> Wholesaler</label>
<label><input type="radio" name="businessType" value="Reseller"> Reseller</label>
<label><input type="radio" name="businessType" value="Other"> Other</label></div></div>
<div class="field"><label for="w6">Interested Products</label><input id="w6" name="products" type="text" placeholder="Interested Products"></div>
<div class="field"><label for="w7">Message / Requirement</label><textarea id="w7" name="message" placeholder="Message / Requirement"></textarea></div>
<button class="btn btn--maroon" type="submit" style="width:100%">Submit Wholesale Inquiry</button>
<p class="form-note">Your details open a pre-filled WhatsApp message to our team.</p></form></div></div>

<div class="cta-panel reveal" style="margin-top:72px"><h2>Want a Faster Response?</h2>${div}
<p>Message us directly on WhatsApp to discuss wholesale collections, availability, custom orders, and pricing.</p>
<div class="btn-row"><a class="btn btn--maroon" href="${WA}" target="_blank" rel="noopener">${svgWA}Enquire on WhatsApp</a></div>
</div></div></section>`,

reviews: () => pageHero('Testimonials','Customer Reviews','Hear what our valued customers and business partners have to say about Ganesh Gold.') + `
<section class="section section--maroon"><div class="container"><div class="grid-3">
${REVIEWS.map(([t,n,l])=>`<blockquote class="quote reveal"><div class="quote__mark">&ldquo;</div><div class="quote__stars">&#9733; &#9733; &#9733; &#9733; &#9733;</div><p class="quote__text">${t}</p><div class="quote__by">— ${n}</div><div class="quote__loc">${l}</div></blockquote>`).join('')}
</div></div></section>

<section class="section section--cream"><div class="container" style="max-width:720px">
<div class="form-card reveal"><h2>Write a Review</h2><p>Share your experience with Ganesh Gold</p>
<form id="review-form" novalidate>
<div class="field"><label for="r1">Your Name</label><input id="r1" name="name" type="text" placeholder="Your Name" required></div>
<div class="field"><label for="r2">Location</label><input id="r2" name="location" type="text" placeholder="Location"></div>
<div class="field"><label>Rating</label><div class="rating-input" data-value="5" role="group" aria-label="Rating out of five">
${[1,2,3,4,5].map(v=>`<button type="button" class="is-on" data-value="${v}" aria-label="${v} star${v>1?'s':''}">&#9733;</button>`).join('')}</div></div>
<div class="field"><label for="r3">Your Review</label><textarea id="r3" name="review" placeholder="Your Review" required></textarea></div>
<button class="btn btn--maroon" type="submit" style="width:100%">Submit Review</button>
<p class="form-note">Your review opens a pre-filled WhatsApp message to our team.</p></form></div>

<div class="cta-panel reveal" style="margin-top:56px"><h2 style="font-size:26px">Share your requirement with Ganesh Gold today.</h2>${div}
<div class="btn-row"><a class="btn btn--maroon" href="${WA}" target="_blank" rel="noopener">${svgWA}WhatsApp Us</a></div>
</div></div></section>`,

contact: () => pageHero('Get in Touch','Contact Us',"We'd love to hear from you. Reach out for collections, custom orders, or wholesale inquiries.") + `
<section class="section section--cream"><div class="container"><div class="split" style="align-items:start">
<div class="form-card reveal"><span class="brand__name" style="color:var(--maroon);font-size:26px">Ganesh Gold</span><span class="brand__sub">KOLHAPUR</span>
<div style="margin-top:22px">
<div class="info-row"><span class="info-row__icon"><svg viewBox="0 0 24 24" stroke-linecap="round" stroke-linejoin="round"><path d="M20 10c0 6-8 12-8 12S4 16 4 10a8 8 0 1 1 16 0z"/><circle cx="12" cy="10" r="3"/></svg></span>
<div><h3>Address</h3><p>${br(C.address)}</p></div></div>
<div class="info-row"><span class="info-row__icon"><svg viewBox="0 0 24 24" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/></svg></span>
<div><h3>Working Days</h3><p>${br(C.hours)}</p></div></div>
<div class="info-row"><span class="info-row__icon">${svgPhone}</span><div><h3>Call</h3><p><a href="tel:${TEL(C.landline)}">${C.landline}</a><br><a href="tel:${TEL(C.mobile)}">${C.mobile}</a></p></div></div>
<div class="info-row"><span class="info-row__icon">${svgWA}</span><div><h3>Mobile / WhatsApp</h3><p><a href="${WA}" target="_blank" rel="noopener">${C.whatsapp}</a></p></div></div>
</div></div>

<div class="reveal"><div style="border:1px solid var(--line);overflow:hidden;background:#fff">
<iframe title="Ganesh Gold Kolhapur location" src="https://www.google.com/maps?q=${encodeURIComponent(C.address.replace(/\n/g," "))}&output=embed" width="100%" height="380" style="border:0;display:block" loading="lazy" referrerpolicy="no-referrer-when-downgrade"></iframe></div>
<div class="btn-row" style="margin-top:26px;justify-content:flex-start">
<a class="btn btn--maroon" href="tel:${TEL(C.mobile)}">${svgPhone}Call: ${C.mobile}</a>
<a class="btn btn--outline-maroon" href="tel:${TEL(C.landline)}">${svgPhone}Landline: ${C.landline}</a>
<a class="btn btn--soft" href="${WA}" target="_blank" rel="noopener">${svgWA}WhatsApp Now</a></div></div></div>

<div class="cta-panel reveal" style="margin-top:72px"><h2>Experience 35 Years of Ganesh Gold Legacy.</h2>${div}
<p>Contact us today for traditional Maharashtrian jewellery collections.</p>
<div class="btn-row"><a class="btn btn--maroon" href="#/collections">Explore Collections</a>
<a class="btn btn--soft" href="${WA}" target="_blank" rel="noopener">${svgWA}WhatsApp Us</a></div>
</div></div></section>`
};



/* ===== Chrome (top bar / header / footer) ===== */
function renderChrome(){
  C = DATA.contact || {};
  WA = 'https://wa.me/' + digits(C.whatsapp);

  const phones = '<a href="tel:'+TEL(C.landline)+'">'+svgPhone+esc(C.landline)+'</a>'+
                 '<a href="tel:'+TEL(C.mobile)+'">'+svgPhone+esc(C.mobile)+'</a>';
  document.getElementById('header-contact').innerHTML = phones;
  document.getElementById('nav-foot').innerHTML = phones;
  const cta = document.getElementById('header-cta');
  cta.href = gEnq(); cta.dataset.track = 'general';

  const nav = document.getElementById('nav');
  nav.querySelectorAll(':scope > a').forEach(a=>a.remove());
  nav.querySelector('.nav__foot').insertAdjacentHTML('beforebegin',
    PAGES.map(([k,l])=>'<a href="#/'+k+'">'+l+'</a>').join(''));

  document.getElementById('footer-links').innerHTML = PAGES.map(([k,l])=>'<li><a href="#/'+k+'">'+l+'</a></li>').join('');
  document.getElementById('footer-contact').innerHTML =
    '<li><p>'+br(C.address)+'</p></li>'+
    '<li><a href="tel:'+TEL(C.landline)+'">'+svgPhone+'Call: '+esc(C.landline)+'</a></li>'+
    '<li><a href="tel:'+TEL(C.mobile)+'">'+svgPhone+'Mobile: '+esc(C.mobile)+'</a></li>'+
    '<li><a href="'+gEnq()+'" target="_blank" rel="noopener" data-track="general">WhatsApp: '+esc(C.whatsapp)+'</a></li>';
  document.getElementById('footer-hours').textContent = String(C.hours||'').replace(/\n/g,', ');
  document.getElementById('year').textContent = new Date().getFullYear();
}

/* ===== Router ===== */
const app = document.getElementById('app');
const nav = document.getElementById('nav');

function reveal(){
  const els = app.querySelectorAll('.reveal');
  if(!('IntersectionObserver' in window)){ els.forEach(e=>e.classList.add('is-visible')); return; }
  const io = new IntersectionObserver(en=>en.forEach(e=>{ if(e.isIntersecting){ e.target.classList.add('is-visible'); io.unobserve(e.target); }}),
    {threshold:.12, rootMargin:'0px 0px -40px 0px'});
  els.forEach((el,i)=>{ el.style.transitionDelay=(Math.min(i%4,3)*90)+'ms'; io.observe(el); });
}

function wire(){
  const fb = app.querySelector('.filters');
  if(fb) fb.addEventListener('click', e=>{
    const b = e.target.closest('button'); if(!b) return;
    fb.querySelectorAll('button').forEach(x=>x.classList.toggle('is-active', x===b));
    app.querySelectorAll('[data-category]').forEach(c=>{
      c.style.display = (b.dataset.filter==='all'||c.dataset.category===b.dataset.filter)?'':'none';
    });
  });

  const rt = app.querySelector('.rating-input');
  if(rt) rt.addEventListener('click', e=>{
    const b = e.target.closest('button'); if(!b) return;
    const v = +b.dataset.value; rt.dataset.value = v;
    rt.querySelectorAll('button').forEach(x=>x.classList.toggle('is-on', +x.dataset.value<=v));
  });

  /* Wholesale enquiries are stored on the server, then handed to WhatsApp. */
  const wf = app.querySelector('#wholesale-form');
  if(wf) wf.addEventListener('submit', async e=>{
    e.preventDefault();
    const d = new FormData(wf);
    const payload = {
      name:d.get('name'), business:d.get('business'), city:d.get('city'),
      phone:d.get('phone'), whatsapp:d.get('whatsapp'),
      businessType:d.get('businessType'), products:d.get('products'), message:d.get('message'),
    };
    const note = wf.querySelector('.form-note');
    if(!String(payload.name||'').trim() || !String(payload.phone||'').trim()){
      note.textContent = 'Please fill in your name and contact number.'; return;
    }
    note.textContent = 'Sending…';
    try{
      await api.post('/wholesale', payload);
      note.textContent = 'Thank you — we have your enquiry and will be in touch.';
      wf.reset();
    }catch(err){
      note.textContent = 'Could not send. Please WhatsApp us instead.';
    }
    window.open(WA+'?text='+encodeURIComponent(
      'Wholesale Inquiry — Ganesh Gold\n\nName: '+(payload.name||'-')+'\nBusiness: '+(payload.business||'-')+
      '\nCity: '+(payload.city||'-')+'\nContact: '+(payload.phone||'-')+'\nWhatsApp: '+(payload.whatsapp||'-')+
      '\nBusiness Type: '+(payload.businessType||'-')+'\nInterested Products: '+(payload.products||'-')+
      '\nMessage: '+(payload.message||'-')), '_blank','noopener');
  });

  const rf = app.querySelector('#review-form');
  if(rf) rf.addEventListener('submit', e=>{
    e.preventDefault(); const d = new FormData(rf);
    window.open(WA+'?text='+encodeURIComponent(
      'Customer Review — Ganesh Gold\n\nName: '+(d.get('name')||'-')+'\nLocation: '+(d.get('location')||'-')+
      '\nRating: '+((app.querySelector('.rating-input')||{dataset:{}}).dataset.value||'-')+'/5'+
      '\nReview: '+(d.get('review')||'-')), '_blank','noopener');
  });
}

/* Count Enquire clicks. Fire-and-forget so the WhatsApp hand-off isn't delayed. */
document.addEventListener('click', e=>{
  const a = e.target.closest('a[href^="https://wa.me/"]');
  if(!a) return;
  const cardEl = a.closest('[data-id]');
  const payload = cardEl
    ? {kind:'product', itemId:cardEl.dataset.id, itemName:cardEl.dataset.name}
    : {kind:'general'};
  try{
    const blob = new Blob([JSON.stringify(payload)], {type:'application/json'});
    if(!navigator.sendBeacon || !navigator.sendBeacon('/api/track', blob)){
      fetch('/api/track', {method:'POST', headers:{'Content-Type':'application/json'},
        body:JSON.stringify(payload), keepalive:true}).catch(()=>{});
    }
  }catch(_){}
});

function route(){
  const key = (location.hash.replace('#/','')||'home');
  if(key==='admin'){ renderAdmin(); return; }
  const view = VIEWS[key] ? key : 'home';
  renderChrome();
  app.innerHTML = VIEWS[view]();
  nav.querySelectorAll(':scope > a').forEach(a=>a.classList.toggle('is-active', a.getAttribute('href')==='#/'+view));
  document.title = (view==='home'?'':PAGES.find(p=>p[0]===view)[1]+' | ')+'Ganesh Gold Digital Treasury';
  window.scrollTo(0,0);
  reveal(); wire();
}
window.addEventListener('hashchange', route);

/* ===== Mobile drawer ===== */
const burger = document.querySelector('.burger');
const backdrop = document.getElementById('nav-backdrop');
function setMenu(open){
  nav.classList.toggle('is-open', open);
  backdrop.classList.toggle('is-open', open);
  backdrop.hidden = !open;
  burger.setAttribute('aria-expanded', String(open));
  document.body.style.overflow = open ? 'hidden' : '';
}
burger.addEventListener('click', ()=>setMenu(!nav.classList.contains('is-open')));
backdrop.addEventListener('click', ()=>setMenu(false));
nav.querySelector('.nav__close').addEventListener('click', ()=>setMenu(false));
nav.addEventListener('click', e=>{ if(e.target.closest('a')) setMenu(false); });
document.addEventListener('keydown', e=>{ if(e.key==='Escape'&&nav.classList.contains('is-open')) setMenu(false); });
window.addEventListener('resize', ()=>{ if(window.innerWidth>1000&&nav.classList.contains('is-open')) setMenu(false); });

const hdr = document.querySelector('.header');
const onScroll = ()=>hdr.classList.toggle('is-stuck', window.scrollY>12);
window.addEventListener('scroll', onScroll, {passive:true}); onScroll();

/* ===== Boot ===== */
async function refresh(){ DATA = await api.get('/site'); }

(async function boot(){
  try{
    await refresh();
  }catch(e){
    document.getElementById('app').innerHTML =
      '<section class="section section--cream"><div class="container"><h2 class="section-title">Site unavailable</h2>'+
      '<p class="lede">Could not reach the server. Please refresh in a moment.</p></div></section>';
    return;
  }
  route();
})();
