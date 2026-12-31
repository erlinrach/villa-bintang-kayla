// Menyambungkan website ke Supabase: tanggal booking, login admin, dan catatan tamu.
(()=>{
const C=window.SUPABASE||{},U=String(C.url||'').trim().replace(/\/+$/,''),K=String(C.key||'').trim(),siap=/^https?:\/\//.test(U)&&!!K,H=document.documentElement,SK='vb-sesi',$=i=>document.getElementById(i);
let sesi=null;try{sesi=JSON.parse(localStorage.getItem(SK))}catch{}
const simpanSesi=s=>{sesi=s;try{s?localStorage.setItem(SK,JSON.stringify(s)):localStorage.removeItem(SK)}catch{}};
const pakai=d=>simpanSesi({a:d.access_token,r:d.refresh_token,x:Date.now()+(d.expires_in||3600)*1000});
const galat=code=>Object.assign(new Error(code),{code});
const auth=(j,b)=>fetch(`${U}/auth/v1/token?grant_type=${j}`,{method:'POST',headers:{apikey:K,'Content-Type':'application/json'},body:JSON.stringify(b)});
let segar=null;
const token=async()=>{if(!sesi)throw galat('keluar');if(Date.now()<sesi.x-60000)return sesi.a;
 segar||=(async()=>{const r=await auth('refresh_token',{refresh_token:sesi.r});if(r.ok)pakai(await r.json());else{if(r.status<500&&r.status!==429)simpanSesi(null);throw galat(r.status<500?'keluar':'jaringan')}})().finally(()=>segar=null);
 await segar;return sesi.a};
const api=async(p,{m='GET',b,h={},masuk=true}={})=>{const hd={apikey:K,...h};if(masuk)hd.Authorization='Bearer '+await token();if(b!==undefined)hd['Content-Type']='application/json';
 const r=await fetch(`${U}/rest/v1/${p}`,{method:m,headers:hd,body:b===undefined?undefined:JSON.stringify(b),cache:'no-store'});
 if(!r.ok){const c=(await r.json().catch(()=>null))?.code;throw galat(r.status===409||c==='23P01'||c==='23505'?'bentrok':r.status===401?'keluar':r.status===403?'not_granted':r.status===404?'belumada':'gagal')}
 return r.status===204||r.headers.get('content-length')==='0'?null:r.json().catch(()=>null)};
const semua=async(p,o)=>{let L=[];for(let n=0;;n+=1000){const x=await api(`${p}&limit=1000&offset=${n}`,o);L=L.concat(x);if(x.length<1000)return L}};

// tanggal: dibaca semua pengunjung, tanpa nama tamu
const status=(k,t='')=>{H.dataset.jadwal=k;document.querySelectorAll('.sb-info').forEach(x=>{x.textContent=t;x.hidden=!t})};
let pernah=false;
const muat=async()=>{if(!siap)return status('gagal','Jadwal belum tersambung. Tanya tanggal kosong ke admin lewat WhatsApp.');
 try{const L=await semua('jadwal?select=jenis,mulai,akhir&order=mulai.asc,jenis.asc',{masuk:false});pernah=true;status('siap');dispatchEvent(new CustomEvent('vb-data',{detail:L.map(x=>[x.jenis,x.mulai,x.akhir])}))}
 catch{if(!pernah)status('gagal','Jadwal belum bisa dimuat. Coba muat ulang, atau tanya admin lewat WhatsApp.')}};

const kunci=x=>x.join('|'),alamat=([j,m])=>`jadwal?jenis=eq.${j}&mulai=eq.${m}`;
const artifact={async simpan(baru,lama){const A=new Set(baru.map(kunci)),B=new Set(lama.map(kunci)),hapus=lama.filter(x=>!A.has(kunci(x))),tambah=baru.filter(x=>!B.has(kunci(x)));
 try{for(const x of hapus)await api(alamat(x),{m:'DELETE'});
  if(tambah.length)await api('jadwal',{m:'POST',b:tambah.map(([jenis,mulai,akhir])=>({jenis,mulai,akhir}))})}
 catch(e){if(e.code==='bentrok')await muat();throw e}}};
let dengar=[],catatan=[];
const kabari=()=>dengar.forEach(f=>f({docs:catatan.map(({id,...d})=>({id,data:()=>d})),metadata:{fromCache:false}}));
// sumber order boleh belum ada di database; bagian itu lalu tidak tampil
const ambil=async()=>{const h=await semua('harga_vila?select=versi,vila,sewa,nett&order=versi.asc').catch(e=>{if(e.code==='belumada')return[];throw e}),s=h.length?await semua('sumber_order?select=id,nama,bayar,margin&order=urut.asc'):[],c=await semua(`catatan?select=id,nama,hp,bayar,catatan${s.length?',sumber,versi':''}&order=id.asc`);db.harga=h;db.sumber=s;catatan=c;kabari()};
const db={harga:[],sumber:[],collection:()=>({onSnapshot(ok,gagal){dengar.push(ok);ambil().catch(gagal)}}),
 doc:p=>{const id=p.split('/').pop();return{async set(d){const n={id,nama:d.nama||'',hp:d.hp||'',bayar:d.bayar||'cek',catatan:d.catatan||'',...(db.sumber.length?{sumber:d.sumber||null,...(d.versi?{versi:d.versi}:{})}:{})};const y=await api('catatan?on_conflict=id',{m:'POST',b:n,h:{Prefer:'resolution=merge-duplicates,return=representation'}});catatan=[...catatan.filter(x=>x.id!==id),y?.[0]||n];kabari()},
  async delete(){await api('catatan?id=eq.'+encodeURIComponent(id),{m:'DELETE'});catatan=catatan.filter(x=>x.id!==id);kabari()}}}};
// isi website yang diedit dari admin; skrip utama menunggu ini paling lama 3 detik, lalu memakai simpanan terakhir
const IK='vb-isi';let adaKonten=false;
const ambilIsi=siap?semua('konten?select=kunci,isi&order=kunci.asc',{masuk:false}).then(L=>{adaKonten=true;const o=Object.fromEntries(L.map(x=>[x.kunci,x.isi]));try{localStorage.setItem(IK,JSON.stringify(o))}catch{}return o}):Promise.resolve({});
const lama=()=>{try{return JSON.parse(localStorage.getItem(IK))||{}}catch{return{}}};
window.KONTEN=Promise.race([ambilIsi.catch(lama),new Promise(r=>setTimeout(()=>r(lama()),3000))]);
if(location.hash.length>1)H.classList.add('mm');addEventListener('vb-siap',()=>H.classList.remove('mm'));
const kontenAdmin={simpan:(kunci,isi)=>api('konten?on_conflict=kunci',{m:'POST',b:{kunci,isi,diubah:new Date().toISOString()},h:{Prefer:'resolution=merge-duplicates'}}),
 async harga(p){await api('rpc/ubah_harga',{m:'POST',b:{p}});await ambil().catch(()=>{})}};
// foto galeri tambahan: daftarnya dibaca semua pengunjung, tambah dan hapus hanya admin
let foto=[],adaFoto=false;
const kabarFoto=()=>dispatchEvent(new CustomEvent('vb-foto',{detail:foto.map(x=>({...x,url:`${U}/storage/v1/object/public/galeri/${x.file}`}))}));
const muatFoto=async()=>{if(!siap)return;try{foto=await semua('foto?select=id,vila,bagian,ket,file&order=dibuat.desc',{masuk:false});adaFoto=true;kabarFoto()}catch{}};
const simpanan=async(p,m,h,body)=>{const r=await fetch(`${U}/storage/v1/object/galeri${p}`,{method:m,headers:{apikey:K,Authorization:'Bearer '+await token(),...h},body});if(!r.ok)throw galat(r.status===401?'keluar':'gagal')};
const buang=f=>simpanan('','DELETE',{'Content-Type':'application/json'},JSON.stringify({prefixes:[f]}));
const fotoAdmin={async tambah({vila,bagian,ket,blob}){const id=crypto.randomUUID(),n={id,vila,bagian,ket,file:`${vila}/${id}.jpg`};await simpanan('/'+n.file,'POST',{'Content-Type':'image/jpeg','cache-control':'max-age=31536000'},blob);
  try{await api('foto',{m:'POST',b:n})}catch(e){buang(n.file).catch(()=>{});throw e}foto=[n,...foto];kabarFoto()},
 async hapus(id){const x=foto.find(y=>y.id===id);if(!x)return;await api('foto?id=eq.'+id,{m:'DELETE'});foto=foto.filter(y=>y!==x);kabarFoto();buang(x.file).catch(()=>{})}};
const user={async canEdit(){if(!siap||!sesi)return false;let y;try{y=await api('rpc/adalah_admin',{m:'POST',b:{}})}catch(e){pesanLogin=e.code==='keluar'?'Sesi login habis. Masuk lagi ya.':'Database belum bisa dihubungi. Coba lagi sebentar lagi.';throw e}if(y!==true)pesanLogin='Akun ini belum terdaftar sebagai admin.';return y===true}};
let pesanLogin='';
window.claude={use:async n=>{if(n==='foto'){if(!adaFoto)await muatFoto();if(!adaFoto)throw galat('belumada');return fotoAdmin}if(n==='konten'){await ambilIsi.catch(()=>{});if(!adaKonten)throw galat('belumada');return kontenAdmin}const x={user,artifact,db}[n];if(!x)throw galat('capability_disabled');return x}};

// halaman login admin
const pasang=()=>{const L=$('lock');
 document.querySelectorAll('.ms,#k-tamu').forEach(x=>x.insertAdjacentHTML('beforebegin','<p class="sb-info w2" role="status" hidden></p>'));
 L.insertAdjacentHTML('beforeend',`<form id="masukf" class="ac" novalidate${sesi?' hidden':''}><h2 class="w2">Masuk ke admin</h2><p class="w2 pv">Kelola booking Villa Bintang dan Villa Bintang Signature dari perangkat mana pun.</p><label class="w2">Email<input id="lg-email" type="email" autocomplete="username" autocapitalize="none" required></label><label class="w2">Password<span class="lgp"><input id="lg-pass" type="password" autocomplete="current-password" required><button type="button" id="lg-lihat" aria-pressed="false">Lihat</button></span></label><button class="btn g w2" id="lg-ok">Masuk</button><p class="w2 msg" id="lg-msg" role="status"></p></form>`);
 const t=$('lockt'),f=$('masukf');t.hidden=!sesi;
 new MutationObserver(()=>{if(!/Memeriksa/.test(t.textContent)){t.hidden=true;f.hidden=false;if(pesanLogin)$('lg-msg').textContent=pesanLogin}}).observe(t,{childList:true,characterData:true,subtree:true});
 $('lg-lihat').onclick=e=>{const p=$('lg-pass'),b=p.type==='password';p.type=b?'text':'password';e.target.textContent=b?'Tutup':'Lihat';e.target.setAttribute('aria-pressed',b)};
 f.onsubmit=async e=>{e.preventDefault();const m=x=>$('lg-msg').textContent=x,email=$('lg-email').value.trim(),password=$('lg-pass').value;if(!siap)return m('Supabase belum disambungkan. Isi file config.js dulu.');if(!email||!password)return m('Isi email dan password dulu.');
  $('lg-ok').disabled=true;m('Memeriksa…');
  try{const r=await auth('password',{email,password});if(!r.ok){m(r.status===429?'Terlalu banyak percobaan. Tunggu beberapa menit.':r.status<500?'Email atau password salah.':'Server sedang bermasalah. Coba lagi sebentar lagi.');return}
   pakai(await r.json());if(location.hash!=='#admin')location.hash='admin';location.reload()}
  catch{m('Tidak bisa tersambung. Cek internet, lalu coba lagi.')}finally{$('lg-ok').disabled=false}};
 const k=document.createElement('button');k.className='ak keluar';k.id='keluar-admin';k.hidden=true;k.textContent='Keluar';document.querySelector('#admin .ar').prepend(k);
 k.onclick=async()=>{const a=sesi?.a;simpanSesi(null);if(a)await fetch(U+'/auth/v1/logout?scope=local',{method:'POST',headers:{apikey:K,Authorization:'Bearer '+a}}).catch(()=>{});location.reload()};
 new MutationObserver(()=>{k.hidden=$('adm').hidden}).observe($('adm'),{attributes:true,attributeFilter:['hidden']});
 status('muat','Memuat jadwal…')};
pasang();
// dijalankan setelah skrip utama siap; lalu disegarkan tiap halaman dibuka lagi
const segarkan=()=>{muat();muatFoto();if(dengar.length)ambil().catch(()=>{})};
addEventListener('vb-siap',()=>{muat();muatFoto()});
document.addEventListener('visibilitychange',()=>{if(!document.hidden&&!document.querySelector('dialog[open]'))segarkan()});
setInterval(()=>{if(!document.hidden&&!document.querySelector('dialog[open]')&&!document.activeElement?.matches?.('input,select,textarea'))segarkan()},120000);
})();
