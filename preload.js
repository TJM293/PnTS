const {contextBridge,ipcRenderer}=require("electron");
contextBridge.exposeInMainWorld("api",{
  pickFour:()=>ipcRenderer.invoke("pick-four"),
  saveCharacter:d=>ipcRenderer.invoke("save-character",d),
  listCharacters:()=>ipcRenderer.invoke("list-characters"),
  characterPaths:n=>ipcRenderer.invoke("character-paths",n),
  deleteCharacter:n=>ipcRenderer.invoke("delete-character",n)
});