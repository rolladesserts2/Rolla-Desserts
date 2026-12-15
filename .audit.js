function effBg(el){ let e=el; while(e){ const bg=getComputedStyle(e).backgroundColor; const m=bg.match(/rgba?\((\d+), (\d+), (\d+)(?:, ([\d.]+))?\)/); if(m && (m[4]===undefined || Number(m[4])>0.6)) return [+m[1],+m[2],+m[3]]; e=e.parentElement;} return [255,255,255]; }
function lum(c){ const f=v=>{v/=255; return v<=0.03928? v/12.92 : Math.pow((v+0.055)/1.055,2.4)}; return 0.2126*f(c[0])+0.7152*f(c[1])+0.0722*f(c[2]); }
function ratio(a,b){ const l1=lum(a),l2=lum(b); const hi=Math.max(l1,l2),lo=Math.min(l1,l2); return (hi+0.05)/(lo+0.05); }
const out=[];
document.querySelectorAll('body *').forEach(el=>{
  const cs=getComputedStyle(el);
  if(cs.visibility==='hidden'||cs.display==='none') return;
  const r0=el.getBoundingClientRect(); if(r0.width<2||r0.height<2) return;
  const hasText=[...el.childNodes].some(n=>n.nodeType===3 && n.textContent.trim().length>1);
  if(!hasText) return;
  const m=cs.color.match(/rgba?\((\d+), (\d+), (\d+)/); if(!m) return;
  const fg=[+m[1],+m[2],+m[3]];
  const bg=effBg(el);
  const cr=ratio(fg,bg);
  if(cr<3.2) out.push({t:el.textContent.trim().replace(/\s+/g,' ').slice(0,26), cls:String(el.className).slice(0,44), fg:fg.join(','), bg:bg.join(','), r:Math.round(cr*10)/10});
});
return JSON.stringify({page:location.pathname.split('/').pop(), count:out.length, worst:out.sort((a,b)=>a.r-b.r).slice(0,12)});
