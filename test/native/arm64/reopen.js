(async () => {
  const { ScratchJr: S, Palette } = Q;
  const el = (id) => document.getElementById(id);
  const wait = (ms) => new Promise((r) => setTimeout(r, ms));
  const expect = (v, msg) => {
    if (!v) throw Error(msg);
    console.log("PASS " + msg);
  };
  if (location.pathname.endsWith("index.html")) {
    location.href = "editor.html?pmd5=" + localStorage.qa + "&mode=edit";
    return "navigate";
  }
  try {
    const drag = function(block, x, y) {
      const node = block.blockshape, b = node.getBoundingClientRect();
      move(node, "mousedown", b.left + 22, b.top + 22);
      move(window, "mousemove", b.left + 35, b.top + 22);
      move(window, "mousemove", x, y);
      move(window, "mouseup", x, y);
    };
    const sprite = el(localStorage.spr).owner;
    const scripts = el(sprite.id + "_scripts").owner;
    const line = scripts.getBlocksType(["onflag"])[0];
    expect(line.next.getArgValue() === "?5" && line.next.next.getArgValue() === 1, "random and seconds restored");
    expect(S.stage.currentPage.md5 === localStorage.bg, "backdrop restored");
    const newSprite = Array.from(S.stage.currentPage.div.children).map((e) => e.owner).find((o) => o && o.md5 === localStorage.md5);
    expect(newSprite && !newSprite.readOnly && newSprite.svg.querySelector("text").textContent === "Звёзды" && newSprite.svg.querySelector("mask"), "text and eraser restored");
    expect(el("scores").textContent.includes("0"), "score restored to zero");
    await wait(600);
    const area = el("scripts").getBoundingClientRect();
    console.log(JSON.stringify({ w: innerWidth, area, scroll: el("scriptscontainer").getBoundingClientRect() }));
    expect(area.right === innerWidth && area.bottom === innerHeight && el("scriptscontainer").offsetWidth === innerWidth, "resize fills screen");
    const box = { left: innerWidth - 97, top: area.y + 16, offsetWidth: 76, offsetHeight: 66 };
    expect(Palette.getLandingPlace(box) === "scripts", "right edge keeps block");
    box.top = area.y - 62;
    expect(Palette.getLandingPlace(box) === "palette", "upward deletes");
    Palette.selectCategory(5);
    const sc2 = el(newSprite.id + "_scripts").owner;
    sc2.recreateStrip([["onflag", "null", 200, 20], ["scoreset", 84, 0, 0], ["scoreadd", 30, 0, 0]]);
    newSprite.homex = 420;
    newSprite.homey = 280;
    S.startGreenFlagThreads();
    await wait(300);
    expect(newSprite.score === 99 && sprite.score >= 1 && sprite.score <= 5, "separate scores capped 99");
    S.stopStrips();
    const low = sc2.recreateStrip([["scoreadd", -99, 150, 95], ["scoreadd", -2, 0, 0]]);
    S.runtime.addRunScript(newSprite, low[0]);
    await wait(180);
    expect(newSprite.score === 0, "floor zero");
    const reset = sc2.recreateStrip([["scoreset", 5, 310, 95], ["scorereset", "null", 0, 0], ["stopall", "null", 0, 0]]);
    S.runtime.addRunScript(newSprite, reset[0]);
    await wait(180);
    expect(newSprite.score === 0 && S.runtime.threadsRunning.length === 0, "reset and stop block");
    const move = (node, kind, x, y) => node.dispatchEvent(new MouseEvent(kind, { bubbles: true, cancelable: true, clientX: x, clientY: y, button: 0, buttons: 1 }));
    const current = S.getActiveScript().owner;
    const original = current.getBlocks().length;
    drag(Palette.getBlockNamed("scorereset").owner, innerWidth - 97, area.y + 192);
    await wait(250);
    const dropped = current.getBlocks().find((b) => b.blocktype === "scorereset");
    expect(current.getBlocks().length === original + 1 && dropped && dropped.div.left > innerWidth * 0.75, "drag into right quarter");
    drag(dropped, 545, area.y - 33);
    await wait(200);
    expect(current.getBlocks().length === original, "drag up to remove");
    const mouse = (n) => n.dispatchEvent(new MouseEvent("mousedown", { bubbles: true, cancelable: true }));
    mouse(el("full"));
    await wait(200);
    expect(el("stopall").getBoundingClientRect().width > 0 && S.inFullscreen, "stop in fullscreen");
    mouse(el("full"));
    await wait(250);
    expect(!S.inFullscreen && el("scriptscontainer").offsetWidth === innerWidth, "exit fullscreen");
    Palette.selectCategory(4);
    mouse(line.next.arg.input);
    await wait(300);
    return "ok";
  } catch (e) {
    console.error(e.stack);
    return "fail " + e.message;
  }
})();
