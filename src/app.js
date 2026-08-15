const state={files:[null,null,null,null],emotion:"",talking:false,threshold:35,blink:false,scale:100,characters:[],paths:[],micId:""};
const labels=["Глаза открыты · рот открыт","Глаза открыты · рот закрыт","Глаза закрыты · рот открыт","Глаза закрыты · рот закрыт"];
const $=id=>document.getElementById(id);
const modal=$("addModal");
function toast(t){const x=$("toast");x.textContent=t;x.classList.remove("hidden");clearTimeout(window.__toast);window.__toast=setTimeout(()=>x.classList.add("hidden"),2600)}
function openModal(){modal.classList.remove("hidden")}
function closeModal(){modal.classList.add("hidden")}
function renderSlots(){
  const s=$("slots");s.innerHTML="";
  state.files.forEach((f,i)=>{
    const d=document.createElement("div");d.className="slot";d.dataset.i=i;d.draggable=!!f;
    d.innerHTML=`<div class="slot-title">${i+1}. ${labels[i]}</div>`;
    if(f){const im=document.createElement("img");im.src=f.data;d.appendChild(im);const fn=document.createElement("div");fn.className="filename";fn.textContent=f.name;d.appendChild(fn)}
    else d.insertAdjacentHTML("beforeend","<div class='muted p-3 text-center'>PNG</div>");
    d.ondragstart=e=>e.dataTransfer.setData("text/plain",i);
    d.ondragover=e=>{e.preventDefault();d.classList.add("dragover")};
    d.ondragleave=()=>d.classList.remove("dragover");
    d.ondrop=e=>{e.preventDefault();d.classList.remove("dragover");const a=+e.dataTransfer.getData("text/plain");[state.files[a],state.files[i]]=[state.files[i],state.files[a]];renderSlots();checkReady()};
    s.appendChild(d)
  })
}
function checkReady(){$("saveChar").disabled=!(state.files.every(Boolean)&&$("charName").value.trim())}
async function chooseFiles(){
  const picked=await window.api.pickFour();
  if(picked.length!==4)return;
  state.files=picked;renderSlots();checkReady();
}
$("addBtn").onclick=()=>{state.files=[null,null,null,null];$("charName").value="";renderSlots();checkReady();openModal()};
$("closeModal").onclick=closeModal;$("cancelModal").onclick=closeModal;
modal.onclick=e=>{if(e.target===modal)closeModal()};
$("choose").onclick=chooseFiles;$("charName").oninput=checkReady;
$("dropzone").ondragover=e=>{e.preventDefault();$("dropzone").classList.add("drag")};
$("dropzone").ondragleave=()=>$("dropzone").classList.remove("drag");
$("dropzone").ondrop=async e=>{e.preventDefault();$("dropzone").classList.remove("drag");toast("Для файлов из Проводника используйте «Выбрать PNG» — Electron даст приложению безопасные пути.");};
$("saveChar").onclick=async()=>{
  if(!state.files.every(Boolean))return;
  try{
    const r=await window.api.saveCharacter({name:$("charName").value,paths:state.files.map(f=>f.path)});
    closeModal();toast("Персонаж «"+r.name+"» добавлен");await loadChars();await selectChar(r.name);
  }catch(e){toast("Не удалось сохранить персонажа: "+e.message)}
};
async function loadChars(){state.characters=await window.api.listCharacters();renderEmotions()}
function renderEmotions(){
  const e=$("emotions");e.innerHTML="";
  if(!state.characters.length){e.innerHTML="<div class='muted' style='grid-column:1/-1;padding:8px'>Добавьте первого персонажа</div>";return}
  state.characters.forEach(n=>{
    const wrap=document.createElement("div");
    wrap.className="emotion-item";

    const b=document.createElement("button");
    b.className="emotion "+(n===state.emotion?"active":"");
    b.textContent=n;
    b.title="Выбрать персонажа";
    b.onclick=()=>selectChar(n);

    const del=document.createElement("button");
    del.className="emotion-delete";
    del.type="button";
    del.textContent="×";
    del.title="Удалить персонажа";
    del.onclick=async e2=>{
      e2.stopPropagation();
      const ok=window.confirm(`Удалить персонажа «${n}»?\n\nЕго PNG-файлы будут удалены с компьютера.`);
      if(!ok)return;
      try{
        const r=await window.api.deleteCharacter(n);
        if(!r.deleted){toast("Персонаж не найден");return}
        const wasSelected=state.emotion===n;
        await loadChars();
        if(wasSelected){
          state.emotion="";
          state.paths=[];
          $("avatar").removeAttribute("src");
          if(state.characters[0]) await selectChar(state.characters[0]);
        }
        toast("Персонаж «"+n+"» удалён");
      }catch(err){toast("Не удалось удалить персонажа: "+err.message)}
    };

    wrap.appendChild(b);
    wrap.appendChild(del);
    e.appendChild(wrap);
  })
}
async function selectChar(n){
  state.emotion=n;
  state.paths=await window.api.characterPaths(n);
  renderEmotions();
  state.talking=false;
  state.blink=false;
  updateAvatar();
  if(!state.paths.some(Boolean)) toast("Не удалось загрузить изображения персонажа");
}
function updateAvatar(){
  if(!state.paths.length)return;
  const idx=state.blink?(state.talking?2:3):(state.talking?0:1);
  const src=state.paths[idx];
  if(!src){ $("avatar").removeAttribute("src"); return; }
  $("avatar").src=src;
  $("avatar").style.width=state.scale+"%";
}
$("threshold").oninput=e=>{state.threshold=+e.target.value;$("thresholdText").textContent=state.threshold+"%"};
$("scale").oninput=e=>{state.scale=+e.target.value;updateAvatar()};
$("panelBtn").onclick=()=>$("floatingPanel").classList.toggle("hidden");
$("hidePanel").onclick=()=>$("floatingPanel").classList.add("hidden");

