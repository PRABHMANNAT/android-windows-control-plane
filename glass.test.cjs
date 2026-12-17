const {test} = require("node:test");
const assert = require("node:assert/strict");
const {apply} = require("./Install-Glass.cjs");

const header = () => ({id:"header",type:"html",options:{html:"<body><header></header></body>"}});
const audio = () => [header(),{id:"volume",type:"volume"}];
test("Reinstall keeps a single picker and preserves the native inbox and both audio tabs",()=>{
  const settings={display:{},pages:[
    {id:"desk",title:"Performance",widgets:[header()]},
    {id:"laptop-control-deck",title:"Audio",widgets:audio()},
    {id:"notifications",title:"Notifications",widgets:[
      {id:"notification-sessions",type:"sessions"},{id:"windows-inbox",type:"inbox"}
    ]}
  ]};
  const tabs={audio:audio(),media:[header(),{id:"player",type:"media"}]};
  apply(settings,tabs);
  const first=structuredClone({settings,tabs});
  apply(settings,tabs);
  assert.deepEqual({settings,tabs},first);
  assert.equal(settings.pages.length,4);
  assert.equal(settings.pages.at(-1).subPage,true);
  assert.equal(settings.display.pageBar,"hidden");
  const cards=settings.pages[2].widgets;
  assert.deepEqual(cards.map(w=>w.type),["html","sessions","inbox"]);
  for(const layout of [cards,cards.map(w=>w.upright)]){
    const cells=new Set();
    for(const w of layout){
      for(let x=w.x;x<w.x+w.w;x++)for(let y=w.y;y<w.y+w.h;y++)cells.add(x+","+y);
    }
    assert.equal(cells.size,72);
  }
  for(const layout of [cards,tabs.audio,tabs.media]){
    assert.equal(layout[0].options.html.match(/id="pb-pages"/g).length,1);
  }
});
test("Custom main pages keep the existing navigation",()=>{
  const settings={display:{pageBar:"dots"},pages:[{id:"custom"}]};
  assert.throws(()=>apply(settings,{}),/Unrecognized page/);
  assert.equal(settings.display.pageBar,"dots");
});
