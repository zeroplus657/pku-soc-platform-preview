'use strict';
/* Departmental archive & administrative workbench UI. */
const LocalDataPlatform=(()=>{
 const $=id=>document.getElementById(id),esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
 const fieldState=v=>{const t=String(v??'').trim();return !t?'unrecorded':/^(?:未找到|未查到|未检索到|暂未找到|暂未查到)(?:[（(][^\n()（）]{0,180}[）)])?[。.]?$/.test(t)?'searched_unconfirmed':/^(?:待核|待核实|待补充|待更新|个人依据待核|制度推定或个人依据待核|尚未登记|未登记|未提供|未注明|暂无资料|暂无信息)[。.]?$/.test(t)?'pending':'recorded';};
 const displayValues=v=>Object.fromEntries(Object.entries(v).map(([k,x])=>[k,fieldState(x)==='recorded'?x:'']));

 const icons={
  search:'<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="10.5" cy="10.5" r="6.5"/><path d="m15.5 15.5 5 5"/></svg>',
  arrowRight:'<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M3 8h10M9 4l4 4-4 4"/></svg>',
  arrowDown:'<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M8 3v10M4 9l4 4 4-4"/></svg>',
  external:'<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M5 11L11 5M6 5h5v5"/></svg>',
  chevronDown:'<svg class="select-chevron" viewBox="0 0 16 16" aria-hidden="true"><path d="m4 6 4 4 4-4"/></svg>',
  chevronRight:'<svg class="summary-chevron" viewBox="0 0 16 16" aria-hidden="true"><path d="m6 4 4 4-4 4"/></svg>',
  navChevron:'<svg class="nav-chevron" viewBox="0 0 16 16" aria-hidden="true"><path d="m4 6 4 4 4-4"/></svg>',
  filter:'<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M2 4h12M4.5 8h7M6.5 12h3"/></svg>',
  alert:'<svg viewBox="0 0 16 16" aria-hidden="true"><circle cx="8" cy="8" r="6.5"/><path d="M8 5v3.5M8 11h.01"/></svg>',
  check:'<svg viewBox="0 0 16 16" aria-hidden="true"><path d="m3.5 8.5 3 3 6-6.5"/></svg>',
  close:'<svg viewBox="0 0 20 20" aria-hidden="true"><path d="M5 5l10 10M15 5L5 15"/></svg>',
  settings:'<svg viewBox="0 0 20 20" aria-hidden="true"><circle cx="10" cy="10" r="2.75"/><path d="M10 2.5v2M10 15.5v2M2.5 10h2M15.5 10h2M4.7 4.7l1.4 1.4M13.9 13.9l1.4 1.4M15.3 4.7l-1.4 1.4M6.1 13.9l-1.4 1.4"/></svg>'
 };

 const summaryHtml=text=>`<summary>${icons.chevronRight}<span>${text}</span></summary>`;
 const selectWrap=sel=>`<span class="select-wrap">${sel}${icons.chevronDown}</span>`;
 function shortOptionLabel(raw){
  const s=String(raw??'').trim();
  if(!s)return '';
  if(/由新到旧|由旧到新/.test(s))return s;
  const stripped=s.length>8?(s.replace(/\s*[（(][^()（）]+[）)]\s*$/,'').trim()||s):s;
  return stripped.length>9?stripped.slice(0,8)+'…':stripped;
 }
 const prefersReducedMotion=()=>typeof window!=='undefined'&&Boolean(window.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches);
 const smoothScroll=(el,block='start')=>{if(el?.scrollIntoView)el.scrollIntoView({behavior:prefersReducedMotion()?'auto':'smooth',block});};
 function friendlyError(err){
  const msg=String(err?.message??err??'').trim();
  if(!msg||/failed to fetch|networkerror|load failed|network request failed|aborted|timed?\s*out|fetch/i.test(msg))return '网络连接中断或本机服务暂不可用，请稍后重试。';
  return msg;
 }
 function restoreFocus(target,fallbackSelector='#main h1, #main h2, #main'){
  if(typeof document==='undefined')return null;
  const resolve=x=>{
   if(!x)return null;
   if(typeof x==='string')return document.querySelector?.(x)||(x.startsWith('#')&&!/[\s,\[:]/.test(x)?$(x.slice(1)):null)||null;
   return x;
  };
  const isUsable=el=>{
   if(!el||el.hidden||el.disabled)return false;
   if(typeof el.getClientRects==='function'&&el.getClientRects().length===0)return false;
   return true;
  };
  let el=resolve(target);
  if(!isUsable(el)&&fallbackSelector){
   el=document.querySelector?.(fallbackSelector)||$('main');
  }
  if(!el)return null;
  const tag=String(el.tagName||'').toUpperCase();
  if(tag&&!['A','BUTTON','INPUT','SELECT','TEXTAREA','SUMMARY'].includes(tag)&&!el.hasAttribute?.('tabindex')){
   el.setAttribute?.('tabindex','-1');
  }
  try{el.focus?.({preventScroll:true});}catch(_){el.focus?.();}
  return el;
 }

 const labels={faculty:'系内教师',alumni:'系友资料',experts:'外审专家',works:'学术成果',benchmarks:'海外对标学者',benchmark_articles:'海外对标学者 · 发表记录'};
 const personDbs=new Set(['faculty','alumni','experts','benchmarks']);
 const unitOf=db=>personDbs.has(db)?'人':'条';
 const routeTitles={...labels,guide:'使用指南',catalog:'全部资料目录',search:'全局检索',business:'新建材料任务',forms:'模板填报',summary:'成果汇总',report:'报告写作',assessment:'学科评估',tasks:'任务记录',capabilities:'功能与连接状态',data:'数据源与维护',source:'数据源维护',updates:'数据源与版本',resume:'个人履历整理',selection:'外审专家',teaching:'教学安排'};
 const state={catalog:null,queries:{},pages:{},categories:{},sorts:{},matches:{},roles:{},connections:{},filterOpen:{},sequence:0,resume:null,activeRoute:''};
 let bootFailed=false;
 function hasBrokenStylesheet(){
  if(typeof document==='undefined'||typeof document.querySelectorAll!=='function')return false;
  const links=[...(document.querySelectorAll('link[rel="stylesheet"]')||[])];
  if(!links.length)return false;
  for(const l of links){
   if(!('sheet' in l))continue;
   if(!l.sheet)return true;
   try{if(l.sheet.cssRules&&l.sheet.cssRules.length===0)return true;}catch(_){}
  }
  if(typeof getComputedStyle==='function'&&document.documentElement){
   const red=getComputedStyle(document.documentElement).getPropertyValue?.('--red')?.trim?.();
   if(!red)return true;
  }
  return false;
 }

 async function api(path,args={}){
  const r=await fetch('/api/local/'+path+'?'+new URLSearchParams(args),{cache:'no-store',credentials:'same-origin'});
  const d=await r.json();
  if(!r.ok)throw Error(d.error||'资料读取失败');
  return d;
 }
 const meta=db=>state.catalog?.databases?.find(d=>d.id===db);
 const link=(db,id)=>db==='faculty'?'#faculty/'+encodeURIComponent(id):'#record/'+db+'/'+encodeURIComponent(id);
 const title=(db,r)=>r.values[db==='faculty'?'教师':db==='works'?'题名/项目/任职机构':db==='benchmark_articles'?'成果名称':'姓名']||'未登记标题';

 function breadcrumb(items){
  return `<nav class="breadcrumb" aria-label="面包屑">${items.map(([lbl,href],idx)=>idx<items.length-1&&href?`<a href="${href}">${esc(lbl)}</a><span aria-hidden="true">/</span>`:`<span aria-current="page">${esc(lbl)}</span>`).join('')}</nav>`;
 }
 function masthead(h1Html,subtitleHtml='',rightHtml='',cls='collection-heading'){
  return `<header class="page-masthead ${cls}"><div><h1>${h1Html}</h1>${subtitleHtml?`<p class="page-subtitle">${subtitleHtml}</p>`:''}</div>${rightHtml}</header>`;
 }
 function stateBlock(headingText,descText,actionsHtml='',isAlert=false){
  return `<div class="state-block" role="${isAlert?'alert':'status'}"><h2 class="state-block-title">${esc(headingText)}</h2><p class="state-block-desc">${esc(descText)}</p>${actionsHtml?`<div class="state-block-actions">${actionsHtml}</div>`:''}</div>`;
 }

 function fields(values,skip=[]){return Object.entries(values).filter(([k])=>!skip.includes(k)).map(([k,v])=>`<p class="source-field"><strong>${esc(k)}：</strong>${esc(v||'未提供')}</p>`).join('');}
 function source(db,row,includeTech=true){
  const d=meta(db);
  const notes=row?Object.entries(row.values).filter(([,v])=>['searched_unconfirmed','pending'].includes(fieldState(v))).map(([k,v])=>`<p class="secondary-note">原库检索备注 · ${esc(k)}：${esc(v)}</p>`).join(''):'';
  const tech=includeTech&&d?`<details class="aside-source-details">${summaryHtml('查看源文件与工作表定位')}<p>来源文件：${esc(d.file||'已连接数据源')}</p>${(row?row._sheet:d.sheet)?`<p>工作表：${esc(row?row._sheet:d.sheet)}</p>`:''}</details>`:'';
  return notes+tech;
 }

 const searchIcon=`<span class="editorial-search-icon" aria-hidden="true">${icons.search}</span>`;
 const directorySubtitles={faculty:'在职教师职称、官网分类与关联科研成果索引',works:'论文、著作、科研项目、获奖与社会任职记录',alumni:'北大就读经历、任职单位与学术专业领域'};
 const fmtNum=n=>Number(n||0).toLocaleString('en-US');

 const PROJECT_ROLE_META={
  '负责人':{label:'项目负责人',cls:'project-role-lead'},
  '参与人':{label:'项目参与人',cls:'project-role-member'},
  '角色未注明':{label:'角色未注明',cls:'project-role-unknown'}
 };
 function classifyRolePhrase(phrase,teacher){
  if(/co[-\s]?pi(?![a-z0-9])|共同\s*pi(?![a-z0-9])|联合\s*pi(?![a-z0-9])|co[-\s]?investigator|主要参与|参与人|参与|课题成员|项目成员|成员|主要参加|参加|主研/i.test(phrase))return '参与人';
  if(/子课题负责|首席研究员|项目负责人|课题负责人|负责人|主持人|主持|首席|课题组长|总负责|独立承担|(?<![a-z0-9-])pi(?![a-z0-9])/i.test(phrase))return '负责人';
  if(/子课题|研究员|合作研究|协助|协调/i.test(phrase))return '参与人';
  if(teacher&&phrase.replace(/\s+/g,'')===teacher.replace(/\s+/g,''))return '负责人';
  return '';
 }
 function resolveProjectRole(r,v){
  if(Object.hasOwn(PROJECT_ROLE_META,r?._project_role))return r._project_role;
  const teacher=String(v?.['教师']||r?.values?.['教师']||'').trim();
  const c1=String(r?.values?.['核对后作者或角色']||'').trim();
  const c2=String(v?.['作者/项目角色/任职职务']||r?.values?.['作者/项目角色/任职职务']||'').trim();
  const raw=(c1&&fieldState(c1)==='recorded'?c1:'')||(c2&&fieldState(c2)==='recorded'?c2:'');
  if(raw){
   if(teacher){
    const clauses=raw.split(/[；;\n]+/).map(x=>x.trim()).filter(Boolean);
    if(clauses.length>1){
     const tNorm=teacher.replace(/\s+/g,'');
     for(const cl of clauses){
      if(tNorm&&cl.replace(/\s+/g,'').includes(tNorm)){const hit=classifyRolePhrase(cl,teacher);if(hit)return hit;}
     }
    }
   }
   return classifyRolePhrase(raw,teacher)||'角色未注明';
  }
  const clue=`${r?.values?.['主页原文']||''} ${r?.values?.['整理说明']||''}`.trim();
  if(clue){
   if(/主要参与人|参与人|课题成员|项目成员|co[-\s]?pi(?![a-z0-9])/i.test(clue))return '参与人';
   if(/项目负责人|课题负责人|首席专家|首席|负责人/.test(clue))return '负责人';
  }
  return '角色未注明';
 }
 function projectRoleBadge(r,v){
  const role=resolveProjectRole(r,v),m=PROJECT_ROLE_META[role];
  return `<span class="project-role-badge ${m.cls}" data-project-role="${esc(role)}">${esc(m.label)}</span>`;
 }
 function projectRoleBar(db,d){
  if(db!=='works'||state.categories?.works!=='科研项目'||!d?.project_role_counts||typeof d.project_role_counts!=='object')return '';
  const active=d.role||state.roles?.works||'all',rc=d.project_role_counts;
  const tabs=[['all','全部项目',rc.all],['负责人','项目负责人',rc['负责人']],['参与人','项目参与人',rc['参与人']],['角色未注明','角色未注明',rc['角色未注明']]];
  return `<div class="project-role-bar" role="group" aria-label="科研项目承担角色"><div class="segmented-tabs">${tabs.map(([role,label,cnt])=>`<button type="button" class="project-role-tab${active===role?' is-active':''}" aria-pressed="${active===role}" data-local="project-role" data-db="works" data-role="${esc(role)}">${esc(label)} (${fmtNum(cnt)})</button>`).join('')}</div></div>`;
 }

 function sortSelect(db,d,extraAttr=''){
  if(!Array.isArray(d?.sort_options)||d.sort_options.length<2)return '';
  const active=d.sort||state.sorts?.[db]||d.sort_options[0].id;
  return selectWrap(`<select name="sort" aria-label="排序方式"${extraAttr}>${d.sort_options.map(o=>`<option value="${esc(o.id)}" title="${esc(o.label)}" ${active===o.id?'selected':''}>${esc(shortOptionLabel(o.label))}</option>`).join('')}</select>`);
 }
 function categorySelect(db,d,ariaLabel,allLabel,extraAttr=''){
  if(!Array.isArray(d?.categories)||!d.categories.length)return '';
  const active=state.categories?.[db]||'';
  return selectWrap(`<select name="category" aria-label="${esc(ariaLabel)}"${extraAttr}><option value="">${esc(allLabel)}</option>${d.categories.map(x=>`<option value="${esc(x)}" title="${esc(x)}" ${active===x?'selected':''}>${esc(shortOptionLabel(x))}</option>`).join('')}</select>`);
 }
 function matchScopeBar(db,d){
  if(!String(state.queries?.[db]||'').trim()||!d?.match_counts||typeof d.match_counts!=='object')return '';
  const active=d.match||state.matches?.[db]||'all',mc=d.match_counts;
  return `<div class="match-scope-bar" role="group" aria-label="成果归属范围"><div class="segmented-tabs"><button type="button" class="match-scope-tab${active==='all'?' is-active':''}" aria-pressed="${active==='all'}" data-local="match-scope" data-db="${esc(db)}" data-match="all">全部相关 (${fmtNum(mc.all)})</button><button type="button" class="match-scope-tab${active==='owner'?' is-active':''}" aria-pressed="${active==='owner'}" data-local="match-scope" data-db="${esc(db)}" data-match="owner">本人名下成果 (${fmtNum(mc.owner)})</button><button type="button" class="match-scope-tab${active==='mention'?' is-active':''}" aria-pressed="${active==='mention'}" data-local="match-scope" data-db="${esc(db)}" data-match="mention">其他记录提及 (${fmtNum(mc.mention)})</button></div></div>`;
 }
 function matchBadge(r){
  if(r?._match_kind==='owner')return '<span class="match-kind-badge match-kind-owner">本人名下</span>';
  if(r?._match_kind==='mention')return `<span class="match-kind-badge match-kind-mention">${r._match_field?'提及 · '+esc(r._match_field):'正文提及'}</span>`;
  return '';
 }

 function kvDl(values,skip=[],showEmpty=true){
  const all=Object.entries(values).filter(([k])=>!skip.includes(k));
  const rec=all.filter(([,v])=>fieldState(v)==='recorded'),unrec=all.filter(([,v])=>fieldState(v)!=='recorded');
  const dl=rec.length?`<dl class="catalog-fields">${rec.map(([k,v])=>{const s=String(v),wide=s.length>42||s.includes('\n');return `<div${wide?' class="kv-wide"':''}><dt>${esc(k)}</dt><dd>${esc(s)}</dd></div>`;}).join('')}</dl>`:'<p class="faculty-empty">当前记录无已登记正文列。</p>';
  const rest=showEmpty&&unrec.length?`<details class="record-empty-fields">${summaryHtml(`未登记或待核原始列（${unrec.length} 项）`)}${fields(Object.fromEntries(unrec))}</details>`:'';
  return dl+rest;
 }

 const alumniFields={education:['北大就读经历','各学历毕业年份','导师'],career:['职业','任职单位','职称职务'],research:['专业领域'],activity:['社会兼职','人才头衔','与北大交流']};
 const TAG_UNRECORDED=new Set(['','未提供','待核','待核实','待补充','待更新','未找到','未查到','无','暂无','暂无资料','暂无信息','尚未登记','未登记','个人依据待核','制度推定或个人依据待核']);
 function extractAlumniTags(r,v,limit=3){
  const rawList=Array.isArray(r?._research_tags)&&r._research_tags.length
   ?r._research_tags
   :(()=>{
    const raw=String(v?.['专业领域']||'').trim();
    if(!raw)return [];
    const primary=raw.split(/[;；、\n]+/).map(x=>x.trim()).filter(Boolean);
    return primary.length>1?primary:raw.split(/[,，]+/).map(x=>x.trim()).filter(Boolean);
   })();
  const seen=new Set(),out=[];
  for(const item of rawList){
   const s=String(item??'').trim().replace(/^[\s;；、,，。.]+|[\s;；、,，。.]+$/g,'');
   if(!s||TAG_UNRECORDED.has(s)||fieldState(s)!=='recorded')continue;
   const key=s.toLowerCase();
   if(seen.has(key))continue;
   seen.add(key);
   out.push(s);
   if(limit>0&&out.length>=limit)break;
  }
  return out;
 }
 function alumniResearchTags(r,v){return extractAlumniTags(r,v,3);}
 function alumniEntry(r){
  const v=displayValues(r.values),who=v['姓名']||'姓名未登记',tags=alumniResearchTags(r,v),allCount=extractAlumniTags(r,v,0).length,extra=Math.max(0,allCount-tags.length),mBadge=matchBadge(r);
  const researchMarkup=tags.length?`<div class="research-tags alumni-research-tags" aria-label="研究领域">${tags.map(t=>`<span class="research-tag">${esc(t)}</span>`).join('')}${extra?`<span class="research-tag research-tag-more">+${extra}</span>`:''}</div>`:'';
  const headEnd=`<span class="card-head-end">${mBadge?`<span class="card-badges">${mBadge}</span>`:''}<span class="card-arrow" aria-hidden="true">${icons.arrowRight}</span></span>`;
  return `<article class="alumni-entry editorial-card"><div class="editorial-card-body"><div class="alumni-entry-heading"><h2><a class="card-stretch-link" href="${link('alumni',r._id)}">${esc(who)}</a></h2>${headEnd}</div><p class="alumni-affiliation">${esc(v['任职单位']||'任职单位尚未登记')}</p>${v['职称职务']?`<p class="alumni-position">${esc(v['职称职务'])}</p>`:''}</div><div class="editorial-card-foot"><div class="alumni-entry-education"><span>北大就读</span><p>${esc(v['北大就读经历']||'就读经历尚未登记')}</p></div>${researchMarkup}</div></article>`;
 }

 function buildPageNumbers(cur,total){
  if(total<=7)return Array.from({length:total},(_,i)=>i+1);
  const pages=new Set([1,total,cur,cur-1,cur+1].filter(p=>p>=1&&p<=total));
  if(cur<=3){pages.add(2);pages.add(3);pages.add(4);}
  if(cur>=total-2){pages.add(total-1);pages.add(total-2);pages.add(total-3);}
  const sorted=[...pages].sort((a,b)=>a-b),out=[];
  for(let i=0;i<sorted.length;i++){
   if(i>0&&sorted[i]-sorted[i-1]>1)out.push('…');
   out.push(sorted[i]);
  }
  return out;
 }
 function pager(d,db,mode='local'){
  if(!d||!d.total||d.total<=0)return '';
  const pages=Math.max(1,Number(d.pages)||1),cur=Math.min(Math.max(1,Number(d.page)||1),pages);
  if(pages<=1)return '';
  const targetAttr=mode==='integrated'?`data-integrated="page" data-table="${esc(db)}"`:`data-local="page" data-db="${esc(db)}"`;
  const nums=buildPageNumbers(cur,pages).map(p=>p==='…'?'<span class="pager-ellipsis" aria-hidden="true">…</span>':`<button type="button" class="pager-num" ${targetAttr} data-page="${p}" ${p===cur?'aria-current="page"':''}>${p}</button>`).join('');
  return `<nav class="pager-controls" aria-label="分页导航"><div class="pager-main-row"><button type="button" class="secondary" ${targetAttr} data-page="${cur-1}" ${cur<=1?'disabled':''}>上一页</button><div class="pager-pages">${nums}</div><span class="pager-mobile-status">第 ${cur} / ${pages} 页</span><button type="button" class="secondary" ${targetAttr} data-page="${cur+1}" ${cur>=pages?'disabled':''}>下一页</button></div><form class="pager-jump" data-pager-mode="${esc(mode)}" data-target="${esc(db)}" data-max="${pages}" novalidate><span>跳至</span><input type="number" name="page" min="1" max="${pages}" value="${cur}" aria-label="跳至页码"><span>/ ${pages} 页</span><button type="submit" class="secondary">跳转</button><p class="field-error pager-jump-error" role="alert" hidden></p></form></nav>`;
 }
 function staticSortNote(d){
  if(!Array.isArray(d?.sort_options)||d.sort_options.length!==1)return '';
  const raw=String(d.sort_options[0]?.label||'').trim();
  if(!raw)return '';
  const base=raw.replace(/\s*[（(][^()（）]+[）)]\s*$/,'').trim()||raw;
  return /排列|排序|顺序$/.test(base)?base:`${base}排列`;
 }
 function statusBarMarkup(d,db,hasFilter,mode='local'){
  const u=unitOf(db),pages=Math.max(1,Number(d.pages)||1),cur=Math.min(Math.max(1,Number(d.page)||1),pages);
  const targetAttr=mode==='integrated'?`data-integrated="page" data-table="${esc(db)}"`:`data-local="page" data-db="${esc(db)}"`;
  const sortNote=d.total>0?staticSortNote(d):'';
  const miniPager=d.total>0&&pages>1?`<div class="status-mini-pager"><button type="button" class="secondary btn-compact status-pager-btn" ${targetAttr} data-page="${cur-1}" aria-label="上一页"${cur<=1?' disabled':''}>‹</button><button type="button" class="secondary btn-compact status-pager-btn" ${targetAttr} data-page="${cur+1}" aria-label="下一页"${cur>=pages?' disabled':''}>›</button></div>`:'';
  return `<div class="directory-status-bar"><p><span>共 ${fmtNum(d.total)} ${u}${d.total>0?` · 第 ${cur} / ${pages} 页`:''}${sortNote?` · ${esc(sortNote)}`:''}</span>${hasFilter?`<button type="button" class="text-link directory-reset-btn" data-local="reset-filters" data-db="${esc(db)}">重置筛选</button>`:''}</p>${miniPager}</div>`;
 }
 function activeFilterCount(db){
  let n=0;
  if(state.categories?.[db])n++;
  if(db==='experts'&&state.connections?.experts&&state.connections.experts!=='all')n++;
  if(String(state.queries?.[db]||'').trim()&&state.matches?.[db]&&state.matches[db]!=='all')n++;
  if(db==='works'&&state.categories?.works==='科研项目'&&state.roles?.works&&state.roles.works!=='all')n++;
  return n;
 }
 function directoryToolbar(db,d,placeholder,catAria,catAll,segmentedHtml=''){
  const q=state.queries?.[db]||'',isOpen=Boolean(state.filterOpen?.[db]);
  const catDesktop=categorySelect(db,d,catAria,catAll);
  const sortDesktop=sortSelect(db,d);
  const catMobile=categorySelect(db,d,catAria,catAll,` data-mobile-filter="category" data-db="${esc(db)}"`);
  const sortMobile=sortSelect(db,d,` data-mobile-filter="sort" data-db="${esc(db)}"`);
  const hasDrawerControls=Boolean(catMobile||sortMobile||segmentedHtml);
  const filterCnt=activeFilterCount(db);
  const filterText=filterCnt>0?`筛选 · ${filterCnt}`:'筛选';
  const extraCls=db==='alumni'?' alumni-search':db==='experts'?' collection-search experts-search':' collection-search';
  return `<div class="directory-toolbar"><div class="directory-search-row"><form id="local-directory-search" data-db="${esc(db)}" class="search-controls${extraCls} editorial-search-bar">${searchIcon}<input name="query" aria-label="资料关键词" value="${esc(q)}" placeholder="${esc(placeholder)}">${catDesktop}${sortDesktop}<button type="submit" class="primary">检索</button></form>${hasDrawerControls?`<button type="button" class="secondary mobile-filter-toggle" data-local="toggle-filters" data-db="${esc(db)}" aria-expanded="${isOpen}" aria-controls="directory-filter-drawer">${icons.filter}<span>${filterText}</span></button>`:''}</div>${hasDrawerControls?`<div id="directory-filter-drawer" class="directory-filter-drawer${isOpen?' is-open':''}">${(catMobile||sortMobile)?`<div class="mobile-drawer-selects">${catMobile}${sortMobile}</div>`:''}${segmentedHtml}</div>`:''}</div>`;
 }

 function alumniDirectoryMarkup(d){
  const hasFilter=Boolean(state.queries.alumni||state.categories.alumni);
  const emptyHtml=stateBlock('未找到符合条件的系友资料','请尝试调整关键词或放宽职业类别筛选条件。',hasFilter?'<button type="button" class="secondary" data-local="reset-filters" data-db="alumni">清除筛选</button>':'');
  return `<div class="alumni-page page-width inner-page directory-list-page">${breadcrumb([['首页','#home'],[labels.alumni]])}${masthead(esc(labels.alumni),esc(directorySubtitles.alumni),'','alumni-page-title')}${directoryToolbar('alumni',d,'姓名、就读经历、任职单位或专业领域','职业类别','全部职业')}${statusBarMarkup(d,'alumni',hasFilter)}<div class="alumni-directory editorial-card-grid">${d.records.length?d.records.map(alumniEntry).join(''):emptyHtml}</div><div class="alumni-pagination editorial-pagination">${pager(d,'alumni')}</div><details class="record-source-disclosure alumni-source">${summaryHtml('资料来源')}${source('alumni')}</details></div>`;
 }
 function alumniPassage(v,keys){const present=keys.filter(k=>v[k]);return present.length?present.map(k=>`<div class="alumni-passage"><span class="passage-label">${esc(k)}</span><p>${esc(v[k])}</p></div>`).join(''):'<p class="alumni-unavailable">原始资料尚未登记。</p>';}
 function alumniEducation(v){
  const order=['专科','本科','学士','硕士','博士','博士后'];
  function labeled(text){if(!String(text||'').trim())return {};const values={};for(const piece of String(text).split(/[；;\n]+/).map(x=>x.trim()).filter(Boolean)){const match=piece.match(/^([^：:]+)[：:]\s*(.+)$/);if(!match||!order.includes(match[1].trim())||Object.hasOwn(values,match[1].trim()))return null;values[match[1].trim()]=match[2].trim();}return values;}
  const years=labeled(v['各学历毕业年份']),mentors=labeled(v['导师']);
  if(years===null&&mentors===null)return alumniPassage(v,alumniFields.education);
  const degrees=order.filter(x=>Object.hasOwn(years||{},x)||Object.hasOwn(mentors||{},x));
  if(!degrees.length)return alumniPassage(v,alumniFields.education);
  const overview=v['北大就读经历']?`<p class="alumni-education-overview">${esc(v['北大就读经历'])}</p>`:'';
  const fallback=[...(years===null?['各学历毕业年份']:[]),...(mentors===null?['导师']:[])];
  return overview+`<ol class="alumni-education-records">${degrees.map(degree=>{const year=years?.[degree];return `<li><h3>${esc(degree)}${year?`<span>${/^\d{4}$/.test(year)?esc(year)+' 年毕业':'毕业年份：'+esc(year)}</span>`:''}</h3>${mentors?.[degree]?`<p><span>导师</span>${esc(mentors[degree])}</p>`:''}</li>`;}).join('')}</ol>`+(fallback.length?alumniPassage(v,fallback):'');
 }
 function alumniProfileMarkup(r){
  const v=displayValues(r.values);
  const subParts=[`<span class="collection-affiliation">${esc(v['任职单位']||'任职单位尚未登记')}</span>`,...(v['职称职务']?[esc(v['职称职务'])]:[])].join(' · ');
  return `<div class="alumni-page alumni-profile page-width inner-page">${breadcrumb([['首页','#home'],[labels.alumni,'#alumni'],[v['姓名']||'个人档案']])}${masthead(esc(v['姓名']||'个人档案'),subParts,'<a class="secondary alumni-back" href="#alumni">返回系友名录</a>','alumni-profile-title')}<div class="alumni-profile-layout"><div class="alumni-profile-body"><section class="alumni-section"><h2>北大就读经历</h2>${alumniEducation(v)}</section><section class="alumni-section"><h2>任职情况</h2>${alumniPassage(v,alumniFields.career)}</section><section class="alumni-section"><h2>学术与专业领域</h2>${alumniPassage(v,alumniFields.research)}</section><section class="alumni-section"><h2>学术服务与北大交流</h2>${alumniPassage(v,alumniFields.activity)}</section></div><aside class="alumni-profile-aside"><section class="alumni-archive-note"><p class="aside-heading">资料修订</p><p>${esc(labels.alumni)}</p><button type="button" class="secondary btn-compact archive-action-btn" data-integrated="revise" data-db="alumni" data-id="${esc(r._id)}">官网核查与资料修订</button><details class="aside-source-details">${summaryHtml('来源文件与工作表')}<p>源文件：${esc(meta('alumni')?.file||'系友资料')}</p>${r._sheet?`<p>工作表：${esc(r._sheet)}</p>`:''}</details></section></aside></div><details class="record-source-disclosure alumni-source">${summaryHtml('来源与原始登记字段')}${source('alumni',r,false)}${kvDl(r.values,['姓名'])}</details></div>`;
 }

 const WORK_HIDDEN_FIELDS=new Set(['经费（万元）','经费口径说明','整理说明','成果标识','清洗后批准号','时间核查状态','记录编号','核对后作者或角色','核对后来源或机构']);
 function cleanWorkValues(rawValues){
  const merged={...rawValues};
  if(fieldState(rawValues?.['核对后作者或角色'])==='recorded')merged['作者/项目角色/任职职务']=rawValues['核对后作者或角色'];
  if(fieldState(rawValues?.['核对后来源或机构'])==='recorded')merged['刊物/出版社/项目来源/颁奖机构']=rawValues['核对后来源或机构'];
  return Object.fromEntries(Object.entries(merged).filter(([k])=>!WORK_HIDDEN_FIELDS.has(k)));
 }

 function resolveWorkDate(v,type,r=null){
  const displayTime=String(r?._display_time??v?.['_display_time']??'').trim();
  if(displayTime)return displayTime;
  const year=v['年份']||'',rawTime=v['时间原文/起止']||'';
  if(['论文','著作','序言','获奖'].includes(type))return year||rawTime;
  if(rawTime){
   const norm=rawTime.replace(/\s*(?:--|——|—+|–|-|~|～|至|到)\s*$/u,'—至今');
   const hasStructuredTime=/(?:19|20)\d{2}|起点未注明|起始(?:时间)?未注明|开始(?:时间)?未注明/.test(norm);
   if(hasStructuredTime)return norm;
  }
  return year||rawTime;
 }

 function entry(db,r,resume=false){
  if(db==='alumni')return alumniEntry(r);
  if(['experts','benchmarks','benchmark_articles'].includes(db))return IntegratedViews.entry(db,r);
  const href=resume?'#resume/'+encodeURIComponent(r._id):link(db,r._id);
  if(db==='faculty'){
   const v=displayValues(r.values);
   return `<article class="compact-row compact-row-faculty directory-entry"><div class="compact-faculty-main"><h2><a class="card-stretch-link" href="${href}">${esc(title(db,r))}</a></h2>${v['官网职称']?`<span class="alumni-affiliation">${esc(v['官网职称'])}</span>`:''}<span class="card-meta-muted">北京大学社会学系${v['官网人员分类']?' · '+esc(v['官网人员分类']):''}</span></div><span class="card-arrow" aria-hidden="true">${icons.arrowRight}</span></article>`;
  }
  const v=displayValues(cleanWorkValues(r.values)),typeText=v['成果类型']||'',isProject=typeText==='科研项目';
  const venue=v['刊物/出版社/项目来源/颁奖机构']||'',roleOrAuthor=v['作者/项目角色/任职职务']||'';
  const timeText=resolveWorkDate(v,typeText,r);
  const metaLine=[v['教师'],typeText,timeText,roleOrAuthor,venue].filter(Boolean).map(esc).join(' · ');
  const mBadge=matchBadge(r),pBadge=isProject?projectRoleBadge(r,v):'';
  const badgeCluster=(mBadge||pBadge)?`<span class="card-badges">${mBadge}${pBadge}</span>`:'';
  return `<article class="compact-row directory-entry"><div class="alumni-entry-heading"><h2><a class="card-stretch-link" href="${href}">${esc(title(db,r))}</a></h2><span class="card-head-end">${badgeCluster}<span class="card-arrow" aria-hidden="true">${icons.arrowRight}</span></span></div>${metaLine?`<p class="compact-row-meta">${metaLine}</p>`:''}</article>`;
 }

 function searchCompactRow(db,r){
  if(db==='faculty'||db==='works')return entry(db,r);
  const href=link(db,r._id),v=displayValues(r.values),mBadge=matchBadge(r);
  if(db==='benchmark_articles'){
   const scholar=v['姓名']?(v['任职单位']?`${v['姓名']}（${v['任职单位']}）`:v['姓名']):(v['任职单位']||'');
   const metaLine=[scholar,v['刊物'],v['年份']].filter(Boolean).map(esc).join(' · ');
   return `<article class="compact-row"><div class="alumni-entry-heading"><h3><a class="card-stretch-link" href="${href}">${esc(v['成果名称']||'成果名称未登记')}</a></h3><span class="card-head-end">${mBadge?`<span class="card-badges">${mBadge}</span>`:''}<span class="card-arrow" aria-hidden="true">${icons.arrowRight}</span></span></div>${metaLine?`<p class="compact-row-meta">${metaLine}</p>`:''}</article>`;
  }
  const who=v['姓名']||'姓名未登记';
  const metaLine=[v['任职单位'],v['职称职务'],v['国家与地区'],v['北大就读经历']].filter(Boolean).map(esc).join(' · ');
  return `<article class="compact-row"><div class="alumni-entry-heading"><h3><a class="card-stretch-link" href="${href}">${esc(who)}</a></h3><span class="card-head-end">${mBadge?`<span class="card-badges">${mBadge}</span>`:''}<span class="card-arrow" aria-hidden="true">${icons.arrowRight}</span></span></div>${metaLine?`<p class="compact-row-meta">${metaLine}</p>`:''}</article>`;
 }

 function home(){
  const fmt=n=>Number(n||0).toLocaleString('en-US');
  const bmArtMeta=meta('benchmark_articles');
  const bmDesc=bmArtMeta?.available&&Number(bmArtMeta.count)>0?`任职、长聘依据与 ${fmt(bmArtMeta.count)} 条发表`:'任职与长聘依据';
  const collections=[
   ['faculty',labels.faculty,'任职与教学科研资料','人'],
   ['alumni',labels.alumni,'就读、任职与专业领域','人'],
   ['experts',labels.experts,'领域、任职与资料依据','人'],
   ['benchmarks',labels.benchmarks,bmDesc,'人'],
   ['works',labels.works,'发表、项目、获奖与任职','条']
  ].filter(([id])=>meta(id)?.available);
  const allArchiveIds=['faculty','alumni','experts','benchmarks','works','benchmark_articles'];
  const totalRecords=allArchiveIds.filter(id=>meta(id)?.available).reduce((sum,id)=>sum+(Number(meta(id)?.count)||0),0);
  const facultyMeta=meta('faculty');
  const workflows=[['forms','模板填报','上传院系通知或空白表格，按原格式回填'],['summary','成果汇总','一键导出近五年成果清单与年度科研统计表'],['report','报告写作','结合系内资料与学术成果起草文字报告'],['tasks','任务记录','查看在办草稿、下载文档与历史存档']];
  return `<div class="page-width local-home">
  <header class="local-home-heading">
   <div class="home-masthead-title">
    <p class="home-eyebrow">北京大学社会学系 · 综合事务平台</p>
    <h1>办事大厅</h1>
   </div>
   <div class="home-ledger" aria-label="平台资料概况">
    <div class="home-ledger-item"><span class="home-ledger-label">已连资料库</span><strong class="home-ledger-value">${fmt(collections.length)} <small>项</small></strong></div>
    <div class="home-ledger-item"><span class="home-ledger-label">收录档案与成果</span><strong class="home-ledger-value">${fmt(totalRecords)} <small>条</small></strong></div>
    ${facultyMeta?.available?`<div class="home-ledger-item"><span class="home-ledger-label">系内教师</span><strong class="home-ledger-value">${fmt(facultyMeta.count)} <small>人</small></strong></div>`:''}
   </div>
  </header>
  <div class="home-tracks home-tracks-vertical">
   <section class="home-track home-track-archive" aria-labelledby="home-archive-title">
    <div class="home-track-head">
     <div class="home-track-title"><span class="home-track-index" aria-hidden="true">01</span><h2 id="home-archive-title">资料查询</h2></div>
    </div>
    <form id="local-global-search" class="home-search-form" role="search">
     <span class="home-search-icon" aria-hidden="true">${icons.search}</span>
     <input name="query" aria-label="检索平台资料" placeholder="姓名、单位、研究领域或成果题名" required>
     <button type="submit" class="home-search-btn">检索</button>
    </form>
    ${collections.length?`<nav class="local-home-links" aria-label="资料分类">${collections.map(([id,label,description,unit])=>`<a class="home-collection-card" href="#${id}"><div class="home-collection-head"><strong>${esc(label)}</strong><span class="home-collection-count">${fmt(meta(id).count)} <em class="home-collection-unit">${unit}</em></span><span class="card-arrow" aria-hidden="true">${icons.arrowRight}</span></div><span class="home-collection-desc">${esc(description)}</span></a>`).join('')}</nav>`:stateBlock('尚未检测到可用资料库','请检查本机数据源挂载状态。')}
   </section>
   <section class="home-track home-track-business" aria-labelledby="home-business-title">
    <div class="home-track-head">
     <div class="home-track-title"><span class="home-track-index" aria-hidden="true">02</span><h2 id="home-business-title">办理材料任务</h2></div>
     <span class="home-track-tag">核对后可导出 Word / Excel</span>
    </div>
    <div class="home-business-panel">
     <p class="home-business-lead">支持上传院系通知或空白表格，也可直接说明要求起草；系统自动汇总系内资料，在线核对后导出。</p>
     <div class="home-business-cta">
      <a class="primary home-cta-btn" href="#business"><span>新建材料任务</span>${icons.arrowRight}</a>
      <span class="home-cta-note">初稿随时下载 Word 审阅 · 确认后导出正式稿与已填表格</span>
     </div>
     <div class="home-workflow-group">
      <p class="home-group-label">专项办理入口</p>
      <nav class="local-home-actions" aria-label="其他常用事务">${workflows.map(([route,label,desc])=>`<a href="#${route}"><div><strong>${esc(label)}</strong><span>${esc(desc)}</span></div><span class="card-arrow" aria-hidden="true">${icons.arrowRight}</span></a>`).join('')}</nav>
     </div>
    </div>
   </section>
  </div>
 </div>`;
 }

 async function directory(db,resume=false){
  if(['experts','benchmarks','benchmark_articles'].includes(db)){
   if(meta(db)?.available)return IntegratedViews.directory(db);
   const pageTitle=labels[db]||labels.benchmarks;
   const emptyMsg=db==='experts'?'当前尚未接入外审专家独立数据源。':'当前尚未挂载整合数据库，暂无法查看海外对标学者与发表记录。';
   return `<div class="page-width inner-page collection-page directory-list-page">${breadcrumb([['首页','#home'],[pageTitle]])}${masthead(esc(pageTitle),esc('请连接对应数据文件后查阅'))}${stateBlock('数据源尚未挂载',emptyMsg,'<a class="secondary" href="#home">返回首页</a>')}</div>`;
  }
  const q=state.queries[db]||'',cat=state.categories[db]||'';
  const roleParam=(db==='works'&&cat==='科研项目'&&state.roles?.[db])?{role:state.roles[db]}:{};
  const pageSize=(db==='works'||db==='faculty')?{page_size:50}:{};
  const params={database:db,query:q,category:cat,page:state.pages[db]||1,...pageSize,...(state.sorts?.[db]?{sort:state.sorts[db]}:{}),...(q&&state.matches?.[db]?{match:state.matches[db]}:{}),...roleParam};
  const d=await api('records',params);state.pages[db]=d.page;
  if(db==='alumni')return alumniDirectoryMarkup(d);
  const hasFilter=Boolean(q||cat||(db==='works'&&state.roles?.works&&state.roles.works!=='all')||(state.matches?.[db]&&state.matches[db]!=='all'));
  const crumbs=resume?[['首页','#home'],[labels.faculty,'#faculty'],['选择教师']]:[['首页','#home'],[labels[db]]];
  const emptyHtml=stateBlock('未找到符合条件的记录','请尝试调整关键词或清除当前筛选条件。',hasFilter?`<button type="button" class="secondary" data-local="reset-filters" data-db="${esc(db)}">清除筛选</button>`:'');
  const segmented=db==='works'?matchScopeBar(db,d)+projectRoleBar(db,d):'';
  return `<div class="page-width inner-page collection-page directory-list-page">${breadcrumb(crumbs)}${masthead(esc(resume?'选择教师整理履历':labels[db]),esc(resume?'从已有档案字段生成纯文本履历底稿':directorySubtitles[db]||'档案资料检索'))}${!meta(db)?.available?stateBlock('当前尚未接入该数据源','请检查本机数据目录后重试。','<a class="secondary" href="#home">返回首页</a>'):`${directoryToolbar(db,d,db==='works'?'题名、教师姓名、刊物/来源或年份':'教师姓名、职称或分类',db==='works'?'成果类型':'人员分类',db==='works'?'全部成果类型':'全部人员分类',segmented)}${statusBarMarkup(d,db,hasFilter)}${d.records.length?`<div class="compact-list">${d.records.map(r=>entry(db,r,resume)).join('')}</div>`:emptyHtml}<div class="editorial-pagination">${pager(d,db)}</div><details class="record-source-disclosure faculty-source">${summaryHtml('资料来源')}${source(db)}</details>`}</div>`;
 }

 const SEARCH_WIDE_DBS=['works','benchmark_articles'];
 function searchGroupHeader(db,d,query){
  const u=unitOf(db),total=Number(d?.total)||0,shown=Math.min(6,d?.records?.length||0);
  const lbl=labels[db]||meta(db)?.label||db;
  if(!total){
   return `<div class="search-group-head"><div class="search-group-title"><h2 tabindex="-1"><span>${esc(lbl)}</span><small class="search-group-count">0 ${u}匹配</small></h2></div></div>`;
  }
  const mc=SEARCH_WIDE_DBS.includes(db)?d.match_counts:null;
  const bothScopes=mc&&mc.owner>0&&mc.mention>0;
  const singleScope=mc&&!bothScopes&&(mc.owner>0||mc.mention>0)?`<span class="search-match-breakdown">${mc.owner>0?`本人名下 ${fmtNum(mc.owner)} ${u}`:`其他记录提及 ${fmtNum(mc.mention)} ${u}`}</span>`:'';
  const breakdown=bothScopes?`<span class="search-match-breakdown">本人名下 ${fmtNum(mc.owner)} ${u} · 其他记录提及 ${fmtNum(mc.mention)} ${u}</span>`:singleScope;
  const viewAllLabel=`查看全部 ${fmtNum(total)} ${u}`;
  const actions=bothScopes
   ?`<div class="search-group-actions"><button type="button" class="text-link search-scope-jump" data-local="search-more" data-db="${esc(db)}" data-query="${esc(query)}" data-match="all"><span>${esc(viewAllLabel)}</span>${icons.arrowRight}</button><button type="button" class="text-link search-scope-jump" data-local="search-more" data-db="${esc(db)}" data-query="${esc(query)}" data-match="owner"><span>仅看本人名下</span>${icons.arrowRight}</button><button type="button" class="text-link search-scope-jump" data-local="search-more" data-db="${esc(db)}" data-query="${esc(query)}" data-match="mention"><span>查看提及记录</span>${icons.arrowRight}</button></div>`
   :`<div class="search-group-actions"><button type="button" class="text-link" data-local="search-more" data-db="${esc(db)}" data-query="${esc(query)}" data-match="${mc&&mc.owner>0&&!mc.mention?'owner':'all'}"><span>${esc(viewAllLabel)}</span>${icons.arrowRight}</button></div>`;
  return `<div class="search-group-head"><div class="search-group-title"><h2 tabindex="-1"><span>${esc(lbl)}</span><small class="search-group-count">${fmtNum(total)} ${u}匹配${total>shown?` · 前 ${shown} ${u}`:''}</small></h2>${breakdown}</div>${actions}</div>`;
 }

 async function search(query){
  const preferredOrder=['faculty','alumni','experts','benchmarks','works','benchmark_articles'];
  const availIds=state.catalog.databases.filter(d=>d.available).map(d=>d.id);
  const dbs=[...preferredOrder.filter(id=>availIds.includes(id)),...availIds.filter(id=>!preferredOrder.includes(id))];
  const settled=await Promise.allSettled(dbs.map(database=>api('records',{database,query,page_size:6})));
  const groups=dbs.map((db,i)=>{
   const res=settled[i];
   return res.status==='fulfilled'?{db,ok:true,data:res.value}:{db,ok:false,error:friendlyError(res.reason)};
  });
  const activeGroups=groups.filter(g=>!g.ok||(Number(g.data?.total)||0)>0);
  const zeroGroups=groups.filter(g=>g.ok&&(Number(g.data?.total)||0)===0);
  const totalHits=groups.reduce((s,g)=>s+(g.ok?(Number(g.data?.total)||0):0),0);
  const anchorBar=activeGroups.length?`<nav class="search-anchor-bar" aria-label="检索结果分组跳转"><span class="search-anchor-label">快速跳转</span>${activeGroups.map(g=>{const lbl=labels[g.db]||meta(g.db)?.label||g.db;return g.ok?`<button type="button" class="search-anchor-btn" data-local="search-jump" data-target="search-group-${esc(g.db)}"><span>${esc(lbl)}</span><strong>${fmtNum(g.data.total)}</strong></button>`:`<button type="button" class="search-anchor-btn is-error" data-local="search-jump" data-target="search-group-${esc(g.db)}"><span>${esc(lbl)} · 读取失败</span></button>`;}).join('')}</nav>`:'';
  const groupsMarkup=activeGroups.length
   ?activeGroups.map(g=>{
    const lbl=labels[g.db]||meta(g.db)?.label||g.db;
    if(!g.ok){
     return `<section id="search-group-${esc(g.db)}" class="search-group"><div class="search-group-head"><div class="search-group-title"><h2 tabindex="-1"><span>${esc(lbl)}</span></h2></div></div><div class="callout callout-error search-group-error" role="alert">${icons.alert}<span>该资料库暂时无法读取：${esc(g.error)}</span><button type="button" class="secondary btn-compact" data-local="retry-search" data-db="${esc(g.db)}" data-query="${esc(query)}">重试</button></div></section>`;
    }
    const previewRows=(g.data.records||[]).slice(0,6);
    return `<section id="search-group-${esc(g.db)}" class="search-group">${searchGroupHeader(g.db,g.data,query)}<div class="compact-list">${previewRows.map(r=>searchCompactRow(g.db,r)).join('')}</div></section>`;
   }).join('')
   :stateBlock('未找到匹配记录',`已检索全部可用资料库，未找到与「${query}」相关的记录。`,'<a class="secondary" href="#home">返回首页</a>');
  return `<div class="page-width inner-page collection-page">${breadcrumb([['首页','#home'],['全局检索']])}${masthead('全局检索',`跨教师、系友、外审专家、海外对标学者与科研成果联合检索 · 共命中 <span id="search-total-hits">${fmtNum(totalHits)}</span> 条`) }<form id="local-global-search" class="search-controls editorial-search-bar" role="search">${searchIcon}<input name="query" value="${esc(query)}" aria-label="检索平台资料" placeholder="姓名、单位、研究领域或成果题名" required><button type="submit" class="primary">检索</button></form>${anchorBar}${groupsMarkup}${activeGroups.length&&zeroGroups.length?`<p class="search-zero-summary">未命中资料库：${zeroGroups.map(x=>esc(labels[x.db]||meta(x.db)?.label||x.db)).join('、')}（0 条匹配）。</p>`:''}</div>`;
 }

 const facultyGroups=[{id:'publications',title:'学术发表',types:['论文','著作']},{id:'projects',title:'科研项目',types:['科研项目']},{id:'awards',title:'获奖',types:['获奖']},{id:'appointments',title:'社会任职',types:['社会任职']}];
 const workYear=w=>/^\d{4}$/.test(w.values['年份']||'')?Number(w.values['年份']):null;
 function orderedWorks(rows){return rows.map((row,i)=>({row,i})).sort((a,b)=>(workYear(b.row)||0)-(workYear(a.row)||0)||a.i-b.i).map(x=>x.row);}
 function workItem(w,extraAttr=''){
  const v=displayValues(cleanWorkValues(w.values)),type=v['成果类型']||'记录',isPublication=['论文','著作','序言'].includes(type),isProject=type==='科研项目',year=v['年份']||'',date=resolveWorkDate(v,type,w),role=v['作者/项目角色/任职职务']||'',venue=v['刊物/出版社/项目来源/颁奖机构']||'',number=v['卷期页码/批准号']||'',titleText=v['题名/项目/任职机构']||'题名尚未登记';
  const pRoleBadge=isProject?projectRoleBadge(w,v):'';
  const parts=[];
  if(isPublication){if(role)parts.push(`<p class="faculty-citation-author">${esc(role)}</p>`);if(venue||number)parts.push(`<p class="faculty-citation-venue">${[venue,number].filter(Boolean).map(esc).join('，')}</p>`);if(v['成果形式/类别'])parts.push(`<p class="faculty-item-note">${esc(v['成果形式/类别'])}</p>`);}
  else{const venueLabel=isProject?'项目来源':type==='获奖'?'授奖机构':'任职机构',roleLabel=isProject?'承担角色':type==='获奖'?'获奖信息':'担任职务';if(venue&&venue!==titleText)parts.push(`<p><span>${venueLabel}</span>${esc(venue)}</p>`);if(role)parts.push(`<p><span>${roleLabel}</span>${esc(role)}</p>`);if(number)parts.push(`<p><span>${isProject?'项目编号':'相关编号'}</span>${esc(number)}</p>`);}
  if(year&&date&&date!==year)parts.push(`<p class="faculty-item-date">原表年度 ${esc(year)}</p>`);
  return `<article class="faculty-work"${extraAttr}><div class="faculty-work-meta"><span class="faculty-work-year">${esc(date||'时间未登记')}</span><span class="faculty-work-kind">${esc(type)}</span>${pRoleBadge}</div><div class="faculty-work-main"><h3><a href="${link('works',w._id)}">${esc(titleText)}</a></h3>${parts.join('')}</div></article>`;
 }
 function projectSummaryBadge(rows){
  if(!rows.length)return '0 条';
  let lead=0,member=0,unknown=0;
  for(const w of rows){
   const pr=resolveProjectRole(w,displayValues(cleanWorkValues(w.values)));
   if(pr==='负责人')lead++;else if(pr==='参与人')member++;else unknown++;
  }
  return `共 ${fmtNum(rows.length)} 条 · 负责 ${fmtNum(lead)} / 参与 ${fmtNum(member)}${unknown?` / 未注明 ${fmtNum(unknown)}`:''}`;
 }
 function renderSectionWorks(sectionId,typeBlocks,totalCount){
  let seen=0;
  const html=typeBlocks.map(({subLabel,items})=>{
   if(!items.length)return '';
   const rowsHtml=items.map(w=>{
    const hide=seen>=5?` data-extra-work="${esc(sectionId)}" hidden`:'';
    seen++;
    return workItem(w,hide);
   }).join('');
   const headingVisible=seen-items.length<5;
   const subHtml=subLabel?`<p class="faculty-subheading"${headingVisible?'':` data-extra-work="${esc(sectionId)}" hidden`}>${esc(subLabel)}</p>`:'';
   return `${subHtml}<div class="faculty-work-list">${rowsHtml}</div>`;
  }).join('');
  const expandBtn=totalCount>5?`<button type="button" class="secondary btn-compact faculty-expand-btn" data-local="toggle-faculty-works" data-section="${esc(sectionId)}" data-total="${totalCount}" aria-expanded="false">展开全部 ${fmtNum(totalCount)} 条</button>`:'';
  return html+expandBtn;
 }
 function workGroups(works){
  const main=facultyGroups.map(group=>{
   const rows=works.filter(w=>group.types.includes(w.values['成果类型']));
   const badgeText=group.id==='projects'?projectSummaryBadge(rows):`${fmtNum(rows.length)} 条`;
   const sectionId=`faculty-${group.id}`;
   const blocks=group.types.map(type=>{
    const selected=orderedWorks(rows.filter(w=>w.values['成果类型']===type));
    return {subLabel:group.types.length>1?`${type}（${fmtNum(selected.length)}）`:'',items:selected};
   });
   return `<section id="${sectionId}" class="faculty-section"><div class="section-head-inline"><h2 tabindex="-1">${group.title}</h2><span class="section-count-badge">${badgeText}</span></div>${rows.length?renderSectionWorks(sectionId,blocks,rows.length):'<p class="faculty-empty">当前工作簿未登记相关条目。</p>'}</section>`;
  }).join('');
  const remaining=orderedWorks(works.filter(w=>!facultyGroups.some(g=>g.types.includes(w.values['成果类型']))));
  const extra=remaining.length?`<section id="faculty-other" class="faculty-section"><div class="section-head-inline"><h2 tabindex="-1">其他原始记录</h2><span class="section-count-badge">${fmtNum(remaining.length)} 条</span></div>${renderSectionWorks('faculty-other',[{subLabel:'',items:remaining}],remaining.length)}</section>`:'';
  return main+extra;
 }

 const facultyProfileFields={background:['个人简介','个人背景','教育背景','教育经历','工作经历','学术简历'],research:['研究方向','研究领域'],teaching:['教学情况','主讲课程','讲授课程','本科课程','研究生课程']};
 function facultyFacets(d){const v=displayValues(d.record.values);return {background:facultyProfileFields.background.filter(k=>v[k]).map(k=>({label:k,text:v[k]})),research:facultyProfileFields.research.filter(k=>v[k]).map(k=>({label:k,text:v[k]})),teaching:facultyProfileFields.teaching.filter(k=>v[k]).map(k=>({label:k,text:v[k]})),homepage:d.record.links?.['官网主页']||(/^https?:\/\//.test(v['官网主页']||'')?v['官网主页']:'')};}
 function facultyBackground(p){return `<section id="faculty-background" class="faculty-section"><h2 tabindex="-1">个人背景</h2>${p.background.map(x=>`<article class="faculty-background-item"><span class="passage-label">${esc(x.label)}</span><p>${esc(x.text)}</p></article>`).join('')}${p.research.length?`${p.background.length?'<p class="faculty-subheading">研究方向</p>':''}${p.research.map(x=>`<article class="faculty-background-item"><span class="passage-label">${esc(x.label)}</span><p>${esc(x.text)}</p></article>`).join('')}`:''}</section>`;}
 function facultyTeaching(p){return `<section id="faculty-teaching" class="faculty-section"><h2 tabindex="-1">教学与课程</h2>${p.teaching.map(x=>`<article class="faculty-background-item"><span class="passage-label">${esc(x.label)}</span><p>${esc(x.text)}</p></article>`).join('')}</section>`;}
 function facultyLeadSections(d){
  const p=facultyFacets(d),hasBg=p.background.length>0||p.research.length>0,hasTeach=p.teaching.length>0;
  return `${hasBg?facultyBackground(p):''}${hasTeach?facultyTeaching(p):''}`;
 }
 function facultyHomepage(d){const url=facultyFacets(d).homepage;return url?`<a class="text-link" href="${esc(url)}" target="_blank" rel="noopener noreferrer"><span>查看官网教师主页</span>${icons.external}</a>`:'<span class="faculty-empty">暂未提供官网主页链接</span>';}
 function facultyProfileMarkup(d){
  const r=d.record,v=r.values,id=r._id,p=facultyFacets(d);
  const remainingCount=d.works.filter(w=>!facultyGroups.some(g=>g.types.includes(w.values['成果类型']))).length;
  const asideSections=[...((p.background.length||p.research.length)?[{id:'background',title:'个人背景'}]:[]),...(p.teaching.length?[{id:'teaching',title:'教学与课程'}]:[]),...facultyGroups.map(g=>({id:g.id,title:`${g.title}（${fmtNum(d.works.filter(w=>g.types.includes(w.values['成果类型'])).length)}）`})),...(remainingCount?[{id:'other',title:`其他原始记录（${fmtNum(remainingCount)}）`}]:[])];
  const mobileOps=`<div class="faculty-mobile-ops" role="group" aria-label="常用操作">${p.homepage?`<a class="secondary btn-compact" href="${esc(p.homepage)}" target="_blank" rel="noopener noreferrer"><span>官网主页</span>${icons.external}</a>`:''}<button type="button" class="secondary btn-compact" data-local="teacher-works" data-name="${esc(v['教师'])}">查找原始成果条目</button><button type="button" class="secondary btn-compact" data-local="refresh">重新读取源文件</button></div>`;
  const mobileToc=`<nav class="faculty-mobile-toc" aria-label="档案内容导航">${asideSections.map(g=>`<button type="button" class="secondary btn-compact faculty-toc-chip" data-local="teacher-section" data-target="faculty-${g.id}">${esc(g.title)}</button>`).join('')}</nav>`;
  return `<div class="page-width inner-page faculty-page">${breadcrumb([['首页','#home'],[labels.faculty,'#faculty'],[v['教师']||'教师档案']])}${masthead(`${esc(v['教师'])} <span>${esc(v['官网职称']||'职称尚未登记')}</span>`,`北京大学社会学系${v['官网人员分类']?' · '+esc(v['官网人员分类']):''}`,`<a class="primary" href="#resume/${encodeURIComponent(id)}">整理个人履历</a>`,'faculty-heading')}${mobileOps}${mobileToc}<div class="profile-layout"><div class="faculty-content">${facultyLeadSections(d)}${workGroups(d.works)}</div><aside class="profile-aside faculty-aside"><section class="aside-section aside-toc"><p class="aside-heading">档案内容</p>${asideSections.map(g=>`<button type="button" class="profile-operation" data-local="teacher-section" data-target="faculty-${g.id}"><span>${esc(g.title)}</span>${icons.arrowDown}</button>`).join('')}</section><section class="aside-section"><p class="aside-heading">常用操作</p><p>${facultyHomepage(d)}</p><p><button type="button" class="text-link" data-local="teacher-works" data-name="${esc(v['教师'])}">查找原始成果条目</button></p><p><button type="button" class="text-link" data-local="refresh">重新读取源文件</button></p></section></aside></div><details class="record-source-disclosure faculty-source">${summaryHtml('来源与原始登记字段')}${source('faculty',r)}${fields(v,['教师','官网职称','官网主页'])}<p class="source-field"><strong>官网主页：</strong>${facultyHomepage(d)}</p></details></div>`;
 }
 async function profile(id){const d=await api('record',{database:'faculty',id});return facultyProfileMarkup(d);}
 function facultyResumeText(d){
  const v=d.record.values,p=facultyFacets(d),bgItems=[...p.background,...p.research],fMeta=meta('faculty');
  const formatLine=w=>{const x=displayValues(cleanWorkValues(w.values)),t=x['成果类型']||'';return [x['题名/项目/任职机构'],x['作者/项目角色/任职职务'],x['刊物/出版社/项目来源/颁奖机构'],x['卷期页码/批准号'],resolveWorkDate(x,t,w)||'时间尚未登记'].filter(Boolean).join(' · ');};
  const remaining=d.works.filter(w=>!facultyGroups.some(g=>g.types.includes(w.values['成果类型'])));
  return [
   v['教师']+' · '+(v['官网职称']||'职称尚未登记'),
   '北京大学社会学系',
   ...(bgItems.length?['\n个人背景',...bgItems.map(x=>x.label+'：'+x.text)]:[]),
   ...(p.teaching.length?['\n教学与课程',...p.teaching.map(x=>x.label+'：'+x.text)]:[]),
   ...facultyGroups.flatMap(g=>{const rows=d.works.filter(w=>g.types.includes(w.values['成果类型']));return ['\n'+g.title,...(rows.length?orderedWorks(rows).map(formatLine):['当前工作簿未登记相关条目。'])];}),
   ...(remaining.length?['\n其他记录',...orderedWorks(remaining).map(w=>`[${w.values['成果类型']||'其他'}] ${formatLine(w)}`)]:[]),
   '\n来源：'+(fMeta?.file||'教师名录')+(fMeta?.sheet?'（'+fMeta.sheet+'）':'')+'及关联成果原条目。',
   '本稿按已有档案字段分类整理，正式使用前请核对。'
  ].join('\n\n');
 }

 async function record(db,id){
  const d=await api('record',{database:db,id});
  if(db==='alumni')return alumniProfileMarkup(d.record);
  if(['experts','benchmarks','benchmark_articles'].includes(db))return IntegratedViews.detail(db,d);
  const r=d.record,shownValues=db==='works'?cleanWorkValues(r.values):r.values,v=displayValues(shownValues);
  const dateText=db==='works'?resolveWorkDate(v,v['成果类型']||'',r):(v['年份']||v['时间原文/起止']);
  const sub=[v['教师'],v['成果类型'],dateText].filter(Boolean).map(esc).join(' · ');
  const isProject=db==='works'&&v['成果类型']==='科研项目';
  const unrecordedNotes=Object.entries(shownValues).filter(([,x])=>['searched_unconfirmed','pending'].includes(fieldState(x)));
  return `<div class="page-width inner-page collection-page">${breadcrumb([['首页','#home'],[labels[db],'#'+db],['资料详情']])}${masthead(esc(title(db,r)),sub?`<span class="collection-affiliation">${sub}</span>${isProject?' '+projectRoleBadge(r,v):''}`:'',`<a class="secondary" href="#${db}">返回${esc(labels[db])}</a>`)}<div class="collection-profile"><div class="collection-main"><section class="collection-section"><h2>登记字段</h2>${kvDl(shownValues,[],db!=='works')}</section></div><aside class="collection-aside"><div class="aside-group"><p class="aside-heading">来源说明</p><p>${esc(labels[db])}</p>${v['教师']?`<p><button type="button" class="text-link" data-local="teacher-works" data-name="${esc(v['教师'])}">查看该教师全部成果</button></p>`:''}<details class="aside-source-details">${summaryHtml('来源文件与工作表')}<p>源文件：${esc(meta(db)?.file||'已连接工作簿')}</p>${r._sheet?`<p>工作表：${esc(r._sheet)}</p>`:''}</details></div></aside></div><details class="record-source-disclosure collection-source">${summaryHtml('来源与原始登记字段')}<p>所属资料库：${esc(labels[db])}</p>${unrecordedNotes.map(([k,x])=>`<p class="collection-use-note">原库检索备注 · ${esc(k)}：${esc(x)}</p>`).join('')}</details></div>`;
 }

 function update(){
  return `<div class="page-width inner-page">${breadcrumb([['首页','#home'],['数据源与版本']])}${masthead('数据源与版本','查看各业务资料库接入状态；底层文件名与校验指纹默认收起。','<button type="button" class="primary" data-local="refresh">重新读取数据</button>')}${state.catalog.databases.map(d=>`<section class="profile-section"><div class="section-head-inline"><h2>${esc(labels[d.id]||d.label)}</h2><span class="section-count-badge">${d.available?`${fmtNum(d.count)} ${unitOf(d.id)}`:'尚未接入'}</span></div><p>${d.available?'数据源已连接并可检索。':'缺少独立数据源，尚未接入。'}</p>${d.available?`<details class="aside-source-details">${summaryHtml('查看源文件与校验指纹')}<p>源文件：${esc(d.file)}${d.sheet?' · 工作表：'+esc(d.sheet):''}</p>${d.sha256?`<p>SHA256：<code>${esc(d.sha256)}</code></p>`:''}</details>`:''}</section>`).join('')}<p class="secondary-note">服务运行期间自动检查本机源文件是否变化，查询时也会核对版本。</p>${state.catalog.integrated?.available?`<div class="callout callout-info"><p>${esc(state.catalog.integrated.archive_policy||'')}</p>${state.catalog.integrated.alumni_notice?`<p>${esc(state.catalog.integrated.alumni_notice)}</p>`:''}<a class="text-link" href="#catalog"><span>查看全部资料目录与后台说明</span>${icons.arrowRight}</a></div>`:''}</div>`;
 }

 async function resume(id){
  if(!id)return directory('faculty',true);
  const d=await api('record',{database:'faculty',id}),v=d.record.values;
  state.resume={title:v['教师']+'个人资料整理',text:facultyResumeText(d)};
  return `<div class="page-width inner-page">${breadcrumb([['首页','#home'],[labels.faculty,'#faculty'],[v['教师']||'教师档案','#faculty/'+encodeURIComponent(id)],['个人履历整理']])}${masthead(esc(state.resume.title),'按现有档案与成果条目自动汇编，可直接在线编辑并导出文本。','<button type="button" class="secondary" data-local="export-resume">导出当前文本</button>')}<p class="notice-block">正式使用前请结合原始档案核对各项时间与署名信息。</p><textarea id="local-resume" class="local-resume" aria-label="个人资料整理正文" rows="24">${esc(state.resume.text)}</textarea></div>`;
 }

 function helpMarkup(){
  return `<div class="page-width inner-page guide-page">
   ${breadcrumb([['首页','#home'],['使用指南']])}
   ${masthead('使用指南','面向本系师生查人查成果、导出统计报表与办理日常材料的核心功能速览，点击入口直达对应页面。')}
   <div class="help-guide-grid guide-grid guide-grid-vertical">
    <section class="help-guide-card guide-card">
     <div class="help-guide-head"><span>01</span><h2>查人、查成果</h2></div>
     <p class="guide-card-desc">支持跨库联合检索，教师名录按官网顺序排列，成果检索自动区分「本人名下成果」与「其他记录提及」。</p>
     <div class="guide-card-links"><a class="guide-link-chip" href="#faculty"><span>${labels.faculty}</span>${icons.arrowRight}</a><a class="guide-link-chip" href="#works"><span>${labels.works}</span>${icons.arrowRight}</a><a class="guide-link-chip" href="#alumni"><span>${labels.alumni}</span>${icons.arrowRight}</a><a class="guide-link-chip" href="#experts"><span>${labels.experts}</span>${icons.arrowRight}</a><a class="guide-link-chip" href="#benchmarks"><span>${labels.benchmarks}</span>${icons.arrowRight}</a></div>
    </section>
    <section class="help-guide-card guide-card">
     <div class="help-guide-head"><span>02</span><h2>一键导出统计表</h2></div>
     <p class="guide-card-desc">无需模型等待，按年份直接导出《教师近五年成果清单》（Excel / Word）与《年度科研成果统计表》（Excel）。</p>
     <div class="guide-card-links"><a class="primary btn-compact" href="#summary"><span>前往成果汇总</span>${icons.arrowRight}</a></div>
    </section>
    <section class="help-guide-card guide-card">
     <div class="help-guide-head"><span>03</span><h2>起草材料与模板填报</h2></div>
     <p class="guide-card-desc">可输入写作要求或上传院系通知与空白表格，在线逐节改稿并随时下载 Word 初稿与正式稿。</p>
     <div class="guide-card-links"><a class="primary btn-compact" href="#business"><span>新建材料任务</span>${icons.arrowRight}</a><a class="guide-link-chip" href="#forms"><span>模板填报</span>${icons.arrowRight}</a><a class="guide-link-chip" href="#report"><span>报告写作</span>${icons.arrowRight}</a><a class="guide-link-chip" href="#tasks"><span>任务记录</span>${icons.arrowRight}</a></div>
    </section>
    <section class="help-guide-card guide-card">
     <div class="help-guide-head"><span>04</span><h2>模型连接与资料修订</h2></div>
     <p class="guide-card-desc">在连接设置配置 DeepSeek、Codex 或本机模型后即可启用起草助手，档案页支持附官方来源提交修订。</p>
     <div class="guide-card-links"><button type="button" class="secondary btn-compact" data-action="settings">打开连接设置</button><a class="guide-link-chip" href="#alumni"><span>前往${labels.alumni}</span>${icons.arrowRight}</a><a class="guide-link-chip" href="#experts"><span>前往${labels.experts}</span>${icons.arrowRight}</a></div>
    </section>
   </div>
  </div>`;
 }

 function modal(headingText,bodyHtml){
  $('dialog-title').textContent=headingText;
  $('dialog-body').innerHTML=bodyHtml;
  $('dialog-actions').innerHTML='<button type="button" class="secondary" data-local="close">关闭</button>';
  $('dialog').showModal();
 }

 function resolveNavSubRoute(route,parts){
  if(route==='faculty'||route==='resume')return '#faculty';
  if(route==='alumni')return '#alumni';
  if(route==='experts'||route==='selection')return '#experts';
  if(route==='benchmarks'||route==='benchmark_articles')return '#benchmarks';
  if(route==='works')return '#works';
  if(route==='record'){
   const sub=parts[1];
   return sub==='benchmark_articles'?'#benchmarks':sub?`#${sub}`:'';
  }
  if(route==='business'&&parts[1]&&parts[1]!=='update')return '';
  if(['business','summary','forms','report','tasks','capabilities'].includes(route))return `#${route}`;
  return '';
 }

 function resolvePageTitle(route,parts){
  if(route==='home')return '';
  if(route==='record'&&labels[parts[1]])return `${labels[parts[1]]}详情`;
  if(route==='business'&&parts[1]){
   if(parts[1]==='update')return '资料核对';
   const activeTaskTitle=typeof BusinessWorkbench!=='undefined'?BusinessWorkbench.getActiveTitle?.():'';
   return activeTaskTitle||'材料任务详情';
  }
  return routeTitles[route]||'页面不存在';
 }

 function syncRouteChrome(route,parts){
  const pageTitle=resolvePageTitle(route,parts);
  document.title=!pageTitle?'社会学系综合事务平台':`${pageTitle} · 社会学系综合事务平台`;
  const topGroup=route==='home'?'home':route==='guide'?'guide':(Object.hasOwn(labels,route)||['record','catalog','updates','data','source','selection','search','resume'].includes(route))?'database':['business','report','summary','assessment','forms','tasks','capabilities'].includes(route)?'business':route==='teaching'?'teaching':'';
  document.querySelectorAll('[data-nav]').forEach(n=>{
   const isCurrent=n.dataset.nav===topGroup;
   n.classList?.toggle?.('active',isCurrent);
   if(n.tagName==='A'){
    if(isCurrent)n.setAttribute?.('aria-current','page');
    else n.removeAttribute?.('aria-current');
   }
  });
  const activeHref=resolveNavSubRoute(route,parts);
  document.querySelectorAll('.nav-popover a').forEach(a=>{
   if(a.getAttribute?.('href')===activeHref)a.setAttribute?.('aria-current','page');
   else a.removeAttribute?.('aria-current');
  });
  document.querySelectorAll('.nav-menu[open]').forEach(d=>{d.open=false;});
 }

 function loadingPageMarkup(route,parts){
  const titleText=resolvePageTitle(route,parts)||routeTitles[route]||'正在载入';
  const crumbs=[['首页','#home'],[titleText]];
  return `<div id="biz-mount" class="page-width inner-page">${breadcrumb(crumbs)}${masthead(esc(titleText),'正在读取本机工作区状态，请稍候。')}${stateBlock('正在载入…','正在同步本机数据与模块配置。')}</div>`;
 }

 function renderBootFailure(err){
  bootFailed=true;
  state.sequence++;
  const host=$('main');
  if(!host)return;
  host.innerHTML=`<div class="page-width inner-page">${masthead('事务平台未能完成载入','脚本、样式表或本机服务连接中断')}${stateBlock('页面未能正常载入',friendlyError(err),'<button type="button" class="primary" data-local="reload">重新载入</button>',true)}</div>`;
 }

 async function render(){
  if(bootFailed)return;
  if(typeof document!=='undefined'&&document.readyState==='complete'&&hasBrokenStylesheet()){
   renderBootFailure(Error('页面样式表未能完整加载，请重新载入页面。'));
   return;
  }
  if(typeof BusinessWorkbench!=='undefined')BusinessWorkbench.leave();
  const serial=++state.sequence;
  const [path,query='']=location.hash.slice(1).split('?'),parts=(path||'home').split('/'),route=parts[0];
  const prevRoute=state.activeRoute;
  state.activeRoute=route;
  syncRouteChrome(route,parts);
  const isAsyncRoute=!['home','guide','updates','teaching'].includes(route);
  if(isAsyncRoute&&prevRoute&&prevRoute!==route&&$('main')){
   $('main').innerHTML=loadingPageMarkup(route,parts);
  }
  try{
   let html;
   if(route==='home')html=home();
   else if(route==='guide')html=helpMarkup();
   else if(Object.hasOwn(labels,route)&&!(route==='faculty'&&parts[1]))html=await directory(route);
   else if(route==='faculty'&&parts[1])html=await profile(decodeURIComponent(parts[1]));
   else if(route==='record'&&labels[parts[1]]&&parts[2])html=await record(parts[1],decodeURIComponent(parts[2]));
   else if(route==='catalog')html=parts[1]?await IntegratedViews.browse(parts[1],parts[2]?decodeURIComponent(parts[2]):null):await IntegratedViews.overview();
   else if(route==='data'||route==='source')html=loadingPageMarkup(route,parts);
   else if(route==='search')html=await search(new URLSearchParams(query).get('q')||'');
   else if(['business','report','summary','assessment','forms','tasks','capabilities'].includes(route))html=loadingPageMarkup(route,parts);
   else if(route==='resume')html=await resume(parts[1]?decodeURIComponent(parts[1]):null);
   else if(route==='updates')html=update();
   else if(route==='selection')html=await directory('experts');
   else if(route==='teaching')html=`<div class="page-width inner-page">${breadcrumb([['首页','#home'],['教学安排']])}${masthead('教学安排','学期排课与教室资源说明')}<p class="notice-block">教师档案中的教学与课程信息，与每学期的排课资料分别维护。现有成果库包含部分课程获奖记录，但没有完整授课清单、学期课程计划、教师可用时段与教室资料，暂不能生成实际课表。</p><a class="secondary" href="#home">返回首页</a></div>`;
   else html=`<div class="page-width inner-page">${breadcrumb([['首页','#home'],['页面不存在']])}${masthead('页面不存在','请求的地址不存在或已变更。')}${stateBlock('未找到该页面','请检查链接地址，或返回平台首页重新选择入口。','<a class="secondary" href="#home">返回首页</a>')}</div>`;
   if(bootFailed||serial!==state.sequence)return;
   if(typeof document!=='undefined'&&document.readyState==='complete'&&hasBrokenStylesheet()){
    renderBootFailure(Error('页面样式表未能完整加载，请重新载入页面。'));
    return;
   }
   $('main').innerHTML=html;
   if(route==='source'&&['experts','benchmarks','benchmark_articles'].includes(parts[1])){
    html=await IntegratedViews.directory(parts[1]);
    if(bootFailed||serial!==state.sequence)return;
    $('main').innerHTML=html;
   }else if(route==='data'||route==='source'){
    if(typeof DataMaintenance==='undefined'||typeof DataMaintenance.mount!=='function')throw Error('数据维护组件未能加载');
    await DataMaintenance.mount(route==='source'?parts[1]:null);
    if(bootFailed||serial!==state.sequence)return;
   }
   if(['business','report','summary','assessment','forms','tasks','capabilities'].includes(route)){
    if(typeof BusinessWorkbench==='undefined'||typeof BusinessWorkbench.mount!=='function')throw Error('业务工作台组件未能加载');
    await BusinessWorkbench.mount(route==='business'?parts:['business'],route==='business'?'':route);
    if(bootFailed||serial!==state.sequence)return;
   }
   syncRouteChrome(route,parts);
  }catch(e){
   if(!bootFailed&&serial===state.sequence){
    const errTitle=resolvePageTitle(route,parts)||routeTitles[route]||'资料读取';
    $('main').innerHTML=`<div class="page-width inner-page">${breadcrumb([['首页','#home'],[errTitle]])}${masthead(esc(errTitle),'读取本机数据时遇到问题')}${stateBlock('资料读取失败',friendlyError(e),'<button type="button" class="primary" data-local="reload">重新载入</button><button type="button" class="secondary" data-local="refresh">重试</button><a class="secondary" href="#home">返回首页</a>',true)}</div>`;
   }
  }
 }

 async function refresh(){if(bootFailed)return;state.catalog=await api('catalog');if(bootFailed)return;await render();}
 function download(text,name){const a=document.createElement('a'),u=URL.createObjectURL(new Blob(['\ufeff'+text],{type:'text/plain;charset=utf-8'}));a.href=u;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(u),1000);}

 function handleCardClick(e){
  if(e?.defaultPrevented||(e?.button!=null&&e.button!==0)||e?.metaKey||e?.ctrlKey||e?.shiftKey||e?.altKey)return false;
  if(e?.target?.closest?.('a, button, input, select, textarea, summary, details, [data-no-card-nav]'))return false;
  const card=e?.target?.closest?.('.editorial-card, .compact-row, .biz-capability');
  const primaryLink=card?.querySelector?.('a.card-stretch-link');
  const href=primaryLink?.getAttribute?.('href')||primaryLink?.href||'';
  if(!href)return false;
  const selected=typeof window!=='undefined'&&typeof window.getSelection==='function'?String(window.getSelection()?.toString()??'').trim():'';
  if(selected)return false;
  if(href.startsWith('#'))location.hash=href.slice(1);
  else location.href=href;
  return true;
 }

 async function boot(){
  document.addEventListener?.('click',e=>{
   if(e.target?.closest?.('[data-local="reload"]'))location.reload?.();
  });
  if(typeof window!=='undefined'&&typeof window.addEventListener==='function'){
   window.addEventListener('error',e=>{
    const t=e?.target;
    if(t&&String(t.tagName||'').toUpperCase()==='LINK'&&t.rel==='stylesheet'){
     renderBootFailure(Error('页面样式表加载失败，请重新载入页面。'));
    }
   },true);
   window.addEventListener('load',()=>{
    if(hasBrokenStylesheet()){
     renderBootFailure(Error('页面样式表未能完整加载，请重新载入页面。'));
    }
   });
  }
  try{
   if(typeof IntegratedViews==='undefined'||typeof IntegratedViews.bind!=='function'){
    throw Error('核心视图组件未能加载，请重新载入页面。');
   }
   IntegratedViews.bind();
   const header=document.querySelector?.('.site-header');
   if(header&&typeof ResizeObserver==='function'){const measure=()=>document.documentElement.style.setProperty('--header-height',header.getBoundingClientRect().height+'px');measure();new ResizeObserver(measure).observe(header);}
   const dbSummary=document.querySelector?.('[data-nav="database"]');
   if(dbSummary)dbSummary.innerHTML=`<span>资料库</span>${icons.navChevron}`;
   const bizSummary=document.querySelector?.('[data-nav="business"]');
   if(bizSummary)bizSummary.innerHTML=`<span>业务办理</span>${icons.navChevron}`;
   const dbPopover=dbSummary?.parentElement?.querySelector?.('.nav-popover');
   if(dbPopover)dbPopover.innerHTML=`<a href="#faculty">${labels.faculty}</a><a href="#alumni">${labels.alumni}</a><a href="#experts">${labels.experts}</a><a href="#benchmarks">${labels.benchmarks}</a><a href="#works">${labels.works}</a>`;
   const bizPopover=bizSummary?.parentElement?.querySelector?.('.nav-popover');
   if(bizPopover)bizPopover.innerHTML='<a href="#business">新建材料任务</a><a href="#summary">成果汇总</a><a href="#forms">模板填报</a><a href="#report">报告写作</a><a href="#tasks">任务记录</a><a href="#capabilities">功能与连接状态</a>';
   const guideNav=document.querySelector?.('.primary-nav [data-nav="guide"]');
   if(guideNav)guideNav.textContent='使用指南';
   const accountBtn=document.querySelector?.('.account-label');
   if(accountBtn){accountBtn.setAttribute?.('aria-label','连接设置');accountBtn.innerHTML=`${icons.settings}<span class="account-label-text">连接设置</span>`;}
   const closeDlgBtn=document.querySelector?.('.close-dialog');
   if(closeDlgBtn)closeDlgBtn.innerHTML=icons.close;
   const teachNav=document.querySelector?.('[data-nav="teaching"]');
   if(teachNav)teachNav.hidden=true;
   const footer=document.querySelector?.('.site-footer');
   if(footer)footer.innerHTML='<span>北京大学社会学系综合事务平台</span><a class="text-link footer-help-link" href="#guide">使用指南</a>';

   document.addEventListener('keydown',e=>{
    if(e.key==='Escape'){
     const openMenus=[...(document.querySelectorAll?.('.nav-menu[open]')||[])];
     if(openMenus.length){
      e.preventDefault?.();
      openMenus.forEach(m=>{m.open=false;});
      openMenus[0].querySelector?.('summary')?.focus?.();
     }
    }
   });

   document.addEventListener('input',e=>{
    if(e.target?.name==='page'&&e.target?.closest?.('.pager-jump')){
     e.target.removeAttribute?.('aria-invalid');
     const errEl=e.target.closest('.pager-jump')?.querySelector?.('.pager-jump-error');
     if(errEl){errEl.textContent='';errEl.hidden=true;}
    }
   });

   document.addEventListener('submit',async e=>{
    if(e.target.id==='local-global-search'){
     e.preventDefault();
     location.hash='search?q='+encodeURIComponent(new FormData(e.target).get('query'));
    }else if(e.target.id==='local-directory-search'){
     e.preventDefault();
     const f=e.target,db=f.dataset.db,v=new FormData(f),nextQ=String(v.get('query')??''),nextCat=v.get('category')||'';
     if(nextQ!==(state.queries[db]||''))delete (state.matches??={})[db];
     state.queries[db]=nextQ;
     state.categories[db]=nextCat;
     if(db==='works'&&nextCat!=='科研项目')(state.roles??={}).works='';
     if(v.get('sort')!==null)(state.sorts??={})[db]=v.get('sort');
     state.pages[db]=1;
     await render();
     restoreFocus('#local-directory-search input[name="query"]');
    }else if(e.target.classList?.contains?.('pager-jump')){
     e.preventDefault();
     const f=e.target,mode=f.dataset.pagerMode||'local',target=f.dataset.target,max=Math.max(1,Number(f.dataset.max)||1);
     const rawStr=String(new FormData(f).get('page')??'').trim();
     const inputEl=f.querySelector?.('input[name="page"]'),errEl=f.querySelector?.('.pager-jump-error');
     const parsed=/^\d+$/.test(rawStr)?Number(rawStr):NaN;
     if(!Number.isFinite(parsed)||parsed<1||parsed>max){
      inputEl?.setAttribute?.('aria-invalid','true');
      if(errEl){errEl.innerHTML=`${icons.alert}<span>请输入 1–${max} 之间的页码</span>`;errEl.hidden=false;}
      inputEl?.focus?.();
      return;
     }
     inputEl?.removeAttribute?.('aria-invalid');
     if(errEl){errEl.innerHTML='';errEl.hidden=true;}
     const key=mode==='integrated'?'core_'+target:target;
     state.pages[key]=Math.trunc(parsed);
     await render();
     window.scrollTo?.(0,0);
     restoreFocus('.pager-jump input[name="page"], .pager-num[aria-current="page"]');
    }
   });

   document.addEventListener('change',async e=>{
    if(e.target.dataset?.mobileFilter){
     const db=e.target.dataset.db,kind=e.target.dataset.mobileFilter;
     const f=$('local-directory-search');
     const qi=f?.dataset?.db===db?f.querySelector?.('input[name="query"]'):null;
     if(qi&&typeof qi.value==='string'){
      if(qi.value!==(state.queries[db]||''))delete (state.matches??={})[db];
      state.queries[db]=qi.value;
     }
     if(kind==='category'){
      state.categories[db]=e.target.value||'';
      if(db==='works'&&state.categories.works!=='科研项目')(state.roles??={}).works='';
     }else if(kind==='sort'){
      (state.sorts??={})[db]=e.target.value||'';
     }
     (state.filterOpen??={})[db]=false;
     state.pages[db]=1;
     await render();
     restoreFocus('.mobile-filter-toggle, #local-directory-search input[name="query"]');
     return;
    }
    const f=e.target.closest?.('#local-directory-search');
    if(!f||(e.target.name!=='sort'&&e.target.name!=='category'))return;
    const selName=e.target.name;
    const db=f.dataset.db,v=new FormData(f),nextQ=String(v.get('query')??''),nextCat=v.get('category')||'';
    if(nextQ!==(state.queries[db]||''))delete (state.matches??={})[db];
    state.queries[db]=nextQ;
    state.categories[db]=nextCat;
    if(db==='works'&&nextCat!=='科研项目')(state.roles??={}).works='';
    if(v.get('sort')!==null)(state.sorts??={})[db]=v.get('sort');
    state.pages[db]=1;
    await render();
    restoreFocus(`#local-directory-search select[name="${selName}"]`);
   });

   document.addEventListener('click',async e=>{
    const clickedMenu=e.target.closest?.('.nav-menu');
    document.querySelectorAll?.('.nav-menu[open]')?.forEach?.(d=>{if(d!==clickedMenu)d.open=false;});
    if(handleCardClick(e))return;
    const b=e.target.closest?.('[data-local],[data-action]');
    if(!b)return;
    const kind=b.dataset.local||b.dataset.action;
    if(kind==='reload')return;
    try{
     switch(kind){
      case'close':$('dialog').close();break;
      case'refresh':await refresh();restoreFocus('[data-local="refresh"], #main h1');break;
      case'retry-search':{
       const db=b.dataset.db,q=b.dataset.query||'';
       if(!db||!q){await render();break;}
       b.disabled=true;b.setAttribute?.('aria-busy','true');b.textContent='正在重试…';
       try{
        const data=await api('records',{database:db,query:q,page_size:6});
        const sec=$(`search-group-${db}`);
        const lbl=labels[db]||meta(db)?.label||db;
        const anchorBtn=document.querySelector?.(`.search-anchor-btn[data-target="search-group-${db}"]`);
        if(anchorBtn){
         anchorBtn.classList?.remove?.('is-error');
         anchorBtn.innerHTML=`<span>${esc(lbl)}</span><strong>${fmtNum(data.total||0)}</strong>`;
        }
        const totalEl=$('search-total-hits');
        if(totalEl&&typeof document.querySelectorAll==='function'){
         const sum=[...(document.querySelectorAll('.search-anchor-btn strong')||[])].reduce((acc,el)=>acc+(Number(String(el.textContent||'').replace(/,/g,''))||0),0);
         totalEl.textContent=fmtNum(sum);
        }
        if(sec){
         if(!data.total){
          sec.innerHTML=`${searchGroupHeader(db,data,q)}<p class="search-zero-summary">未命中记录。</p>`;
         }else{
          const previewRows=(data.records||[]).slice(0,6);
          sec.innerHTML=`${searchGroupHeader(db,data,q)}<div class="compact-list">${previewRows.map(r=>searchCompactRow(db,r)).join('')}</div>`;
         }
         restoreFocus(sec.querySelector?.('h2')||sec);
        }else{
         await render();
         restoreFocus(`#search-group-${db} h2`);
        }
       }catch(err){
        b.disabled=false;b.removeAttribute?.('aria-busy');b.textContent='重试';
        const errSpan=b.closest?.('.search-group-error')?.querySelector?.('span');
        if(errSpan)errSpan.textContent=`该资料库暂时无法读取：${friendlyError(err)}`;
        restoreFocus(b);
       }
       break;
      }
      case'search-jump':{const target=$(b.dataset.target);smoothScroll(target,'start');restoreFocus(target?.querySelector?.('h2')||target);break;}
      case'toggle-filters':{
       const db=b.dataset.db,drawer=$('directory-filter-drawer');
       const next=!Boolean(state.filterOpen?.[db]);
       (state.filterOpen??={})[db]=next;
       b.setAttribute?.('aria-expanded',String(next));
       drawer?.classList?.toggle?.('is-open',next);
       break;
      }
      case'toggle-faculty-works':{
       const secId=b.dataset.section,total=b.dataset.total;
       const expanded=b.getAttribute?.('aria-expanded')==='true';
       const next=!expanded;
       document.querySelectorAll?.(`[data-extra-work="${secId}"]`)?.forEach?.(el=>{el.hidden=!next;});
       b.setAttribute?.('aria-expanded',String(next));
       b.textContent=next?'收起至前 5 条':`展开全部 ${fmtNum(total)} 条`;
       if(!next){
        const sec=$(secId),h2=sec?.querySelector?.('h2')||sec;
        smoothScroll(sec||h2,'start');
        restoreFocus(h2);
       }
       break;
      }
      case'page':{
       state.pages[b.dataset.db]=Number(b.dataset.page);
       await render();
       window.scrollTo?.(0,0);
       restoreFocus('.pager-num[aria-current="page"], .pager-main-row button:not([disabled])');
       break;
      }
      case'match-scope':{
       const db=b.dataset.db,m=b.dataset.match||'all';
       const f=$('local-directory-search'),qi=f?.dataset?.db===db?f.querySelector?.('input[name="query"]'):null;
       if(qi&&typeof qi.value==='string')state.queries[db]=qi.value;
       (state.matches??={})[db]=m;
       (state.filterOpen??={})[db]=false;
       state.pages[db]=1;
       await render();
       restoreFocus(`[data-local="match-scope"][data-match="${m}"]`,'.mobile-filter-toggle, #local-directory-search input[name="query"]');
       break;
      }
      case'project-role':{
       const db=b.dataset.db,role=b.dataset.role||'all';
       const f=$('local-directory-search'),qi=f?.dataset?.db===db?f.querySelector?.('input[name="query"]'):null;
       if(qi&&typeof qi.value==='string')state.queries[db]=qi.value;
       (state.roles??={})[db]=role;
       (state.filterOpen??={})[db]=false;
       state.pages[db]=1;
       await render();
       restoreFocus(`[data-local="project-role"][data-role="${role}"]`,'.mobile-filter-toggle, #local-directory-search input[name="query"]');
       break;
      }
      case'reset-filters':{
       const db=b.dataset.db;
       state.queries[db]='';state.categories[db]='';
       if(state.roles)state.roles[db]='';
       if(state.connections)state.connections[db]='';
       if(state.matches)delete state.matches[db];
       if(state.filterOpen)state.filterOpen[db]=false;
       state.pages[db]=1;
       await render();
       restoreFocus('#local-directory-search input[name="query"]');
       break;
      }
      case'search-more':state.queries[b.dataset.db]=b.dataset.query;state.categories[b.dataset.db]='';if(b.dataset.db==='works')(state.roles??={}).works='';if(b.dataset.db==='experts')(state.connections??={}).experts='';(state.matches??={})[b.dataset.db]=b.dataset.match||'all';state.pages[b.dataset.db]=1;location.hash=b.dataset.db;break;
      case'teacher-section':{const sec=$(b.dataset.target);smoothScroll(sec,'start');restoreFocus(sec?.querySelector?.('h2')||sec);break;}
      case'teacher-works':state.queries.works=b.dataset.name;state.categories.works='';(state.roles??={}).works='';(state.matches??={}).works='owner';state.pages.works=1;location.hash='works';break;
      case'export-resume':download($('local-resume').value,state.resume.title+'.txt');break;
      case'help':location.hash='guide';break;
      case'settings':await InternalAssistant.showSettings();break;
      case'notifications':location.hash='tasks';break;
     }
    }catch(err){modal('读取提示','<p>'+esc(friendlyError(err))+'</p>');}
   });
   window.addEventListener('hashchange',()=>{render();window.scrollTo?.(0,0);});
   await refresh();
  }catch(err){
   renderBootFailure(err);
  }
 }
 return {boot,api,state,esc,icons,summaryHtml,selectWrap,shortOptionLabel,breadcrumb,masthead,stateBlock, prefersReducedMotion,friendlyError,smoothScroll,restoreFocus,labels,unitOf,fieldState,displayValues,pager,staticSortNote,statusBarMarkup,activeFilterCount,directoryToolbar,render,renderBootFailure,handleCardClick,home,entry,directory,searchGroupHeader,search,record,cleanWorkValues,resolveWorkDate,resolveProjectRole,projectRoleBadge,helpMarkup,workItem,alumniFields,alumniResearchTags,alumniEntry,alumniDirectoryMarkup,alumniProfileMarkup,facultyGroups,facultyFacets,facultyProfileMarkup,facultyResumeText};
})();
LocalDataPlatform.boot();
