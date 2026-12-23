(async () => {
  if (location.pathname.endsWith("index.html")) {
    if (!document.getElementById("startcode").onmousedown) throw Error("splash failed");
    await new Promise(resolve => setTimeout(resolve, 2450));
    const button = document.getElementById('downloadUpdate');
    if (!button.offsetWidth || !button.onclick) throw Error('missing update button');
    console.log('QA menu');
    await new Promise(resolve => setTimeout(resolve, 250));
    button.click();
    if (!button.disabled) throw Error('no update request');
    for (let i=0; i<120 && button.disabled; i++) await new Promise(resolve => setTimeout(resolve, 100));
    if (button.disabled) throw Error('updater did not finish');
    console.log('PASS update IPC and button');
    location.href = "editor.html?pmd5=" + localStorage.qa + "&mode=edit";
    return "navigate";
  }
  const stage = document.getElementById("stage").owner;
  const line = document.getElementById(localStorage.spr + "_scripts").owner.getBlocksType(["onflag"])[0];
  if (!stage.currentPage || !line || line.next.getArgValue() !== "?5") throw Error("project restore failed");
  if (window.Q || window.require || !window.desktopIPC) throw Error("incorrect production renderer");
  document.getElementById("go").dispatchEvent(new MouseEvent("mousedown", { bubbles: true }));
  await new Promise((r) => setTimeout(r, 350));
  document.getElementById("stopall").dispatchEvent(new MouseEvent("mousedown", { bubbles: true }));
  const score = document.getElementById(localStorage.spr).owner.score;
  if (!(score > 0 && score <= 12)) throw Error("score failed");
  console.log("PASS production UI with saved project, flag and stop");
  return "ok";
})();
