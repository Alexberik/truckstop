(()=>{"use strict";
const $=(s,r=document)=>r.querySelector(s);
const n=(id)=>{const v=Number($(id)?.value);return Number.isFinite(v)?v:NaN};
const fmt=(v,d=2)=>Number.isFinite(v)?v.toFixed(d):"—";
function initHours(){
 const root=$("#hours-tool");if(!root)return;
 const labels=root.dataset;
 const calc=()=>{
  const since=n("#drive-since"),daily=n("#drive-daily"),week=n("#drive-week"),prev=n("#drive-prev"),limit=n("#daily-limit");
  const valid=[since,daily,week,prev,limit].every(Number.isFinite)&&[since,daily,week,prev].every(x=>x>=0)&&since<=4.5&&daily<=10&&week<=56&&prev<=56;
  const out=$("#hours-results");if(!valid){out.innerHTML='<div class="tool-message warn">'+labels.invalid+'</div>';return;}
  const breakLeft=Math.max(0,4.5-since),dayLeft=Math.max(0,limit-daily),weekLeft=Math.max(0,56-week),twoLeft=Math.max(0,90-week-prev);
  const status=since>=4.5?labels.breakNow:labels.breakIn.replace("{time}",fmt(breakLeft));
  out.innerHTML='<div class="tool-result"><div class="tool-metric"><small>'+labels.breakLabel+'</small><strong>'+status+'</strong></div><div class="tool-metric"><small>'+labels.dayLabel+'</small><strong>'+fmt(dayLeft)+' h</strong></div><div class="tool-metric"><small>'+labels.weekLabel+'</small><strong>'+fmt(weekLeft)+' h</strong></div><div class="tool-metric"><small>'+labels.twoLabel+'</small><strong>'+fmt(twoLeft)+' h</strong></div></div>';
  if(daily>limit||week>56||week+prev>90||since>4.5){out.insertAdjacentHTML("beforeend",'<div class="tool-message warn">'+labels.over+'</div>');}
  else out.insertAdjacentHTML("beforeend",'<div class="tool-message">'+labels.breakRule+'</div>');
 };
 root.querySelectorAll("input,select").forEach(x=>x.addEventListener("input",calc));calc();
}
function initPallets(){
 const root=$("#pallet-tool");if(!root)return;const labels=root.dataset;
 const calc=()=>{
  const L=n("#trailer-length"),W=n("#trailer-width"),PL=n("#pallet-length"),PW=n("#pallet-width"),qty=n("#pallet-qty");
  const out=$("#pallet-results");
  if(![L,W,PL,PW,qty].every(Number.isFinite)||L<=0||W<=0||PL<=0||PW<=0||qty<1||qty>300){out.innerHTML='<div class="tool-message warn">'+labels.invalid+'</div>';return;}
  const aAcross=Math.floor(W/PW),aRows=Math.floor(L/PL),aMax=aAcross*aRows;
  const bAcross=Math.floor(W/PL),bRows=Math.floor(L/PW),bMax=bAcross*bRows;
  const best=aMax>=bMax?{name:labels.layoutA,across:aAcross,rows:aRows,max:aMax}: {name:labels.layoutB,across:bAcross,rows:bRows,max:bMax};
  const chosen=Math.min(qty,best.max);
  const rows=Math.ceil(chosen/Math.max(1,best.across));
  let visual="";for(let i=0;i<chosen;i++)visual+='<span class="tool-pallet" title="'+labels.pallet+' '+(i+1)+'"></span>';
  out.innerHTML='<div class="tool-result"><div class="tool-metric"><small>'+labels.best+'</small><strong>'+best.name+'</strong></div><div class="tool-metric"><small>'+labels.maxLabel+'</small><strong>'+best.max+'</strong></div><div class="tool-metric"><small>'+labels.requested+'</small><strong>'+qty+'</strong></div><div class="tool-metric"><small>'+labels.fitted+'</small><strong>'+chosen+'</strong></div></div><div class="tool-message">'+labels.pattern.replace("{across}",best.across).replace("{rows}",best.rows).replace("{left}",Math.max(0,qty-chosen))+'</div><div class="tool-plan" style="display:grid;grid-template-columns:repeat('+Math.max(1,best.across)+',26px);width:max-content;max-width:100%;overflow:auto" aria-label="'+labels.visual+'">'+visual+'</div><p class="tool-note">'+labels.caveat+'</p>';
 };
 root.querySelectorAll("input").forEach(x=>x.addEventListener("input",calc));calc();
}
function initAxles(){
 const root=$("#axle-tool");if(!root)return;const labels=root.dataset;
 const calc=()=>{
  const weight=n("#cargo-weight"),span=n("#axle-span"),pos=n("#cargo-position"),front=n("#front-existing"),rear=n("#rear-existing"),frontMax=n("#front-limit"),rearMax=n("#rear-limit"),out=$("#axle-results");
  if(![weight,span,pos,front,rear].every(Number.isFinite)||weight<0||span<=0||pos<0||pos>span||front<0||rear<0){out.innerHTML='<div class="tool-message warn">'+labels.invalid+'</div>';return;}
  const addFront=weight*(span-pos)/span,addRear=weight*pos/span,totalFront=front+addFront,totalRear=rear+addRear;
  const overFront=Number.isFinite(frontMax)&&frontMax>0&&totalFront>frontMax,overRear=Number.isFinite(rearMax)&&rearMax>0&&totalRear>rearMax;
  out.innerHTML='<div class="tool-result"><div class="tool-metric"><small>'+labels.frontAdded+'</small><strong>'+fmt(addFront,0)+' kg</strong></div><div class="tool-metric"><small>'+labels.rearAdded+'</small><strong>'+fmt(addRear,0)+' kg</strong></div><div class="tool-metric"><small>'+labels.frontTotal+'</small><strong>'+fmt(totalFront,0)+' kg</strong></div><div class="tool-metric"><small>'+labels.rearTotal+'</small><strong>'+fmt(totalRear,0)+' kg</strong></div></div>'+(overFront||overRear?'<div class="tool-message warn">'+labels.over+'</div>':'<div class="tool-message">'+labels.balance+'</div>');
 };
 root.querySelectorAll("input").forEach(x=>x.addEventListener("input",calc));calc();
}
document.addEventListener("DOMContentLoaded",()=>{initHours();initPallets();initAxles();});
})();