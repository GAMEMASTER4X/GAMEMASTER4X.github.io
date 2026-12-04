"use strict";
const CONFIG={
  api:"https://api.modrinth.com/v2/user/2as4YvSu/projects",
  userApi:"https://api.modrinth.com/v2/user/2as4YvSu",
  profile:"https://modrinth.com/user/2as4YvSu",
  curseForgeLinks:{
    "PwSV3D5g":"https://www.curseforge.com/minecraft/texture-packs/fresh-vanilla-plus",
    "HWDW2iA3":"https://www.curseforge.com/minecraft/texture-packs/inter-glyphs"
  },
  featured:["PwSV3D5g","HWDW2iA3","2JnxvcRy","QXnuWOoc"]
};
const $=(selector,root=document)=>root.querySelector(selector);
const $$=(selector,root=document)=>Array.from(root.querySelectorAll(selector));
const grid=$("#project-grid"),statusLine=$("#project-status"),searchInput=$("#project-search"),sortSelect=$("#project-sort");
const showcase=$("#showcase"),showcasePanel=$(".showcase-panel"),content=$("#showcase-content");
const lightbox=$("#lightbox"),lightboxImage=$("#lightbox-image"),caption=$("#lightbox-caption");
let projects=[],gallery=[],galleryIndex=0,lastFocus=null,activeFilter="all",profile=null;
const categoryNames={all:"All projects",resourcepack:"Resource Packs",shader:"Shaders",mod:"Mods",modpack:"Modpacks",datapack:"Data Packs",plugin:"Plugins",font:"Fonts & Glyphs"};
$("#year").textContent=String(new Date().getFullYear());

