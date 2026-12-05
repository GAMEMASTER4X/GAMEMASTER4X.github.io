(function(){
"use strict";
var KEY="g4x-theme-preference";
var root=document.documentElement;
var media=null;
var preference="system";
var currentTheme="dark";
var reducedMotion=false;
try{media=window.matchMedia?window.matchMedia("(prefers-color-scheme: light)"):null;}catch(error){media=null;}
try{reducedMotion=!!(window.matchMedia&&window.matchMedia("(prefers-reduced-motion: reduce)").matches);}catch(error){reducedMotion=false;}
function readPreference(){
 try{var value=window.localStorage.getItem(KEY);return value==="light"||value==="dark"?value:"system";}catch(error){return "system";}
}
function systemTheme(){return media&&media.matches?"light":"dark";}
function updateControls(){
 document.querySelectorAll("[data-theme-choice]").forEach(function(button){
  var selected=button.getAttribute("data-theme-choice")===preference;
  button.setAttribute("aria-pressed",String(selected));
  button.classList.toggle("is-selected",selected);
 });
}
function setMetaColor(theme){
 var meta=document.querySelector('meta[name="theme-color"]');
 if(meta)meta.setAttribute("content",theme==="light"?"#f5f8f3":"#07110c");
}
function apply(theme,animate,origin){
 var next=theme==="light"?"light":"dark";
 if(next===currentTheme){updateControls();return;}
 var allowed=!!animate&&!reducedMotion&&document.body;
 var overlay=null;
 if(allowed){
  var point=origin||{x:window.innerWidth/2,y:window.innerHeight/2};
  overlay=document.createElement("div");
  overlay.className="theme-transition-overlay";
  overlay.setAttribute("aria-hidden","true");
  overlay.style.setProperty("--theme-x",point.x+"px");
  overlay.style.setProperty("--theme-y",point.y+"px");
  document.body.appendChild(overlay);
  root.classList.add("theme-transitioning");
 }
 currentTheme=next;
 root.setAttribute("data-theme",next);
 root.style.colorScheme=next;
 setMetaColor(next);
 updateControls();
 if(overlay){
  var finish=function(){if(overlay.parentNode)overlay.parentNode.removeChild(overlay);root.classList.remove("theme-transitioning");};
  overlay.addEventListener("animationend",finish,{once:true});
  window.setTimeout(finish,1050);
 }
}
function resolve(animate,origin){apply(preference==="system"?systemTheme():preference,animate,origin);}
function choose(value,button){
 if(value!=="system"&&value!=="light"&&value!=="dark")return;
 preference=value;
 root.setAttribute("data-theme-preference",preference);
 try{if(value==="system")window.localStorage.removeItem(KEY);else window.localStorage.setItem(KEY,value);}catch(error){}
 resolve(true,button? (function(){var rect=button.getBoundingClientRect();return{x:rect.left+rect.width/2,y:rect.top+rect.height/2};})():null);
 updateControls();
}
preference=readPreference();
currentTheme=preference==="system"?systemTheme():preference;
root.setAttribute("data-theme",currentTheme);
root.setAttribute("data-theme-preference",preference);
root.style.colorScheme=currentTheme;
setMetaColor(currentTheme);
if(media){
 var onSystemChange=function(){if(preference==="system")apply(systemTheme(),true);};
 if(media.addEventListener)media.addEventListener("change",onSystemChange);
 else if(media.addListener)media.addListener(onSystemChange);
}
document.addEventListener("click",function(event){
 var button=event.target.closest("[data-theme-choice]");
 if(button){event.preventDefault();choose(button.getAttribute("data-theme-choice"),button);}
});
document.addEventListener("DOMContentLoaded",updateControls);
window.G4XTheme={getPreference:function(){return preference;},getTheme:function(){return currentTheme;},setPreference:choose};
})();