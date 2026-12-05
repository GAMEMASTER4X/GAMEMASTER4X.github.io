(function(){
"use strict";
var KEY="g4x-theme-preference";
var root=document.documentElement;
var media=null;
var preference="system";
var currentTheme="dark";
try{media=window.matchMedia?window.matchMedia("(prefers-color-scheme: light)"):null;}catch(error){media=null;}
function readPreference(){try{var value=window.localStorage.getItem(KEY);return value==="light"||value==="dark"?value:"system";}catch(error){return "system";}}
function systemTheme(){return media&&media.matches?"light":"dark";}
function updateControls(){document.querySelectorAll("[data-theme-choice]").forEach(function(button){var selected=button.getAttribute("data-theme-choice")===preference;button.setAttribute("aria-pressed",String(selected));button.classList.toggle("is-selected",selected);});}
function setMetaColor(theme){var meta=document.querySelector('meta[name="theme-color"]');if(meta)meta.setAttribute("content",theme==="light"?"#f2f7f3":"#07110c");}
function navigationPairs(){return [["menu-toggle","category-drawer","drawer-backdrop"],["profile-menu-toggle","profile-category-drawer","profile-drawer-backdrop"]];
 pairs;}
function syncNavigationAccessibility(){
 var desktop=window.innerWidth>=1000;
 navigationPairs().forEach(function(ids){var toggle=document.getElementById(ids[0]),drawer=document.getElementById(ids[1]);if(!drawer)return;if(desktop){drawer.classList.remove("open");drawer.setAttribute("aria-hidden","false");if(toggle)toggle.setAttribute("aria-expanded","false");}else{drawer.setAttribute("aria-hidden",String(!drawer.classList.contains("open")));}});
 if(desktop)document.body.classList.remove("drawer-open");
}
function closeNavigation(){
 navigationPairs().forEach(function(ids){var toggle=document.getElementById(ids[0]),drawer=document.getElementById(ids[1]),backdrop=document.getElementById(ids[2]);if(drawer){drawer.classList.remove("open");drawer.setAttribute("aria-hidden",String(window.innerWidth<1000));}if(backdrop)backdrop.classList.remove("visible");if(toggle)toggle.setAttribute("aria-expanded","false");});
 document.body.classList.remove("drawer-open");
 var activeToggle=document.getElementById("menu-toggle")||document.getElementById("profile-menu-toggle");
 if(activeToggle&&window.innerWidth<1000)activeToggle.focus();
}
function apply(theme){currentTheme=theme==="light"?"light":"dark";root.setAttribute("data-theme",currentTheme);root.setAttribute("data-theme-preference",preference);root.style.colorScheme=currentTheme;setMetaColor(currentTheme);updateControls();}
function resolve(){apply(preference==="system"?systemTheme():preference);}
function choose(value){
 if(value!=="system"&&value!=="light"&&value!=="dark")return;
 preference=value;root.setAttribute("data-theme-preference",preference);
 try{if(value==="system")window.localStorage.removeItem(KEY);else window.localStorage.setItem(KEY,value);}catch(error){}
 resolve();closeNavigation();
}
preference=readPreference();currentTheme=preference==="system"?systemTheme():preference;
root.setAttribute("data-theme",currentTheme);root.setAttribute("data-theme-preference",preference);root.style.colorScheme=currentTheme;setMetaColor(currentTheme);
if(media){var onSystemChange=function(){if(preference==="system")resolve();};if(media.addEventListener)media.addEventListener("change",onSystemChange);else if(media.addListener)media.addListener(onSystemChange);}
document.addEventListener("click",function(event){var button=event.target.closest("[data-theme-choice]");if(button){event.preventDefault();choose(button.getAttribute("data-theme-choice"));}});
document.addEventListener("DOMContentLoaded",function(){updateControls();syncNavigationAccessibility();});
window.addEventListener("resize",syncNavigationAccessibility);
window.G4XTheme={getPreference:function(){return preference;},getTheme:function(){return currentTheme;},setPreference:choose};
})();