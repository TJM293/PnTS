const {app,BrowserWindow,ipcMain,dialog,session,Menu} = require("electron");
const path=require("path"), fs=require("fs");

// Keep Chromium rendering active when the Electron window is fully covered.
// This is important for OBS Window Capture.
app.commandLine.appendSwitch("disable-backgrounding-occluded-windows");
app.commandLine.appendSwitch("disable-renderer-backgrounding");

let win;
function createWindow(){
  win=new BrowserWindow({
    width:1180,height:760,minWidth:900,minHeight:620,
    icon:path.join(__dirname,"assets","PNGTuber_Studio.ico"),
    backgroundColor:"#101114",
    autoHideMenuBar:true,
    webPreferences:{
      preload:path.join(__dirname,"preload.js"),
      contextIsolation:true,nodeIntegration:false,
      // Do not throttle requestAnimationFrame/timers when the window is covered/minimized.
      backgroundThrottling:false
    }
  });
  win.loadFile(path.join(__dirname,"src","index.html"));
}
app.whenReady().then(()=>{
  session.defaultSession.setPermissionRequestHandler((webContents,permission,callback)=>{
    callback(permission==="media");
  });
  Menu.setApplicationMenu(null);
  createWindow();
  app.on("activate",()=>{if(BrowserWindow.getAllWindows().length===0)createWindow()});
});
app.on("window-all-closed",()=>{if(process.platform!=="darwin")app.quit()});

ipcMain.handle("pick-four",async()=>{
  const r=await dialog.showOpenDialog(win,{
    properties:["openFile","multiSelections"],
    filters:[{name:"PNG",extensions:["png"]}]
  });
  if(r.canceled) return [];
  return await Promise.all(r.filePaths.map(async p=>({
    path:p,name:path.basename(p),
    data:"data:image/png;base64,"+fs.readFileSync(p).toString("base64")
  })));
});
ipcMain.handle("save-character",async(_,data)=>{
  const safe=(data.name||"character").trim().toLowerCase()
    .replace(/[^a-z0-9а-яё_-]+/gi,"_")||"character";
  const dir=path.join(app.getPath("userData"),"characters",safe);
  fs.mkdirSync(dir,{recursive:true});
  const names=["open_open.png","open_closed.png","closed_open.png","closed_closed.png"];
  for(let i=0;i<4;i++) fs.copyFileSync(data.paths[i],path.join(dir,names[i]));
  return {name:safe};
});
ipcMain.handle("list-characters",async()=>{
  const base=path.join(app.getPath("userData"),"characters"); fs.mkdirSync(base,{recursive:true});
  return fs.readdirSync(base).filter(x=>fs.statSync(path.join(base,x)).isDirectory());
});
ipcMain.handle("character-paths",async(_,name)=>{
  const dir=path.join(app.getPath("userData"),"characters",name);
  const names=["open_open.png","open_closed.png","closed_open.png","closed_closed.png"];
  return names.map(x=>{
    const p=path.join(dir,x);
    if(!fs.existsSync(p)) return "";
    return "data:image/png;base64,"+fs.readFileSync(p).toString("base64");
  });
});


ipcMain.handle("delete-character",async(_,name)=>{
  const safe=String(name||"").trim();
  if(!/^[a-z0-9а-яё_-]+$/i.test(safe)) throw new Error("Недопустимое имя персонажа");
  const dir=path.join(app.getPath("userData"),"characters",safe);
  if(!fs.existsSync(dir)) return {deleted:false};
  fs.rmSync(dir,{recursive:true,force:true});
  return {deleted:true,name:safe};
});