let drag=false,dx=0,dy=0;
$("dragbar").onpointerdown=e=>{drag=true;const r=$("floatingPanel").getBoundingClientRect();dx=e.clientX-r.left;dy=e.clientY-r.top;$("dragbar").setPointerCapture(e.pointerId)};
$("dragbar").onpointermove=e=>{if(!drag)return;const c=$("canvas").getBoundingClientRect(),p=$("floatingPanel");let x=e.clientX-c.left-dx,y=e.clientY-c.top-dy;x=Math.max(0,Math.min(c.width-p.offsetWidth,x));y=Math.max(0,Math.min(c.height-p.offsetHeight,y));p.style.left=x+"px";p.style.top=y+"px"};
$("dragbar").onpointerup=()=>drag=false;

async function setupMics(){
  try{
    const stream=await navigator.mediaDevices.getUserMedia({audio:true});
    const devices=await navigator.mediaDevices.enumerateDevices();
    $("mic").innerHTML="";
    devices.filter(d=>d.kind==="audioinput").forEach((d,i)=>{const o=document.createElement("option");o.value=d.deviceId;o.textContent=d.label||`Микрофон ${i+1}`;$("mic").appendChild(o)});
    if(stream)stream.getTracks().forEach(t=>t.stop());
    startMeter($("mic").value);
  }catch(e){$("speech").textContent="Нет доступа";toast("Разрешите доступ к микрофону")}
}
async function startMeter(deviceId){
  try{
    if(window.__audioStream)window.__audioStream.getTracks().forEach(t=>t.stop());
    const stream=await navigator.mediaDevices.getUserMedia({audio:deviceId?{deviceId:{exact:deviceId}}:true});
    window.__audioStream=stream;
    const ac=new AudioContext(),src=ac.createMediaStreamSource(stream),an=ac.createAnalyser();an.fftSize=512;src.connect(an);
    const data=new Uint8Array(an.fftSize);
    function loop(){
      if(!window.__audioStream)return;
      an.getByteTimeDomainData(data);let sum=0;
      for(const v of data){const x=(v-128)/128;sum+=x*x}
      const rms=Math.sqrt(sum/data.length),pct=Math.min(100,Math.round(rms*360));
      $("meterFill").style.width=pct+"%";$("level").textContent=pct+"%";
      if(!state.talking&&pct>=state.threshold)state.talking=true;
      else if(state.talking&&pct<Math.max(2,state.threshold-10))state.talking=false;
      $("speech").textContent=state.talking?"Говорит":"Молчит";updateAvatar();requestAnimationFrame(loop)
    }loop()
  }catch(e){toast("Не удалось открыть выбранный микрофон")}
}
$("mic").onchange=e=>startMeter(e.target.value);

renderSlots();
loadChars().then(()=>{if(state.characters[0])selectChar(state.characters[0])});
setupMics();
setInterval(()=>{state.blink=true;updateAvatar();setTimeout(()=>{state.blink=false;updateAvatar()},130)},Math.floor(4000+Math.random()*2500));
