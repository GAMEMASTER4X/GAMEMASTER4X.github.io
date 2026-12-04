"use strict";
const CONFIG={
  creatorAccounts:[{id:"2as4YvSu",name:"GAMEMASTER4X-official",url:"https://modrinth.com/user/2as4YvSu"},{id:"JwjdPKYA",name:"GAMEMASTER4X",url:"https://modrinth.com/user/JwjdPKYA"}],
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
const grid=$("#project-grid"),statusLine=$("#project-status"),searchInput=$("#project-search");
const sortTrigger=$("#project-sort-trigger"),sortOptions=$("#project-sort-options"),searchForm=$("#project-search-form");
let sortMode="featured";
const showcase=$("#showcase"),showcasePanel=$(".showcase-panel"),content=$("#showcase-content"),showcaseClose=$("#showcase-close");
const lightbox=$("#lightbox"),lightboxImage=$("#lightbox-image"),caption=$("#lightbox-caption");
let projects=[],gallery=[],galleryIndex=0,lastFocus=null,activeFilter=(new URLSearchParams(location.search).get("category")||"all"),profile=null;
const yearNode=$("#year");if(yearNode)yearNode.textContent=String(new Date().getFullYear());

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
function projectTypes(project){
  return Array.from(new Set([project.project_type].concat(Array.isArray(project.all_project_types)?project.all_project_types:[]).filter(Boolean).map(value=>String(value).toLowerCase())));
}
function categoryLabel(type){
  return ({all:"all projects",mod:"mods",shader:"shaders",resourcepack:"resource packs",datapack:"data packs",modpack:"modpacks",plugin:"plugins"})[type]||"projects";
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
  const nodes={"#stat-projects":compact(projects.length),"#stat-downloads":compact(total),"#stat-followers":profile&&Number.isFinite(Number(profile.followers))?compact(profile.followers):"—","#stat-since":String(profile&&profile.created?new Date(profile.created).getFullYear():"—")};
  Object.entries(nodes).forEach(([selector,value])=>{const node=$(selector);if(node)node.textContent=value;});
}
async function loadProfile(){
  try{
    profile=await fetchJSON(CONFIG.userApi,8000);
    setAvatars(safeURL(profile.avatar_url));
    const name=profile.name||profile.username||"GAMEMASTER4X";
    const nameNode=$("#profile-name"),handleNode=$("#profile-handle"),bioNode=$("#profile-bio"),footerNode=$("#footer-profile-line");
    if(nameNode)nameNode.textContent=name;
    if(handleNode)handleNode.textContent="@"+(profile.username||"2as4YvSu")+" · Modrinth creator";
    if(bioNode)bioNode.textContent=profile.bio||"Minecraft creator focused on resource packs, interface design and visual experiences.";
    if(footerNode)footerNode.textContent=name+" · Independent Minecraft creator";
  }catch(error){
    console.warn("Modrinth profile loading failed:",error);
    const bioNode=$("#profile-bio");if(bioNode)bioNode.textContent="Minecraft resource packs, interface design and creative experiments.";
  }
  renderProfileStats();
}
async function fetchProject(id){
  return fetchJSON("https://api.modrinth.com/v2/project/"+encodeURIComponent(id),8000);
}
function sortProjects(list){
  const mode=sortMode;
  return list.sort((a,b)=>{
    if(mode==="downloads")return (Number(b.downloads)||0)-(Number(a.downloads)||0);
    if(mode==="followers")return (Number(b.followers)||0)-(Number(a.followers)||0);
    if(mode==="newest")return new Date(b.updated||b.published||0)-new Date(a.updated||a.published||0);
    if(mode==="oldest")return new Date(a.updated||a.published||0)-new Date(b.updated||b.published||0);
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
  const creatorName=project.creatorName||(profile&&(profile.username||profile.name))||"GAMEMASTER4X";
  const creatorURL=safeURL(project.creatorURL)||CONFIG.profile;
  const creator=escapeHTML(creatorName);
  return '<article class="project-card" data-slug="'+escapeHTML(projectSlug)+'" role="group" tabindex="0" aria-label="Open details for '+escapeHTML(project.title)+'">'+
    (cover?'<div class="card-cover"><img src="'+escapeHTML(cover)+'" alt="'+escapeHTML(project.title)+' preview" loading="lazy" decoding="async"></div>':'<div class="card-cover no-image"></div>')+
    '<div class="project-card-body"><div class="project-title-row">'+(icon?'<img src="'+escapeHTML(icon)+'" alt="" width="42" height="42" loading="lazy" decoding="async">':'')+
    '<div class="project-title-copy"><h3>'+escapeHTML(project.title)+'</h3><span>by <a class="project-creator-link" href="'+escapeHTML(creatorURL)+'" target="_blank" rel="noopener noreferrer">'+creator+'</a></span></div></div>'+
    '<p class="project-summary">'+escapeHTML(project.description||"A Minecraft project by GAMEMASTER4X.")+'</p>'+
    '<div class="project-tags">'+tags+more+'</div>'+
    '<div class="card-metrics"><span>⇩ '+compact(project.downloads)+'</span><span>♡ '+compact(project.followers)+'</span></div></div></article>';
}
function renderProjects(){
  const query=searchInput.value.trim().toLowerCase();
  const terms=query.split(/\s+/).filter(Boolean);
  const filtered=projects.filter(project=>{
    const searchable=[project.title,project.description,project.body,project.slug,project.project_type,...(project.categories||[]),...(project.additional_categories||[])].join(" ").toLowerCase();
    const matchesText=!terms.length||terms.every(term=>searchable.includes(term));
    const matchesType=activeFilter==="all"||projectTypes(project).includes(activeFilter);
    return matchesText&&matchesType;
  });
  const sorted=sortProjects(filtered);
  grid.innerHTML=sorted.map(card).join("");
  const empty=$("#empty-state"),title=$("#empty-title"),copy=$("#empty-copy"),link=$("#empty-link");
  if(empty){
    empty.hidden=sorted.length!==0;
    if(sorted.length===0){
      const label=categoryLabel(activeFilter);
      if(title)title.textContent=query?"No matching projects found.":activeFilter==="all"?"No public projects are showing right now.":"No "+label+" published on this creator profile yet.";
      if(copy)copy.textContent=query?"Try another search, or explore the wider Modrinth community.":"Looks like this shelf is still waiting for its first release. Check back later—or explore what the Minecraft community has made.";
      if(link){link.href="https://modrinth.com/discover?query="+encodeURIComponent(query||"");link.textContent="Explore Modrinth ↗";}
    }
  }
  renderProfileStats();
}
async function loadProjects(){
  statusLine.textContent="Connecting to Modrinth…";
  try{
    const accountResults=await Promise.allSettled(CONFIG.creatorAccounts.map(async account=>{
      const data=await fetchJSON("https://api.modrinth.com/v2/user/"+encodeURIComponent(account.id)+"/projects",8000);
      if(!Array.isArray(data))throw new Error("Unexpected Modrinth project response for "+account.id);
      return data.filter(project=>project&&project.title&&project.status==="approved").map(project=>Object.assign({},project,{creatorName:account.name,creatorURL:account.url,creatorId:account.id}));
    }));
    const available=accountResults.filter(result=>result.status==="fulfilled").flatMap(result=>result.value);
    if(!available.length)throw new Error("No creator profile project list could be loaded");
    const unique=new Map();
    available.forEach(project=>{if(!unique.has(project.id))unique.set(project.id,project);});
    projects=Array.from(unique.values());
    if(!projects.length)throw new Error("No published projects in creator profiles");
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
      const empty=$("#empty-state"),title=$("#empty-title"),copy=$("#empty-copy"),link=$("#empty-link");
      if(empty)empty.hidden=false;
      if(title)title.textContent="The project shelf is taking a short break.";
      if(copy)copy.textContent="Modrinth did not respond this time. Refresh in a moment or visit the creator profile directly.";
      if(link){link.href=CONFIG.profile;link.textContent="Open creator profile ↗";}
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
  const projectType=String(project.project_type||(Array.isArray(project.all_project_types)?project.all_project_types[0]:"")||"").toLowerCase();
  const showLoaderFilter=projectType==="mod"||projectType==="modpack";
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
  const cfProject=CONFIG.curseForgeLinks[project.id];
  const actions='<div class="showcase-actions"><a class="download-button modrinth-download" href="'+escapeHTML(projectURL)+'" target="_blank" rel="noopener noreferrer"><img src="https://cdn.simpleicons.org/modrinth/07110C" alt="" width="18" height="18" loading="lazy"><span>Download on Modrinth</span></a>'+(cfProject?'<a class="download-button curseforge-download" href="'+escapeHTML(cfProject+'/files/all')+'" target="_blank" rel="noopener noreferrer"><img src="https://cdn.simpleicons.org/curseforge/F16436" alt="" width="18" height="18" loading="lazy"><span>Download on CurseForge</span></a>':'')+'</div>';
  const tabs='<nav class="project-detail-tabs" role="tablist" aria-label="Project sections"><button type="button" class="active" role="tab" aria-selected="true" data-project-tab="description">Description</button><button type="button" role="tab" aria-selected="false" data-project-tab="gallery">Gallery</button><button type="button" role="tab" aria-selected="false" data-project-tab="changelog">Changelog</button><button type="button" role="tab" aria-selected="false" data-project-tab="versions">Versions</button></nav>';
  const galleryPanel=gallery.length?'<div class="gallery">'+gallery.map((item,index)=>'<img src="'+escapeHTML(item.url)+'" alt="'+escapeHTML(item.title)+'" loading="lazy" decoding="async" data-image-index="'+index+'">').join("")+'</div>':'<p class="muted">No screenshots have been added to this project yet.</p>';
  const iconMarkup=icon?'<span class="project-icon-aura" style="--project-glow-image:url(&quot;'+escapeHTML(icon)+'&quot;)"><img src="'+escapeHTML(icon)+'" alt="" loading="lazy"></span>':"";
  content.innerHTML='<header class="project-detail-head">'+iconMarkup+'<div><h2 id="showcase-title">'+escapeHTML(project.title)+'</h2><p>'+escapeHTML(project.description||"")+'</p><div class="detail-stats"><span>⇩ '+compact(project.downloads)+' downloads</span><span>♡ '+compact(project.followers)+' followers</span></div></div></header>'+actions+tabs+
    '<div class="project-tab-panel" data-tab-panel="description"><div class="description">'+markdown(project.body||project.description||"More project details coming soon.")+'</div>'+compatibility+linkSection+tagSection+'<section class="project-info-section creators-section"><h3>Creators</h3><div class="creator-list" data-project-creators><p class="muted">Loading creator profiles…</p></div></section>'+details+'</div>'+
    '<div class="project-tab-panel" data-tab-panel="gallery" hidden>'+galleryPanel+'</div>'+
    '<div class="project-tab-panel" data-tab-panel="changelog" hidden><p class="muted">Loading latest changelog…</p></div>'+
    '<div class="project-tab-panel" data-tab-panel="versions" hidden><p class="muted">Loading available versions…</p></div>';
  const creatorList=content.querySelector("[data-project-creators]");
  if(creatorList){
    const fallbackName=project.creatorName||(profile&&(profile.name||profile.username))||"GAMEMASTER4X";
    const fallbackCreator={user:{name:fallbackName,username:fallbackName,avatar_url:profile&&profile.avatar_url,id:project.creatorId},role:"Creator"};
    const renderCreators=members=>{
      if(content.querySelector("[data-project-creators]")!==creatorList)return;
      const creators=Array.isArray(members)?members.filter(member=>member&&member.user&&member.accepted!==false):[];
      const visibleCreators=creators.length?creators:[fallbackCreator];
      creatorList.innerHTML=visibleCreators.map(member=>{
        const user=member.user||{},name=user.name||user.username||fallbackName;
        const avatar=safeURL(user.avatar_url),userURL=user.id?"https://modrinth.com/user/"+encodeURIComponent(user.id):safeURL(project.creatorURL)||CONFIG.profile;
        const initials=String(name).trim().slice(0,1).toUpperCase()||"C";
        const avatarMarkup=avatar?'<img class="creator-avatar" src="'+escapeHTML(avatar)+'" alt="" loading="lazy" decoding="async"><span class="creator-avatar-fallback" hidden>'+escapeHTML(initials)+'</span>':'<span class="creator-avatar-fallback">'+escapeHTML(initials)+'</span>';
        return '<a class="creator-card" href="'+escapeHTML(userURL)+'" target="_blank" rel="noopener noreferrer">'+avatarMarkup+'<span class="creator-copy"><strong>'+escapeHTML(name)+'</strong><small>'+escapeHTML(member.role||"Creator")+'</small></span><span class="creator-external" aria-hidden="true">↗</span></a>';
      }).join("");
      creatorList.querySelectorAll(".creator-avatar").forEach(img=>img.addEventListener("error",()=>{
        img.hidden=true;
        const fallback=img.nextElementSibling;
        if(fallback)fallback.hidden=false;
      },{once:true}));
    };
    fetchJSON("https://api.modrinth.com/v2/project/"+encodeURIComponent(project.id)+"/members",7000).then(renderCreators).catch(error=>{
      console.warn("Modrinth project creators could not be loaded:",error);
      renderCreators([]);
    });
  }
  showcase.classList.add("open");showcase.setAttribute("aria-hidden","false");document.body.classList.add("modal-open");if(showcaseClose)showcaseClose.hidden=false;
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
      if(fetchedVersions.length){
        const gameVersionList=Array.from(new Set(fetchedVersions.flatMap(v=>Array.isArray(v.game_versions)?v.game_versions:[]))).sort((a,b)=>b.localeCompare(a,undefined,{numeric:true}));
        const loaderList=Array.from(new Set(fetchedVersions.flatMap(v=>Array.isArray(v.loaders)?v.loaders:[]))).sort((a,b)=>a.localeCompare(b));
        const filterDropdown=(key,label,options)=>'<div class="version-filter" data-version-filter="'+key+'"><button type="button" class="version-filter-trigger" data-filter-trigger aria-haspopup="listbox" aria-expanded="false"><span>'+label+'</span><strong data-filter-label>All</strong><span class="filter-chevron" aria-hidden="true">⌄</span></button><div class="version-filter-menu" role="listbox" aria-label="'+label+'" hidden>'+(key==="game"?'<label class="version-option-search"><span aria-hidden="true">⌕</span><input type="search" placeholder="Search game versions…" data-game-version-search autocomplete="off"></label>':"")+options.map(option=>'<button type="button" role="option" aria-selected="'+String(option.value==="all")+'" data-filter-value="'+escapeHTML(option.value)+'">'+escapeHTML(option.label)+'</button>').join("")+'</div></div>';
        const versionOptions='<div class="version-browser-intro"><div><p class="version-kicker">RELEASE LIBRARY</p><h3>Choose a version</h3><p>Find the right release for your Minecraft setup.</p></div><span class="version-total">'+fetchedVersions.length+' releases</span></div>'+
          '<div class="version-toolbar">'+
          filterDropdown("game","Minecraft version",[{value:"all",label:"All versions"}].concat(gameVersionList.map(v=>({value:v,label:v}))))+
          (showLoaderFilter?filterDropdown("loader","Mod loader",[{value:"all",label:"All loaders"}].concat(loaderList.map(v=>({value:v,label:v})))):"")+
          filterDropdown("type","Release channel",[{value:"all",label:"All channels"},{value:"release",label:"Release"},{value:"beta",label:"Beta"},{value:"alpha",label:"Alpha"}])+
          '<label class="version-search"><span aria-hidden="true">⌕</span><input type="search" id="version-search-input" placeholder="Search versions or files…" autocomplete="off" aria-label="Search versions or files"></label>'+
          '<button type="button" class="version-sort" id="version-sort" data-order="newest"><span>Newest first</span><span aria-hidden="true">↕</span></button></div>';
        const versionCards=fetchedVersions.map((v,index)=>{
          const supported=Array.isArray(v.game_versions)?v.game_versions:[];
          const versionLoaders=Array.isArray(v.loaders)?v.loaders:[];
          const files=Array.isArray(v.files)?v.files:[];
          const versionPage="https://modrinth.com/project/"+encodeURIComponent(projectSlug)+"/version/"+encodeURIComponent(v.id);
          const date=v.date_published?new Date(v.date_published).toLocaleDateString(undefined,{year:"numeric",month:"short",day:"numeric"}):"Date not listed";
          const fileRows=files.map((file,fileIndex)=>{
            const fileName=escapeHTML(file.filename||"Download file");
            const size=Number(file.size)>1048576?(Number(file.size)/1048576).toFixed(1)+" MB":Number(file.size)>0?Math.max(1,Math.round(Number(file.size)/1024))+" KB":"";
            return '<div class="version-file-row"'+(fileIndex>=3?' hidden':"")+' data-file-index="'+fileIndex+'"><div class="version-file-meta"><strong>'+fileName+'</strong><div class="version-file-submeta">'+(file.primary?'<span class="primary-file-badge">Primary file</span>':"")+(size?'<span>'+size+'</span>':"")+'</div></div><div class="version-file-actions"><a class="download-button modrinth-download" href="'+escapeHTML(versionPage)+'" target="_blank" rel="noopener noreferrer"><img src="https://cdn.simpleicons.org/modrinth/07110C" alt="" width="16" height="16"><span>Modrinth</span></a>'+(cfProject?'<a class="download-button curseforge-download" href="'+escapeHTML(cfProject+'/files/all')+'" target="_blank" rel="noopener noreferrer"><img src="https://cdn.simpleicons.org/curseforge/F16436" alt="" width="16" height="16"><span>CurseForge</span></a>':'')+'</div></div>';
          }).join("");
          const fileMoreButton=files.length>3?'<button type="button" class="version-files-more" aria-expanded="false">Show all '+files.length+' files</button>':"";
          const searchText=[v.name,v.version_number,...files.map(file=>file.filename)].join(" ").toLowerCase();
          return '<article class="version-entry" data-version-index="'+index+'" data-version-date="'+escapeHTML(v.date_published||"")+'" data-supported-versions="'+escapeHTML(supported.join("|"))+'" data-supported-loaders="'+escapeHTML(versionLoaders.join("|"))+'" data-version-type="'+escapeHTML(v.version_type||"release")+'" data-version-search="'+escapeHTML(searchText)+'">'+
            '<button type="button" class="version-entry-toggle" aria-expanded="false"><span class="version-entry-name"><strong>'+escapeHTML(v.name||v.version_number||"Version")+'</strong><small>'+escapeHTML(v.version_number||"Version number unavailable")+' <span>·</span> '+date+'</small></span><span class="version-entry-badges"><span class="version-type '+escapeHTML(v.version_type||"release")+'">'+escapeHTML(v.version_type||"release")+'</span>'+(v.featured?'<span class="version-featured">Featured</span>':"")+'</span><span class="version-entry-chevron" aria-hidden="true">⌄</span></button>'+
            '<div class="version-entry-details" hidden><div class="version-entry-tags">'+(showLoaderFilter?versionLoaders.map(loader=>'<span>'+escapeHTML(loader)+'</span>').join(""):"")+supported.slice(0,8).map(game=>'<span>'+escapeHTML(game)+'</span>').join("")+(supported.length>8?'<span>+'+(supported.length-8)+' more</span>':"")+'</div><div class="version-files-heading"><strong>Files</strong><span>'+files.length+' '+(files.length===1?"file":"files")+'</span></div>'+(fileRows||'<p class="muted">No downloadable files listed for this release.</p>')+fileMoreButton+(String(v.changelog||"").trim()?'<details class="version-changelog"><summary>View changelog</summary><div class="description">'+markdown(v.changelog)+'</div></details>':"")+'</div></article>';
        }).join("");
        versionPanel.innerHTML=versionOptions+'<div class="version-results-head"><p class="version-filter-status" id="version-filter-status">Showing all '+fetchedVersions.length+' releases</p><span class="version-results-hint">Select a release to view its files</span></div><div class="version-list" id="version-list">'+versionCards+'</div><nav class="version-pagination" id="version-pagination" aria-label="Version pages" hidden></nav><p class="version-empty-state" id="version-empty-state" hidden>No versions match these filters. Try changing your search or filters.</p>';
        const versionList=versionPanel.querySelector("#version-list"),pagination=versionPanel.querySelector("#version-pagination"),status=versionPanel.querySelector("#version-filter-status"),emptyState=versionPanel.querySelector("#version-empty-state"),searchBox=versionPanel.querySelector("#version-search-input"),sortButton=versionPanel.querySelector("#version-sort");
        const filterState={game:"all",loader:"all",type:"all",search:"",order:"newest"};
        const VERSION_PAGE_SIZE=5;
        let currentVersionPage=1;
        function refreshVersionRows(){
          const entries=Array.from(versionList.querySelectorAll(".version-entry"));
          const matching=entries.filter(entry=>{
            const games=entry.dataset.supportedVersions.split("|");
            const loaders=entry.dataset.supportedLoaders.split("|");
            return (filterState.game==="all"||games.includes(filterState.game))&&
              (filterState.loader==="all"||loaders.includes(filterState.loader))&&
              (filterState.type==="all"||entry.dataset.versionType===filterState.type)&&
              (!filterState.search||entry.dataset.versionSearch.includes(filterState.search));
          });
          matching.sort((a,b)=>{
            const dateA=Date.parse(a.dataset.versionDate)||0,dateB=Date.parse(b.dataset.versionDate)||0;
            return filterState.order==="newest"?dateB-dateA:dateA-dateB;
          });
          const pageCount=Math.ceil(matching.length/VERSION_PAGE_SIZE);
          currentVersionPage=Math.min(Math.max(1,currentVersionPage),Math.max(1,pageCount));
          const first=(currentVersionPage-1)*VERSION_PAGE_SIZE,last=first+VERSION_PAGE_SIZE;
          entries.forEach(entry=>{entry.hidden=true;});
          matching.forEach((entry,index)=>{entry.hidden=index<first||index>=last;});
          status.textContent="Showing "+(matching.length?first+1:0)+"–"+Math.min(last,matching.length)+" of "+matching.length+" matching "+(matching.length===1?"release":"releases");
          emptyState.hidden=matching.length!==0;
          versionList.hidden=matching.length===0;
          pagination.hidden=pageCount<=1;
          if(pageCount>1){
            const pages=[];
            if(pageCount<=5){for(let page=1;page<=pageCount;page++)pages.push(page);}
            else{
              pages.push(1);
              const start=Math.max(2,currentVersionPage-1),end=Math.min(pageCount-1,currentVersionPage+1);
              if(start>2)pages.push("…");
              for(let page=start;page<=end;page++)pages.push(page);
              if(end<pageCount-1)pages.push("…");
              pages.push(pageCount);
            }
            pagination.innerHTML='<button type="button" class="version-page-arrow" data-page="'+(currentVersionPage-1)+'" aria-label="Previous page" '+(currentVersionPage===1?'disabled':"")+'>‹</button>'+pages.map(page=>page==="…"?'<span class="version-page-dots" aria-hidden="true">…</span>':'<button type="button" class="version-page-number" data-page="'+page+'" aria-label="Page '+page+'" aria-current="'+(page===currentVersionPage?'page':'false')+'">'+page+'</button>').join("")+'<button type="button" class="version-page-arrow" data-page="'+(currentVersionPage+1)+'" aria-label="Next page" '+(currentVersionPage===pageCount?'disabled':"")+'>›</button>';
            pagination.querySelectorAll("[data-page]").forEach(button=>button.addEventListener("click",()=>{
              currentVersionPage=Number(button.dataset.page);
              refreshVersionRows();
            }));
          }else pagination.innerHTML="";
        }
        versionPanel.querySelectorAll("[data-version-filter]").forEach(filter=>{
          const trigger=filter.querySelector("[data-filter-trigger]"),menu=filter.querySelector(".version-filter-menu"),label=filter.querySelector("[data-filter-label]"),key=filter.dataset.versionFilter;
          trigger.addEventListener("click",()=>{
            const shouldOpen=menu.hidden;
            versionPanel.querySelectorAll(".version-filter-menu").forEach(other=>{other.hidden=true;});
            versionPanel.querySelectorAll("[data-filter-trigger]").forEach(other=>other.setAttribute("aria-expanded","false"));
            menu.hidden=!shouldOpen;trigger.setAttribute("aria-expanded",String(shouldOpen));
          });
          const optionSearch=menu.querySelector("[data-game-version-search]");
          if(optionSearch)optionSearch.addEventListener("input",()=>{
            const term=optionSearch.value.trim().toLowerCase();
            menu.querySelectorAll("[data-filter-value]").forEach(option=>{option.hidden=!option.textContent.toLowerCase().includes(term);});
          });
          menu.querySelectorAll("[data-filter-value]").forEach(option=>option.addEventListener("click",()=>{
            filterState[key]=option.dataset.filterValue;label.textContent=option.textContent.trim();
            menu.querySelectorAll("[data-filter-value]").forEach(item=>item.setAttribute("aria-selected",String(item===option)));
            menu.hidden=true;trigger.setAttribute("aria-expanded","false");currentVersionPage=1;
            versionList.querySelectorAll(".version-entry").forEach(entry=>{entry.querySelector(".version-entry-details").hidden=true;entry.querySelector(".version-entry-toggle").setAttribute("aria-expanded","false");});
            refreshVersionRows();
          }));
        });
        searchBox.addEventListener("input",()=>{filterState.search=searchBox.value.trim().toLowerCase();currentVersionPage=1;refreshVersionRows();});
        sortButton.addEventListener("click",()=>{
          filterState.order=filterState.order==="newest"?"oldest":"newest";
          sortButton.dataset.order=filterState.order;sortButton.querySelector("span").textContent=filterState.order==="newest"?"Newest first":"Oldest first";
          currentVersionPage=1;refreshVersionRows();
        });
        versionList.querySelectorAll(".version-entry-toggle").forEach(toggle=>toggle.addEventListener("click",()=>{
          const details=toggle.nextElementSibling,open=details.hidden;
          details.hidden=!open;toggle.setAttribute("aria-expanded",String(open));
        }));
        versionList.querySelectorAll(".version-files-more").forEach(button=>button.addEventListener("click",()=>{
          button.parentElement.querySelectorAll(".version-file-row[hidden]").forEach(row=>{row.hidden=false;});
          button.remove();
        }));
        versionPanel.addEventListener("click",event=>{
          if(!event.target.closest(".version-filter")){
            versionPanel.querySelectorAll(".version-filter-menu").forEach(menu=>{menu.hidden=true;});
            versionPanel.querySelectorAll("[data-filter-trigger]").forEach(trigger=>trigger.setAttribute("aria-expanded","false"));
          }
        });
        refreshVersionRows();
      }
      const changelogPanel=content.querySelector('[data-tab-panel="changelog"]');
      const notes=fetchedVersions.filter(v=>String(v.changelog||"").trim());
      changelogPanel.innerHTML=notes.length?notes.map(v=>'<article class="changelog-entry"><h3>'+escapeHTML(v.name||v.version_number||"Update")+'</h3><div class="description">'+markdown(v.changelog)+'</div></article>').join(""):'<p class="muted">No changelog entries are available.</p>';
    }
  }));
}
function closeProject(updateURL=true){
  showcase.classList.remove("open");showcase.setAttribute("aria-hidden","true");document.body.classList.remove("modal-open");if(showcaseClose)showcaseClose.hidden=true;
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
if(searchForm)searchForm.addEventListener("submit",event=>{event.preventDefault();renderProjects();$("#projects").scrollIntoView({behavior:"smooth",block:"start"});});
if(sortTrigger&&sortOptions){
  const closeSort=()=>{sortOptions.hidden=true;sortTrigger.setAttribute("aria-expanded","false");};
  sortTrigger.addEventListener("click",()=>{const open=sortOptions.hidden;sortOptions.hidden=!open;sortTrigger.setAttribute("aria-expanded",String(open));});
  sortOptions.querySelectorAll("[data-sort]").forEach(option=>option.addEventListener("click",()=>{
    sortMode=option.dataset.sort;
    sortTrigger.innerHTML=escapeHTML(option.textContent.trim())+' <span aria-hidden="true">⌄</span>';
    sortOptions.querySelectorAll("[data-sort]").forEach(item=>item.setAttribute("aria-selected",String(item===option)));
    closeSort();renderProjects();
  }));
  document.addEventListener("click",event=>{if(!event.target.closest("#project-sort-wrap"))closeSort();});
  sortTrigger.addEventListener("keydown",event=>{if(event.key==="Escape"){closeSort();sortTrigger.focus();}});
}
Array.from(document.querySelectorAll("[data-filter]")).forEach(button=>{
  const active=button.dataset.filter===activeFilter;
  button.classList.toggle("active",active);button.setAttribute("aria-pressed",String(active));
});
Array.from(document.querySelectorAll("[data-filter]")).forEach(button=>button.addEventListener("click",()=>{
  activeFilter=button.dataset.filter;
  const nextURL=new URL(location.href);if(activeFilter==="all")nextURL.searchParams.delete("category");else nextURL.searchParams.set("category",activeFilter);history.replaceState(null,"",nextURL.pathname+nextURL.search+nextURL.hash);
  Array.from(document.querySelectorAll("[data-filter]")).forEach(item=>{const active=item.dataset.filter===activeFilter;item.classList.toggle("active",active);item.setAttribute("aria-pressed",String(active));});
  renderProjects();
  closeDrawer();
  $("#projects").scrollIntoView({behavior:"smooth",block:"start"});
}));
const menuToggle=$("#menu-toggle"),drawer=$("#category-drawer"),drawerBackdrop=$("#drawer-backdrop"),drawerClose=$("#drawer-close");
function setDrawer(open){
  if(!drawer||!menuToggle)return;
  drawer.classList.toggle("open",open);
  drawer.setAttribute("aria-hidden",String(!open));
  menuToggle.setAttribute("aria-expanded",String(open));
  document.body.classList.toggle("drawer-open",open);
  if(open)drawerClose&&drawerClose.focus();else menuToggle.focus();
}
function closeDrawer(){setDrawer(false);}
if(menuToggle)menuToggle.addEventListener("click",()=>setDrawer(!drawer.classList.contains("open")));
if(drawerClose)drawerClose.addEventListener("click",closeDrawer);
if(drawerBackdrop)drawerBackdrop.addEventListener("click",closeDrawer);
if(searchInput)searchInput.addEventListener("keydown",event=>{if(event.key==="Escape"){searchInput.value="";renderProjects();}});
document.addEventListener("keydown",event=>{
  if(event.key==="/"&&!/input|textarea|select/i.test(document.activeElement.tagName)&&!event.ctrlKey&&!event.metaKey){event.preventDefault();setDrawer(true);searchInput.focus();}
  if(event.key==="Escape"){
    if(drawer&&drawer.classList.contains("open"))closeDrawer();
    else if(lightbox.classList.contains("open"))closeImage();
    else if(showcase.classList.contains("open"))closeProject();
  }
  if(lightbox.classList.contains("open")&&event.key==="ArrowRight")openImage(galleryIndex+1);
  if(lightbox.classList.contains("open")&&event.key==="ArrowLeft")openImage(galleryIndex-1);
});
if(showcaseClose)showcaseClose.addEventListener("click",()=>closeProject());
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
const backToTop=$("#back-to-top");
if(backToTop){
  const syncBackToTop=()=>{backToTop.hidden=window.scrollY<420;};
  window.addEventListener("scroll",syncBackToTop,{passive:true});
  syncBackToTop();
  backToTop.addEventListener("click",()=>window.scrollTo({top:0,behavior:window.matchMedia("(prefers-reduced-motion: reduce)").matches?"auto":"smooth"}));
}
Promise.allSettled([loadProfile(),loadProjects()]).then(route);
