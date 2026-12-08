const socket=io();
const demoPreview=new URLSearchParams(location.search).get("demo")==="1";
const list=document.getElementById("players"),count=document.getElementById("count"),statusText=document.getElementById("status");
function placeholder(){const el=document.createElement("div");el.className="avatar placeholder";el.textContent="🎁";return el;}
function render(players){
 count.textContent=players.length+" ဦး";
 if(!players.length){list.innerHTML='<div class="empty">LIVE မှာ Gift ပို့သူများ ဒီနေရာမှာ ပေါ်လာပါမယ်။</div>';return;}
 list.innerHTML="";
 players.forEach((p,i)=>{
  const card=document.createElement("article");card.className="player";
  if(p.avatar){const img=document.createElement("img");img.className="avatar";img.src=p.avatar;img.alt="";img.onerror=()=>img.replaceWith(placeholder());card.appendChild(img);}
  else card.appendChild(placeholder());
  const worship=document.createElement("div");worship.className="prayer-character";worship.textContent="🧎🏻‍♂️";
  const name=document.createElement("div");name.className="name";name.textContent=(i+1)+". @"+p.uniqueId;
  const points=document.createElement("div");points.className="points";points.textContent="⭐ "+Number(p.points).toLocaleString();
  card.append(worship,name,points);list.appendChild(card);
 });
}
socket.on("connect",()=>statusText.textContent=demoPreview?"နမူနာ Avatar ပြသမှု (Gift အစစ်မဟုတ်ပါ)":"Game Server ချိတ်ဆက်ပြီးပါပြီ");
socket.on("disconnect",()=>statusText.textContent="Server ချိတ်ဆက်မှု ပြတ်တောက်နေသည်");
socket.on("status",s=>statusText.textContent=demoPreview?"နမူနာ Avatar ပြသမှု (Gift အစစ်မဟုတ်ပါ)":(s.demoMode?"စမ်းသပ်မုဒ် ဖွင့်ထားသည်":"TikTok LIVE: @"+s.username+" (ချိတ်ဆက်မှု စစ်ဆေးနေသည်)"));
socket.on("board",players=>{render(demoPreview?[{uniqueId:"demo_gifter",nickname:"Demo Gift User",avatar:"",points:10}]:players);});