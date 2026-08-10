/* Offroad Launcher — front-end logic (Phase 1) */
(function () {
  "use strict";
  var hasBridge = (typeof Android !== "undefined");
  var $ = function (id) { return document.getElementById(id); };

  // ---------- Clock / date ----------
  function two(n){ return (n<10?"0":"")+n; }
  var DOW=["Sun","Mon","Tue","Wed","Thu","Fri","Sat"];
  var MON=["January","February","March","April","May","June","July","August","September","October","November","December"];
  var DOWL=["Sunday","Monday","Tuesday","Wednesday","Thursday","Friday","Saturday"];
  function tick(){
    var d=new Date();
    var hh=d.getHours(), mm=two(d.getMinutes());
    var t=two(hh)+":"+mm;
    $("clock").textContent=t; $("tbClock").textContent=t;
    $("dateText").textContent=DOW[d.getDay()]+", "+MON[d.getMonth()].slice(0,3)+" "+d.getDate();
    $("dateLong").textContent=DOWL[d.getDay()]+", "+MON[d.getMonth()]+" "+d.getDate();
  }
  setInterval(tick,1000); tick();

  // ---------- Inclinometer (fed by native sensors) ----------
  window.OL = window.OL || {};
  window.OL.onSensor = function (pitch, roll, azimuth) {
    var pv=$("pitchVeh"), rv=$("rollVeh");
    if(pv) pv.setAttribute("transform","rotate("+(-pitch)+" 60 37)");
    if(rv) rv.setAttribute("transform","rotate("+(roll)+" 60 37)");
    $("pitchVal").textContent=(pitch>0?"+":"")+pitch+"°";
    $("rollVal").textContent=(roll>0?"+":"")+roll+"°";
    var dial=$("compDial");
    if(dial) dial.setAttribute("transform","rotate("+(-azimuth)+" 40 40)");
  };

  // ---------- Apps: drawer + dock + shortcuts ----------
  var APPS=[];               // [{label,pkg}]
  var byPkg={};              // pkg -> label

  function loadApps(){
    if(!hasBridge){ return; }
    try{
      APPS=JSON.parse(Android.getApps()||"[]");
    }catch(e){ APPS=[]; }
    byPkg={}; APPS.forEach(function(a){ byPkg[a.pkg]=a.label; });
    buildDrawer(APPS);
    buildDock();
    buildShortcuts();
  }

  function firstInstalled(cands){
    for(var i=0;i<cands.length;i++){
      if(byPkg[cands[i]] || (hasBridge && Android.isInstalled(cands[i]))) return cands[i];
    }
    return null;
  }
  function launch(pkg){ if(hasBridge && pkg) Android.launch(pkg); }

  // Dock slots — customizable later; candidate package names are best-guess and
  // fall back to opening the drawer if the app isn't found on this unit.
  var DOCK=[
    {type:"apps", label:"Apps", cls:"apps"},
    {label:"CP",  cls:"cp",  cands:["com.autokit.carkit","com.autokit","com.zjinnova.zlink","cn.manstep.phonemirrorBox","com.carlink.carplay"]},
    {label:"FM",  cls:"fm",  cands:["com.syu.radio","com.fyt.radio","com.hzbhd.radio","com.android.fmradio"]},
    {label:"onX", cls:"onx", cands:["com.onxmaps.offroad","com.onxmaps.hunt"]},
    {label:"▶", cls:"yt", cands:["com.google.android.youtube"]},
    {label:"♪", cls:"mu", cands:["com.spotify.music","com.google.android.apps.youtube.music"]}
  ];
  function buildDock(){
    var dock=$("dock"); dock.innerHTML="";
    DOCK.forEach(function(slot){
      var el=document.createElement("div");
      el.className="tbtile "+(slot.cls||"");
      if(slot.type==="apps"){
        el.innerHTML='<svg style="width:1.8em;height:1.8em" viewBox="0 0 24 24" fill="currentColor"><path d="M4 4h6v6H4zM14 4h6v6h-6zM4 14h6v6H4zM14 14h6v6h-6z"/></svg>';
        el.onclick=openDrawer;
      }else{
        el.textContent=slot.label;
        var pkg=firstInstalled(slot.cands||[]);
        if(pkg){ el.onclick=function(){ launch(pkg); }; }
        else { el.classList.add("missing"); el.onclick=openDrawer; }
      }
      dock.appendChild(el);
    });
  }

  function buildShortcuts(){
    var row=$("shortcutRow"); row.innerHTML="";
    var picks=[
      {t:"CP", p:["com.autokit.carkit","com.autokit","com.zjinnova.zlink"]},
      {t:"▶", p:["com.google.android.youtube"]},
      {t:"onX", p:["com.onxmaps.offroad"]},
      {t:"♪", p:["com.spotify.music"]}
    ];
    picks.forEach(function(s){
      var el=document.createElement("div"); el.className="appic"; el.textContent=s.t;
      var pkg=firstInstalled(s.p);
      el.onclick = pkg ? function(){ launch(pkg); } : openDrawer;
      row.appendChild(el);
    });
    var add=document.createElement("div"); add.className="appic"; add.textContent="+";
    add.onclick=openDrawer; row.appendChild(add);
  }

  // ---------- Drawer ----------
  function buildDrawer(list){
    var g=$("drawerGrid"); g.innerHTML="";
    list.forEach(function(a){
      var el=document.createElement("div"); el.className="dapp";
      var letter=(a.label||"?").trim().charAt(0).toUpperCase();
      el.innerHTML='<div class="di">'+letter+'</div><div class="dn">'+escapeHtml(a.label)+'</div>';
      el.onclick=function(){ launch(a.pkg); closeDrawer(); };
      g.appendChild(el);
    });
  }
  function escapeHtml(s){ return (s||"").replace(/[&<>"]/g,function(c){return{"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"}[c];}); }
  function openDrawer(){ $("drawer").classList.add("open"); $("search").value=""; filterDrawer(""); }
  function closeDrawer(){ $("drawer").classList.remove("open"); }
  function filterDrawer(q){
    q=(q||"").toLowerCase();
    var items=$("drawerGrid").children;
    for(var i=0;i<items.length;i++){
      var name=items[i].querySelector(".dn").textContent.toLowerCase();
      items[i].style.display = name.indexOf(q)>=0 ? "" : "none";
    }
  }
  $("drawerClose").onclick=closeDrawer;
  $("search").addEventListener("input",function(e){ filterDrawer(e.target.value); });

  // ---------- Map switch + launch ----------
  var mapPkg={ onx:["com.onxmaps.offroad","com.onxmaps.hunt"], gmaps:["com.google.android.apps.maps"] };
  var currentMap="onx";
  $("mapSwitch").addEventListener("click",function(e){
    var b=e.target.closest("button"); if(!b) return;
    e.stopPropagation();
    Array.prototype.forEach.call(this.querySelectorAll("button"),function(x){ x.classList.toggle("on",x===b); });
    currentMap=b.dataset.m;
    if(currentMap==="onx"){ $("mapName").textContent="onX Offroad"; }
    else { $("mapName").textContent="Google Maps"; }
  });
  document.querySelector(".mapT").addEventListener("click",function(){
    launch(firstInstalled(mapPkg[currentMap])||"");
  });

  // ---------- Scenes ----------
  Array.prototype.forEach.call(document.querySelectorAll(".scene"),function(s){
    s.addEventListener("click",function(){
      document.querySelectorAll(".scene").forEach(function(x){ x.classList.remove("act"); });
      s.classList.add("act");
    });
  });

  // ---------- Settings (set default launcher) ----------
  $("settingsBtn").addEventListener("click",function(){ if(hasBridge) Android.openHomeSettings(); });

  // ---------- Media (Phase 2: real media session). Hidden until playing. ----------
  window.OL.setNowPlaying = function (playing, title, artist) {
    var mt=$("mediaTile"), tb=$("tbMedia");
    if(playing){
      mt.classList.add("playing"); tb.classList.add("playing");
      $("npTitle").textContent=title||""; $("npArtist").textContent=artist||"";
      $("tbNpTitle").textContent=(title||"")+(artist?" — "+artist:""); $("tbNpArtist").textContent=artist||"";
    } else { mt.classList.remove("playing"); tb.classList.remove("playing"); }
  };

  // ---------- Boot ----------
  loadApps();
  // Refresh app list when returning to home
  document.addEventListener("visibilitychange",function(){ if(!document.hidden) loadApps(); });
})();