function escapeHTML(value){
  return String(value??"").replace(/[&<>"']/g,char=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[char]));
}
function safeURL(value){
  try{const url=new URL(value);return url.protocol==="https:"||url.protocol==="http:"?url.href:"";}
  catch{return "";}
}
async function fetchJSON(url,timeoutMs=9000){
  const controller=new AbortController();
  const timer=setTimeout(()=>controller.abort(),timeoutMs);
  try{
    const response=await fetch(url,{headers:{Accept:"application/json"},cache:"default",signal:controller.signal});
    if(!response.ok)throw new Error("HTTP "+response.status+" for "+url);
    return await response.json();
  }finally{clearTimeout(timer);}
}
function compact(value){return new Intl.NumberFormat(undefined,{notation:"compact",maximumFractionDigits:1}).format(Number(value)||0);}
function slug(project){return project.slug||String(project.title||"").toLowerCase().replace(/[^a-z0-9]+/g,"-").replace(/^-|-$/g,"");}
function isFeatured(project){return CONFIG.featured.includes(project.id);}
function projectType(project){
  const type=String(project.project_type||"").toLowerCase();
  const categories=(project.categories||[]).concat(project.additional_categories||[]).map(value=>String(value).toLowerCase());
  if(categories.includes("fonts")||categories.includes("font")||/font|glyph|typeface/.test(String(project.title||"")+" "+String(project.description||"")))return "font";
  return ["resourcepack","shader","mod","modpack","datapack","plugin"].includes(type)?type:"other";
}
function versions(project){
  const list=Array.isArray(project.game_versions)?project.game_versions:(Array.isArray(project.versions)?project.versions:[]);
  return list.length?list.slice(0,4).join(", ")+(list.length>4?" +"+(list.length-4):""):"Versions not listed";
}
function resolution(project){
  const categories=(project.categories||[]).concat(project.additional_categories||[]);
  const found=categories.find(value=>/^(8x|16x|32x|48x|64x|128x|256x|512x|1024x)$/i.test(String(value)));
  return found?String(found).toUpperCase():"";
}
function setAvatars(url){
  const fallback="/assets/images/gamemaster4x-logo.webp";
  const source=safeURL(url)||fallback;
  ["#header-avatar","#footer-avatar","#hero-avatar","#hero-art-avatar"].forEach(selector=>{
    const img=$(selector);
    if(!img)return;
    img.onerror=()=>{
      if(img.dataset.fallbackAttempted!=="true"){
        img.dataset.fallbackAttempted="true";
        img.src=fallback;
      }else{
        img.hidden=true;
      }
    };
    img.src=source;
  });
}
function renderProfileStats(){
  const total=projects.reduce((sum,item)=>sum+(Number(item.downloads)||0),0);
  const values={"#stat-projects":compact(projects.length),"#stat-downloads":compact(total),
    "#stat-followers":profile&&Number.isFinite(Number(profile.followers))?compact(profile.followers):"—",
    "#stat-since":String(profile&&profile.created?new Date(profile.created).getFullYear():"—")};
  Object.entries(values).forEach(([selector,value])=>{const node=$(selector);if(node)node.textContent=value;});
}
async function loadProfile(){
  try{
    profile=await fetchJSON(CONFIG.userApi,8000);
    setAvatars(safeURL(profile.avatar_url));
    const name=profile.name||profile.username||"GAMEMASTER4X";
    $("#profile-name").textContent=name;
    $("#profile-handle").textContent="@"+(profile.username||"2as4YvSu")+" · Modrinth creator";
    $("#profile-bio").textContent=profile.bio||"Minecraft creator focused on resource packs, interface design and visual experiences.";
    $("#footer-profile-line").textContent=name+" · Independent Minecraft creator";
  }catch(error){
    console.warn("Modrinth profile loading failed:",error);
    $("#profile-bio").textContent="Minecraft resource packs, interface design and creative experiments.";
  }
  renderProfileStats();
}
async function fetchProject(id){
  return fetchJSON("https://api.modrinth.com/v2/project/"+encodeURIComponent(id),8000);
}
function sortProjects(list){
  const mode=sortSelect.value;
  return list.sort((a,b)=>{
    if(mode==="downloads")return (Number(b.downloads)||0)-(Number(a.downloads)||0);
    if(mode==="newest")return new Date(b.updated||b.published||0)-new Date(a.updated||a.published||0);
    if(mode==="alphabetical")return String(a.title).localeCompare(String(b.title));
    return Number(isFeatured(b))-Number(isFeatured(a))||(Number(b.downloads)||0)-(Number(a.downloads)||0);
  });
}
function card(project){
  const projectSlug=slug(project),icon=safeURL(project.icon_url);
  const items=Array.isArray(project.gallery)?project.gallery:[];
  const featured=items.find(item=>item.featured)||items[0];
  const cover=featured?safeURL(featured.url):"";
  const categories=(project.categories||[]).concat(project.additional_categories||[]).filter(Boolean)
    .filter(value=>!/^(8x|16x|32x|48x|64x|128x|256x|512x|1024x)$/i.test(String(value)));
  const tags=categories.slice(0,3).map(value=>'<span class="project-tag">'+escapeHTML(String(value).replace(/-/g," "))+'</span>').join("");
  const more=categories.length>3?'<span class="project-tag tag-more">+'+(categories.length-3)+'</span>':"";
  const creator=escapeHTML(profile&&(profile.username||profile.name)||"GAMEMASTER4X");
  return '<article class="project-card" data-slug="'+escapeHTML(projectSlug)+'" role="group" tabindex="0" aria-label="Open details for '+escapeHTML(project.title)+'">'+
    (cover?'<div class="card-cover"><img src="'+escapeHTML(cover)+'" alt="'+escapeHTML(project.title)+' preview" loading="lazy" decoding="async"></div>':'<div class="card-cover no-image"></div>')+
    '<div class="project-card-body"><div class="project-title-row">'+(icon?'<img src="'+escapeHTML(icon)+'" alt="" width="42" height="42" loading="lazy" decoding="async">':'')+
    '<div class="project-title-copy"><h3>'+escapeHTML(project.title)+'</h3><span>by '+creator+'</span></div></div>'+
    '<p class="project-summary">'+escapeHTML(project.description||"A Minecraft project by GAMEMASTER4X.")+'</p>'+
    '<div class="project-tags">'+tags+more+'</div>'+
    '<div class="card-metrics"><span>⇩ '+compact(project.downloads)+'</span><span>♡ '+compact(project.followers)+'</span></div></div></article>';
}
function renderProjects(){
  const query=searchInput.value.trim().toLowerCase();
  const filtered=projects.filter(project=>{
    const matchesText=!query||[project.title,project.description,project.body].some(value=>String(value||"").toLowerCase().includes(query));
    const matchesType=activeFilter==="all"||projectType(project)===activeFilter;
    return matchesText&&matchesType;
  });
  const sorted=sortProjects(filtered);
  grid.innerHTML=sorted.map(card).join("");
  const empty=$("#empty-state");
  if(empty){
    empty.hidden=sorted.length!==0;
    const title=empty.querySelector("h2"),message=empty.querySelector("p");
    if(title&&message){
      const category=categoryNames[activeFilter]||"these results";
      title.textContent=query?"No projects found for that search.":category+" is still in the workshop.";
      message.textContent=query?"Try another keyword or choose a different category.":"No public projects here just yet. New creations will appear automatically when they’re published on Modrinth.";
    }else empty.textContent="No projects match that search. Try another keyword or filter.";
  }
  const count=$("#project-count");if(count)count.textContent=sorted.length+" "+(sorted.length===1?"project":"projects");
  const active=$("#active-category");if(active)active.textContent=categoryNames[activeFilter]||"Other projects";
  renderProfileStats();
}
async function loadProjects(){
  statusLine.textContent="Connecting to Modrinth…";
  try{
    const data=await fetchJSON(CONFIG.api,8000);
    if(!Array.isArray(data))throw new Error("Unexpected Modrinth response");
    projects=data.filter(project=>project&&project.title&&project.status==="approved");
    if(!projects.length)throw new Error("No published projects in profile response");
    renderProjects();
    statusLine.textContent="Live Modrinth data · "+projects.length+" published projects · refreshed on page load";
  }catch(error){
    console.warn("Modrinth project list failed; trying known published projects:",error);
    const results=await Promise.allSettled(CONFIG.featured.map(id=>fetchProject(id)));
    projects=results.filter(result=>result.status==="fulfilled"&&result.value&&result.value.status==="approved").map(result=>result.value);
    if(projects.length){
      renderProjects();
      statusLine.textContent="Live project details · "+projects.length+" projects · profile list temporarily unavailable";
    }else{
      grid.innerHTML="";
      statusLine.textContent="Modrinth is temporarily unavailable. Please refresh to try again.";
      $("#empty-state").hidden=false;
      $("#empty-state").textContent="Projects could not be loaded right now. Open the Modrinth profile to view published projects.";
    }
  }
}
function markdown(source){
  const raw=String(source||"");
  if(window.marked&&window.DOMPurify){
    // Modrinth project bodies use GitHub Flavored Markdown.
    // DOMPurify keeps author-provided HTML safe before it reaches the page.
    const parsed=window.marked.parse(raw,{gfm:true,breaks:false});
    return window.DOMPurify.sanitize(parsed,{
      USE_PROFILES:{html:true},
      ADD_ATTR:["target","rel","loading","decoding","style","class","width","height","align"]
    });
  }
  // Safe offline fallback: preserve readable text without injecting raw HTML.
  return "<p>"+escapeHTML(raw).replace(/\n{2,}/g,"</p><p>").replace(/\n/g,"<br>")+"</p>";
}
async function openProject(project){
  if(!project)return;
  lastFocus=document.activeElement;
  try{
    if(!project.body||!Array.isArray(project.gallery))project=Object.assign({},project,await fetchProject(project.id));
  }catch(error){console.warn("Could not refresh full Modrinth project details:",error);}
  const projectSlug=slug(project),icon=safeURL(project.icon_url);
  const projectURL=safeURL(project.project_url)||"https://modrinth.com/project/"+encodeURIComponent(projectSlug);
  gallery=(Array.isArray(project.gallery)?project.gallery:[]).map(item=>({url:safeURL(item.url),title:item.title||project.title})).filter(item=>item.url);
  const categories=(project.categories||[]).concat(project.additional_categories||[]);
  const gameVersions=Array.isArray(project.game_versions)?project.game_versions:[];
  const loaders=Array.isArray(project.loaders)?project.loaders:[];
  const links=[["Report issues",project.issues_url],["View source",project.source_url],["Visit wiki",project.wiki_url],["Community",project.discord_url]].filter(item=>safeURL(item[1]));
  const compatibility='<section class="project-info-section"><h3>Compatibility</h3><p class="muted">Minecraft: '+escapeHTML(project.project_type||"Java Edition")+'</p><div class="detail-chips">'+gameVersions.map(v=>'<span>'+escapeHTML(v)+'</span>').join("")+'</div>'+(loaders.length?'<p class="muted">Loaders</p><div class="detail-chips">'+loaders.map(v=>'<span>'+escapeHTML(v)+'</span>').join("")+'</div>':"")+'</section>';
  const linkSection='<section class="project-info-section"><h3>Links</h3>'+(links.length?'<div class="project-link-list">'+links.map(item=>'<a href="'+escapeHTML(safeURL(item[1]))+'" target="_blank" rel="noopener noreferrer">'+escapeHTML(item[0])+' ↗</a>').join("")+'</div>':'<p class="muted">No external links provided.</p>')+'</section>';
  const tagSection='<section class="project-info-section"><h3>Tags</h3><div class="detail-chips">'+categories.map(v=>'<span>'+escapeHTML(String(v).replace(/-/g," "))+'</span>').join("")+'</div></section>';
  const license=project.license&&(project.license.name||project.license.id)||"Not specified";
  const dateText=value=>value?new Date(value).toLocaleDateString():"Not specified";
  const details='<section class="project-info-section"><h3>Details</h3><p>License: '+escapeHTML(license)+'</p><p>Published: '+escapeHTML(dateText(project.published))+'</p><p>Updated: '+escapeHTML(dateText(project.updated))+'</p></section>';
  const actions='<div class="showcase-actions"><a class="download-button modrinth-download" href="'+escapeHTML(projectURL)+'" target="_blank" rel="noopener noreferrer"><img src="https://cdn.simpleicons.org/modrinth/07110C" alt="" width="18" height="18" loading="lazy"><span>Download on Modrinth</span></a></div>';
  const tabs='<nav class="project-detail-tabs" role="tablist" aria-label="Project sections"><button type="button" class="active" role="tab" aria-selected="true" data-project-tab="description">Description</button><button type="button" role="tab" aria-selected="false" data-project-tab="gallery">Gallery</button><button type="button" role="tab" aria-selected="false" data-project-tab="changelog">Changelog</button><button type="button" role="tab" aria-selected="false" data-project-tab="versions">Versions</button></nav>';
  const galleryPanel=gallery.length?'<div class="gallery">'+gallery.map((item,index)=>'<img src="'+escapeHTML(item.url)+'" alt="'+escapeHTML(item.title)+'" loading="lazy" decoding="async" data-image-index="'+index+'">').join("")+'</div>':'<p class="muted">No screenshots have been added to this project yet.</p>';
  content.innerHTML='<header class="project-detail-head">'+(icon?'<img src="'+escapeHTML(icon)+'" alt="" loading="lazy">':"")+'<div><h2 id="showcase-title">'+escapeHTML(project.title)+'</h2><p>'+escapeHTML(project.description||"")+'</p><div class="detail-stats"><span>⇩ '+compact(project.downloads)+' downloads</span><span>♡ '+compact(project.followers)+' followers</span></div></div></header>'+actions+tabs+
    '<div class="project-tab-panel" data-tab-panel="description"><div class="description">'+markdown(project.body||project.description||"More project details coming soon.")+'</div>'+compatibility+linkSection+tagSection+'<section class="project-info-section"><h3>Creators</h3><p>'+escapeHTML(profile&&(profile.username||profile.name)||"GAMEMASTER4X")+'</p></section>'+details+'</div>'+
    '<div class="project-tab-panel" data-tab-panel="gallery" hidden>'+galleryPanel+'</div>'+
    '<div class="project-tab-panel" data-tab-panel="changelog" hidden><p class="muted">Loading latest changelog…</p></div>'+
    '<div class="project-tab-panel" data-tab-panel="versions" hidden><p class="muted">Loading available versions…</p></div>';
  showcase.classList.add("open");showcase.setAttribute("aria-hidden","false");document.body.classList.add("modal-open");
  showcasePanel.focus();
  history.replaceState(null,"",location.pathname+location.search+"#pack/"+encodeURIComponent(projectSlug));
  let fetchedVersions=null;
  const versionURL="https://api.modrinth.com/v2/project/"+encodeURIComponent(project.id)+"/version";
  content.querySelectorAll("[data-project-tab]").forEach(button=>button.addEventListener("click",async()=>{
    const name=button.dataset.projectTab;
    content.querySelectorAll("[data-project-tab]").forEach(tab=>{const active=tab===button;tab.classList.toggle("active",active);tab.setAttribute("aria-selected",String(active));});
    content.querySelectorAll("[data-tab-panel]").forEach(panel=>{panel.hidden=panel.dataset.tabPanel!==name;});
    if((name==="changelog"||name==="versions")&&fetchedVersions===null){
      fetchedVersions=[];
      try{const data=await fetchJSON(versionURL,8000);fetchedVersions=Array.isArray(data)?data:[];}catch(error){console.warn("Project versions could not be loaded:",error);}
      const versionPanel=content.querySelector('[data-tab-panel="versions"]');
      versionPanel.innerHTML=fetchedVersions.length?'<div class="version-list">'+fetchedVersions.map(v=>'<article><strong>'+escapeHTML(v.name||v.version_number||"Version")+'</strong><p>'+escapeHTML((v.game_versions||[]).join(", "))+' · '+escapeHTML((v.loaders||[]).join(", "))+'</p><small>'+escapeHTML(v.version_number||"")+'</small></article>').join("")+'</div>':'<p class="muted">No versions are available right now.</p>';
      const changelogPanel=content.querySelector('[data-tab-panel="changelog"]');
      const notes=fetchedVersions.filter(v=>String(v.changelog||"").trim());
      changelogPanel.innerHTML=notes.length?notes.map(v=>'<article class="changelog-entry"><h3>'+escapeHTML(v.name||v.version_number||"Update")+'</h3><div class="description">'+markdown(v.changelog)+'</div></article>').join(""):'<p class="muted">No changelog entries are available.</p>';
    }
  }));
}
function closeProject(updateURL=true){
  showcase.classList.remove("open");showcase.setAttribute("aria-hidden","true");document.body.classList.remove("modal-open");
  if(updateURL&&location.hash.startsWith("#pack/"))history.replaceState(null,"",location.pathname+location.search+"#projects");
  if(lastFocus&&lastFocus.focus)lastFocus.focus();
}
function openImage(index){
  if(!gallery.length)return;
  galleryIndex=(index+gallery.length)%gallery.length;
  const item=gallery[galleryIndex];lightboxImage.src=item.url;lightboxImage.alt=item.title;
  caption.textContent=(galleryIndex+1)+" / "+gallery.length+" · "+item.title;
  lightbox.classList.add("open");lightbox.setAttribute("aria-hidden","false");
}
function closeImage(){lightbox.classList.remove("open");lightbox.setAttribute("aria-hidden","true");lightboxImage.removeAttribute("src");}
function route(){
  const match=location.hash.match(/^#pack\/(.+)$/);if(!match)return;
  let target;try{target=decodeURIComponent(match[1]);}catch{return;}
  const project=projects.find(item=>slug(item)===target);if(project)openProject(project);
}

grid.addEventListener("click",event=>{
  if(event.target.closest("a,button"))return;
  const cardElement=event.target.closest("[data-slug]");if(!cardElement)return;
  openProject(projects.find(project=>slug(project)===cardElement.dataset.slug));
});
grid.addEventListener("keydown",event=>{
  if(event.key!=="Enter"&&event.key!==" ")return;
  const cardElement=event.target.closest("[data-slug]");if(!cardElement)return;
  event.preventDefault();openProject(projects.find(project=>slug(project)===cardElement.dataset.slug));
});
searchInput.addEventListener("input",renderProjects);
sortSelect.addEventListener("change",renderProjects);
function setCategory(category){
  activeFilter=categoryNames[category]?category:"all";
  $$("[data-menu-filter]").forEach(button=>{
    const active=button.dataset.menuFilter===activeFilter;
    button.classList.toggle("active",active);
    button.setAttribute("aria-pressed",String(active));
  });
  renderProjects();
}
$$("[data-menu-filter]").forEach(button=>button.addEventListener("click",()=>{
  setCategory(button.dataset.menuFilter);
  closeMenu();
  $("#projects").scrollIntoView({behavior:"smooth",block:"start"});
}));
const menu=$("#site-menu"),menuToggle=$("#menu-toggle"),menuBackdrop=$("#menu-backdrop");
function openMenu(){
  if(!menu)return;
  menu.classList.add("open");menu.setAttribute("aria-hidden","false");
  menuToggle.setAttribute("aria-expanded","true");menuToggle.setAttribute("aria-label","Close navigation menu");
  menuBackdrop.hidden=false;document.body.classList.add("menu-open");
  $("#menu-search")?.focus();
}
function closeMenu(){
  if(!menu)return;
  menu.classList.remove("open");menu.setAttribute("aria-hidden","true");
  menuToggle.setAttribute("aria-expanded","false");menuToggle.setAttribute("aria-label","Open navigation menu");
  menuBackdrop.hidden=true;document.body.classList.remove("menu-open");
}
menuToggle?.addEventListener("click",()=>menu.classList.contains("open")?closeMenu():openMenu());
$("#menu-close")?.addEventListener("click",closeMenu);
menuBackdrop?.addEventListener("click",closeMenu);
$("#menu-search")?.addEventListener("input",event=>{
  searchInput.value=event.target.value;
  renderProjects();
});
$("#show-all-projects")?.addEventListener("click",()=>{searchInput.value="";$("#menu-search").value="";setCategory("all");});

$("#project-search").addEventListener("keydown",event=>{if(event.key==="Escape"){searchInput.value="";renderProjects();}});
document.addEventListener("keydown",event=>{
  if(event.key==="/"&&!/input|textarea|select/i.test(document.activeElement.tagName)&&!event.ctrlKey&&!event.metaKey){event.preventDefault();searchInput.focus();}
  if(event.key==="Escape"){
    if(menu&&menu.classList.contains("open"))closeMenu();
    else if(lightbox.classList.contains("open"))closeImage();
    else if(showcase.classList.contains("open"))closeProject();
  }
  if(lightbox.classList.contains("open")&&event.key==="ArrowRight")openImage(galleryIndex+1);
  if(lightbox.classList.contains("open")&&event.key==="ArrowLeft")openImage(galleryIndex-1);
});
showcase.addEventListener("click",event=>{
  if(event.target.matches("[data-close]"))closeProject();
  const image=event.target.closest("[data-image-index]");if(image)openImage(Number(image.dataset.imageIndex));
});
lightbox.addEventListener("click",event=>{
  if(event.target.matches("[data-lightbox-close]"))closeImage();
  if(event.target.closest(".prev"))openImage(galleryIndex-1);
  if(event.target.closest(".next"))openImage(galleryIndex+1);
});
window.addEventListener("hashchange",()=>{
  if(!location.hash.startsWith("#pack/")&&showcase.classList.contains("open"))closeProject(false);
  else route();
});
function initBrandLogos(){
  const fallback="https://raw.githubusercontent.com/GAMEMASTER4X/GAMEMASTER4X.github.io/main/assets/images/gamemaster4x-logo.webp";
  $$("[data-brand-logo]").forEach(image=>{
    image.addEventListener("error",()=>{
      if(image.dataset.fallbackAttempted!=="true"){
        image.dataset.fallbackAttempted="true";
        image.src=fallback;
      }else{
        image.hidden=true;
      }
    });
  });
}
initBrandLogos();
const year=$("#year");if(year)year.textContent=String(new Date().getFullYear());
Promise.allSettled([loadProjects()]).then(route);
