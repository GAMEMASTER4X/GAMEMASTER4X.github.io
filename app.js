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
  if(categories.includes("fonts")||/font|glyph|typeface/.test(String(project.title||"")+" "+String(project.description||"")))return "font";
  return type==="resourcepack"?"resource":"other";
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
  $("#stat-projects").textContent=compact(projects.length);
  $("#stat-downloads").textContent=compact(total);
  $("#stat-followers").textContent=profile&&Number.isFinite(Number(profile.followers))?compact(profile.followers):"—";
  const since=profile&&profile.created?new Date(profile.created).getFullYear():"—";
  $("#stat-since").textContent=String(since);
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
  const galleryItems=Array.isArray(project.gallery)?project.gallery:[];
  const featured=galleryItems.find(item=>item.featured)||galleryItems[0];
  const cover=featured?safeURL(featured.url):"";
  const kind=projectType(project);
  const typeLabel=kind==="font"?"FONT RESOURCE":kind==="resource"?"RESOURCE PACK":String(project.project_type||"MINECRAFT PROJECT").toUpperCase();
  const categories=(project.categories||[]).concat(project.additional_categories||[]).filter(Boolean)
    .filter(value=>!/^(8x|16x|32x|48x|64x|128x|256x|512x|1024x)$/i.test(String(value))).slice(0,3);
  const tags=categories.map(value=>'<span class="project-tag">'+escapeHTML(String(value).replace(/-/g," "))+'</span>').join("");
  const link="https://modrinth.com/project/"+encodeURIComponent(projectSlug);
  return '<article class="project-card" data-slug="'+escapeHTML(projectSlug)+'" role="link" tabindex="0" aria-label="Open details for '+escapeHTML(project.title)+'">'+
    (cover?'<div class="card-cover"><img src="'+escapeHTML(cover)+'" alt="'+escapeHTML(project.title)+' preview" loading="lazy" decoding="async"></div>':'<div class="card-cover no-image"></div>')+
    '<div class="card-topline"><span class="card-type">'+typeLabel+'</span>'+(isFeatured(project)?'<span class="featured-label">✦ Featured</span>':'')+'</div>'+
    '<div class="project-title-row">'+(icon?'<img src="'+escapeHTML(icon)+'" alt="" width="36" height="36" loading="lazy" decoding="async">':'')+'<h3>'+escapeHTML(project.title)+'</h3></div>'+
    '<p>'+escapeHTML(project.description||"A Minecraft project by GAMEMASTER4X.")+'</p>'+
    '<div class="project-tags">'+tags+'</div>'+
    '<div class="stats"><span>↓ '+compact(project.downloads)+' downloads</span><span>◈ '+escapeHTML(versions(project))+'</span></div>'+
    '<div class="card-actions"><span class="card-open-label">View details <span aria-hidden="true">↗</span></span><a class="card-download" href="'+escapeHTML(link)+'" target="_blank" rel="noopener noreferrer">View on Modrinth <span aria-hidden="true">↗</span></a></div></article>';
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
  $("#empty-state").hidden=sorted.length!==0;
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
    const renderer=new marked.Renderer();
    renderer.link=function(token){
      const href=safeURL(token.href);
      if(!href)return escapeHTML(token.text||"");
      return '<a href="'+escapeHTML(href)+'" target="_blank" rel="noopener noreferrer">'+(token.tokens?marked.parser(token.tokens):escapeHTML(token.text||""))+'</a>';
    };
    const parsed=marked.parse(raw,{gfm:true,breaks:false,renderer});
    return DOMPurify.sanitize(parsed,{
      USE_PROFILES:{html:true},
      ADD_ATTR:["target","rel","loading","decoding","style","class","width","height","align"]
    });
  }
  // Safe fallback for offline/CDN failure; supports common headings, lists, links and images.
  let sourceText=raw.replace(/<img\\b[^>]*>/gi,tag=>{
    const src=(tag.match(/\\bsrc\\s*=\\s*["']([^"']+)["']/i)||[])[1]||"";
    const alt=(tag.match(/\\balt\\s*=\\s*["']([^"']*)["']/i)||[])[1]||"";
    const safe=safeURL(src);
    return safe?"\\n\\n!["+alt.replace(/[\\[\\]]/g,"")+"]("+safe+")\\n\\n":"";
  });
  let html=escapeHTML(sourceText);
  html=html.replace(/!\\[([^\\]]*)\\]\\((https?:\\/\\/[^)\\s]+)(?:\\s+"([^"]*)")?\\)/g,(m,alt,url)=>'<figure class="description-media"><img src="'+escapeHTML(safeURL(url))+'" alt="'+escapeHTML(alt)+'" loading="lazy" decoding="async"></figure>');
  html=html.replace(/^### (.+)$/gm,"<h3>$1</h3>").replace(/^## (.+)$/gm,"<h2>$1</h2>").replace(/^# (.+)$/gm,"<h2>$1</h2>");
  html=html.replace(/\\*\\*(.+?)\\*\\*/g,"<strong>$1</strong>").replace(/\\*(.+?)\\*/g,"<em>$1</em>").replace(/`([^`]+)`/g,"<code>$1</code>");
  html=html.replace(/\\[([^\\]]+)\\]\\((https?:\\/\\/[^)\\s]+)\\)/g,(m,label,url)=>'<a href="'+escapeHTML(safeURL(url))+'" target="_blank" rel="noopener noreferrer">'+label+'</a>');
  html=html.replace(/^\\s*[-*] (.+)$/gm,"<li>$1</li>").replace(/(?:<li>.*<\\/li>\\s*)+/gs,m=>"<ul>"+m+"</ul>");
  return html.split(/\\n{2,}/).map(block=>/^<(h[1-6]|ul|ol|pre|blockquote|figure|table)/i.test(block.trim())?block:"<p>"+block.replace(/\\n/g,"<br>")+"</p>").join("");
}
async function openProject(project){
  if(!project)return;
  lastFocus=document.activeElement;
  const source=project;
  try{
    if(!project.body||!Array.isArray(project.gallery))project=Object.assign({},project,await fetchProject(project.id));
  }catch(error){console.warn("Could not refresh full Modrinth project details:",error);}
  const projectSlug=slug(project),icon=safeURL(project.icon_url);
  const projectURL=safeURL(project.project_url)||"https://modrinth.com/project/"+encodeURIComponent(projectSlug);
  gallery=(Array.isArray(project.gallery)?project.gallery:[]).map(item=>({url:safeURL(item.url),title:item.title||project.title})).filter(item=>item.url);
  const galleryHTML=gallery.length?'<h3>Screenshot gallery</h3><div class="gallery">'+gallery.map((item,index)=>'<img src="'+escapeHTML(item.url)+'" alt="'+escapeHTML(item.title)+'" loading="lazy" decoding="async" data-image-index="'+index+'">').join("")+'</div>':'<p class="muted">No screenshots have been added to this project yet.</p>';
  const curseForge=safeURL(CONFIG.curseForgeLinks[project.id]||CONFIG.curseForgeLinks[projectSlug]);
  const actions='<div class="showcase-actions"><a class="download-button modrinth-download" href="'+escapeHTML(projectURL)+'" target="_blank" rel="noopener noreferrer"><span class="download-label">OPEN / DOWNLOAD</span><img src="https://cdn.simpleicons.org/modrinth/07110C" alt="" width="18" height="18" loading="lazy"><span>Modrinth</span></a>'+(curseForge?'<a class="download-button curseforge-download" href="'+escapeHTML(curseForge)+'" target="_blank" rel="noopener noreferrer"><span class="download-label">ALTERNATIVE</span><img src="https://cdn.simpleicons.org/curseforge/251007" alt="" width="18" height="18" loading="lazy"><span>CurseForge</span></a>':"")+'</div>';
  content.innerHTML='<div class="showcase-head">'+(icon?'<img src="'+escapeHTML(icon)+'" alt="" loading="lazy">':"")+'<div><p class="eyebrow">PROJECT SHOWCASE</p><h2 id="showcase-title">'+escapeHTML(project.title)+'</h2><p>'+compact(project.downloads)+' downloads · '+escapeHTML(versions(project))+'</p></div></div>'+actions+galleryHTML+'<div class="description">'+markdown(project.body||project.description||"More project details coming soon.")+'</div>'+actions;
  showcase.classList.add("open");showcase.setAttribute("aria-hidden","false");document.body.classList.add("modal-open");
  showcasePanel.focus();
  history.replaceState(null,"",location.pathname+location.search+"#pack/"+encodeURIComponent(projectSlug));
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
$$("[data-filter]").forEach(button=>button.addEventListener("click",()=>{
  activeFilter=button.dataset.filter;
  $$("[data-filter]").forEach(item=>{const active=item===button;item.classList.toggle("active",active);item.setAttribute("aria-pressed",String(active));});
  renderProjects();
}));
$("#project-search").addEventListener("keydown",event=>{if(event.key==="Escape"){searchInput.value="";renderProjects();}});
document.addEventListener("keydown",event=>{
  if(event.key==="/"&&!/input|textarea|select/i.test(document.activeElement.tagName)&&!event.ctrlKey&&!event.metaKey){event.preventDefault();searchInput.focus();}
  if(event.key==="Escape"){
    if(lightbox.classList.contains("open"))closeImage();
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
Promise.allSettled([loadProfile(),loadProjects()]).then(route);
