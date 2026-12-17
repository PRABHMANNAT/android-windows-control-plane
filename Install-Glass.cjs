// Apply after the page installers. Only local settings and the two local audio layouts are touched.
const fs = require("node:fs");
const path = require("node:path");
const read = file => fs.readFileSync(path.join(__dirname,file),"utf8");
const css = read("obsidian.css");
const picker = "pb-all-pages";
const button = `<button id="pb-pages" type="button" aria-label="View all pages">
<svg viewBox="0 0 20 20" aria-hidden="true"><rect x="1" y="1" width="7.5" height="7.5" rx="2.2"/><rect x="11.5" y="1" width="7.5" height="7.5" rx="2.2"/><rect x="1" y="11.5" width="7.5" height="7.5" rx="2.2"/><rect x="11.5" y="11.5" width="7.5" height="7.5" rx="2.2"/></svg></button>`;
const bare = {style:"borderless",padding:0,border:false,shadow:false};
const glass = {style:"glass",radius:22,gap:9,pagePadding:10,padding:12,font:"sans",
  textColor:"#F6F7FA",controlColor:"#E2E9F2",controlFill:12,border:true,shadow:true};
const full = (id,html) => ({id,type:"html",x:0,y:0,w:12,h:6,upright:{x:0,y:0,w:6,h:12},
  appearance:bare,options:{html,transparent:true}});
const targets = {
  "dual-clock":["photo","body"],focus:["photo","body"],desk:["screen","header"],
  "laptop-control-deck":["strip","header"],"laptop-system-controls":["screen","header"],
  "laptop-desktop-mouse":["strip","body"],usage:["screen","#claude header"],
  "github-activity":["screen","body"],"ai-launcher":["screen","header"],"web-launcher":["screen","header"],
  services:["native","body"],notifications:["native","body"]
};
function decorate(widget,id) {
  const [variant,selector] = targets[id];
  const html = widget.options.html.replace(/<!--pb-start-->[\s\S]*?<!--pb-end-->/g,"");
  if(!html.includes("</body>")) throw Error("Unknown HTML for "+id);
  const block = `<!--pb-start--><style>${css}</style><script>
  (function(){
    document.body.classList.add('pb-${variant}');
    const host=document.querySelector('${selector}');
    host.insertAdjacentHTML('afterbegin','${button.replace(/\n/g,"")}');
    document.getElementById('pb-pages').onclick=function(e){
      e.stopPropagation();
      window.phonebox.goto('${picker}');
    };
  })();
  </script><!--pb-end-->`;
  widget.options.html = html.replace("</body>",()=>block+"</body>");
}
function finishPage(page){
  const {id,widgets}=page;
  if(!targets[id]) throw Error("Unrecognized page "+id);
  if(id==="services" || id==="notifications"){
    const header = full(id+"-glass-header",`<!doctype html><html><body>${id==="services"?"Services":"Notifications"}</body></html>`);
    const slots = id==="services" ? {uptime:[0,1,5,5,1,4],deploys:[5,1,7,3,5,4],activity:[5,4,7,2,9,3]}
      : {"notification-sessions":[0,1,5,5,1,4],"windows-inbox":[5,1,7,5,5,7]};
    const cards = widgets.filter(w=>w.id!==header.id);
    if(cards.length!==Object.keys(slots).length) throw Error("Unexpected layout "+id);
    for(const w of cards){
      const [x,y,width,h,row,rows]=slots[w.id];
      Object.assign(w,{x,y,w:width,h,upright:{x:0,y:row,w:6,h:rows}});
    }
    header.h=header.upright.h=1;
    page.widgets=[header,...cards];
    page.upright=true;
  }
  const widget=page.widgets.find(w=>w.type==="html");
  decorate(widget,id);
  widget.options.swipe=true;
  if(page.widgets.length===1) {
    page.appearance={...page.appearance,pagePadding:0};
    widget.appearance=bare;
    widget.upright={x:0,y:0,w:6,h:12};
    page.upright=true;
  }
  if(id==="laptop-desktop-mouse"){
    widget.upright={x:0,y:9,w:6,h:3};
    page.widgets.find(w=>w.type==="trackpad").upright={x:0,y:0,w:6,h:9};
  }
  if(page.widgets.length>1){
    page.appearance={...page.appearance,...glass};
    widget.appearance=bare;
    for(const w of page.widgets.filter(w=>w!==widget)){
      w.appearance={...w.appearance,padding:12,style:"glass",radius:22,widgetFill:48,useGlobalFill:false,border:true,shadow:true};
    }
  }
}
function apply(settings,tabs){
  const old=settings.pages.find(p=>p.id===picker);
  if(old && old.widgets[0]?.id!=="pb-page-grid") throw Error("Page id in use");
  const pages=settings.pages.filter(p=>p.enabled!==false && !p.subPage);
  for(const p of pages) finishPage(p);
  for(const widgets of Object.values(tabs))finishPage({id:"laptop-control-deck",widgets});
  const names=JSON.stringify(pages.map(p=>[p.id,p.title])).replaceAll("<","\\u003c");
  const html=read("all-pages.html").replace("/*PAGES*/[]",()=>names)
    .replace("<body>",()=>`<style>${css}</style><body class="pb-screen">`);
  const sub={id:picker,title:"All pages",subPage:true,enabled:true,upright:true,
    appearance:{...bare,pagePadding:0},widgets:[full("pb-page-grid",html)]};
  if(old) Object.assign(old,sub); else settings.pages.push(sub);
  Object.assign(settings.display,{pageBar:"hidden",accent:"#C5D5E7",pageAnimation:"fade"});
}
async function install(){
  const api="http://127.0.0.1:8765/api/settings";
  const dir=path.join(process.env.LOCALAPPDATA,"PhoneBox","dashboard");
  const file=path.join(dir,"audio-tabs.json");
  const raw=fs.readFileSync(file,"utf8");
  const tabs=JSON.parse(raw.replace(/^\uFEFF/,""));
  const res=await fetch(api);
  const version=res.headers.get("X-Config-Version");
  if(!res.ok||!version)throw Error("No versioned settings");
  const settings=await res.json();
  const wallpaper=await fetch("http://127.0.0.1:8765/api/wallpaper");
  if(![200,404].includes(wallpaper.status))throw Error("Unable to check wallpaper");
  const backup=JSON.stringify({pages:settings.pages,display:{wallpaper:settings.display.wallpaper,pageBar:settings.display.pageBar,
    accent:settings.display.accent,pageAnimation:settings.display.pageAnimation},tabs});
  apply(settings,tabs);
  if(wallpaper.status===404)settings.display.wallpaper={dim:0,blur:0};
  fs.writeFileSync(path.join(dir,"pre-obsidian-"+Date.now()+".json"),backup);
  const result=await fetch(api,{method:"PUT",headers:{"Content-Type":"application/json","X-Config-Version":version},body:JSON.stringify(settings)});
  if(!result.ok)throw Error("Settings rejected "+result.status);
  fs.writeFileSync(file,JSON.stringify(tabs));
  if(wallpaper.status===404){
    const saved=await result.json();
    const upload=await fetch(api+"/wallpaper",{method:"POST",headers:{"Content-Type":"image/png","X-Config-Version":saved.version},
      body:fs.readFileSync(path.join(__dirname,"assets","obsidian.png"))});
    if(!upload.ok)throw Error("Pages installed but wallpaper upload failed: "+upload.status);
  }
  console.log("Applied glass and All pages");
}
if(require.main===module) install().catch(e=>{console.error(e.message);process.exitCode=1});
module.exports={apply};
