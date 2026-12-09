'use strict';
/* Departmental archive & administrative workbench UI. */
const LocalDataPlatform=(()=>{
 const $=id=>document.getElementById(id),esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
 const fieldState=v=>{const t=String(v??'').trim();return !t?'unrecorded':/^(?:未找到|未查到|未检索到|暂未找到|暂未查到)(?:[（(][^\n()（）]{0,180}[）)])?[。.]?$/.test(t)?'searched_unconfirmed':/^(?:待核|待核实|待补充|待更新|个人依据待核|制度推定或个人依据待核|尚未登记|未登记|未提供|未注明|暂无资料|暂无信息)[。.]?$/.test(t)?'pending':'recorded';};
 const displayValues=v=>Object.fromEntries(Object.entries(v).map(([k,x])=>[k,fieldState(x)==='recorded'?x:'']));
 const labels={faculty:'系内教师数据库',alumni:'系友数据库',experts:'外审专家数据库',works:'学术成果',benchmarks:'海外对标学者',benchmark_articles:'海外对标学者 · 发表记录'};
 const routeTitles={...labels,guide:'使用指南',catalog:'全部资料目录',search:'全局检索',business:'新建材料任务',forms:'模板填报',summary:'成果汇总',report:'报告写作',assessment:'学科评估',tasks:'任务记录',capabilities:'功能与连接状态',data:'数据维护与审核',source:'数据源维护',updates:'数据源与版本',resume:'个人履历整理',selection:'外审专家数据库',teaching:'教学安排'};
 const state={catalog:null,queries:{},pages:{},categories:{},sorts:{},matches:{},roles:{},connections:{},sequence:0,resume:null};
 async function api(path,args={}){const r=await fetch('/api/local/'+path+'?'+new URLSearchParams(args),{cache:'no-store',credentials:'same-origin'});const d=await r.json();if(!r.ok)throw Error(d.error||'资料读取失败');return d;}
 const meta=db=>state.catalog.databases.find(d=>d.id===db);
 const heading=(title,actions='')=>`<div class="page-heading"><h1>${esc(title)}</h1>${actions}</div>`;
 const link=(db,id)=>db==='faculty'?'#faculty/'+encodeURIComponent(id):'#record/'+db+'/'+encodeURIComponent(id);
 const title=(db,r)=>r.values[db==='faculty'?'教师':db==='works'?'题名/项目/任职机构':db==='benchmark_articles'?'成果名称':'姓名']||'未登记标题';
 function fields(values,skip=[]){return Object.entries(values).filter(([k])=>!skip.includes(k)).map(([k,v])=>`<p class="source-field"><strong>${esc(k)}：</strong>${esc(v||'未提供')}</p>`).join('');}
 function source(db,row){const d=meta(db);return `<p class="secondary-note">来源：${esc(d.file)} · ${esc(row?row._sheet:d.sheet)}。</p>${row?Object.entries(row.values).filter(([,v])=>['searched_unconfirmed','pending'].includes(fieldState(v))).map(([k,v])=>`<p class="secondary-note">原库检索备注 · ${esc(k)}：${esc(v)}</p>`).join(''):''}`;}

 const searchIcon='<span class="editorial-search-icon" aria-hidden="true"><svg viewBox="0 0 24 24"><circle cx="10.5" cy="10.5" r="6.5"/><path d="m15.5 15.5 5 5"/></svg></span>';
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
  return `<div class="project-role-bar" role="group" aria-label="科研项目承担角色">${tabs.map(([role,label,cnt])=>`<button type="button" class="project-role-tab${active===role?' is-active':''}" aria-pressed="${active===role}" data-local="project-role" data-db="works" data-role="${esc(role)}">${esc(label)} (${fmtNum(cnt)})</button>`).join('')}</div>`;
 }

 function sortSelect(db,d){
  if(!Array.isArray(d?.sort_options)||!d.sort_options.length)return '';
  const active=d.sort||state.sorts?.[db]||d.sort_options[0].id;
  return `<select name="sort" aria-label="排序方式">${d.sort_options.map(o=>`<option value="${esc(o.id)}" ${active===o.id?'selected':''}>${esc(o.label)}</option>`).join('')}</select>`;
 }
 function currentSortLabel(db,d){
  if(!Array.isArray(d?.sort_options)||!d.sort_options.length)return '';
  const active=d.sort||state.sorts?.[db]||d.sort_options[0].id;
  return (d.sort_options.find(o=>o.id===active)||d.sort_options[0])?.label||'';
 }
 function matchScopeBar(db,d){
  if(!String(state.queries?.[db]||'').trim()||!d?.match_counts||typeof d.match_counts!=='object')return '';
  const active=d.match||state.matches?.[db]||'all',mc=d.match_counts;
  return `<div class="match-scope-bar" role="group" aria-label="成果归属范围"><button type="button" class="match-scope-tab${active==='all'?' is-active':''}" aria-pressed="${active==='all'}" data-local="match-scope" data-db="${esc(db)}" data-match="all">全部相关 (${fmtNum(mc.all)})</button><button type="button" class="match-scope-tab${active==='owner'?' is-active':''}" aria-pressed="${active==='owner'}" data-local="match-scope" data-db="${esc(db)}" data-match="owner">本人名下成果 (${fmtNum(mc.owner)})</button><button type="button" class="match-scope-tab${active==='mention'?' is-active':''}" aria-pressed="${active==='mention'}" data-local="match-scope" data-db="${esc(db)}" data-match="mention">其他记录提及 (${fmtNum(mc.mention)})</button></div>`;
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
  const rest=showEmpty&&unrec.length?`<details class="record-empty-fields"><summary>未登记或待核原始列（${unrec.length} 项）</summary>${fields(Object.fromEntries(unrec))}</details>`:'';
  return dl+rest;
 }

 const alumniFields={education:['北大就读经历','各学历毕业年份','导师'],career:['职业','任职单位','职称职务'],research:['专业领域'],activity:['社会兼职','人才头衔','与北大交流']};
 const TAG_UNRECORDED=new Set(['','未提供','待核','待核实','待补充','待更新','未找到','未查到','无','暂无','暂无资料','暂无信息','尚未登记','未登记','个人依据待核','制度推定或个人依据待核']);
 function alumniResearchTags(r,v){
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
   if(out.length>=3)break;
  }
  return out;
 }
 function alumniEntry(r){
  const v=displayValues(r.values),who=v['姓名']||'姓名未登记',tags=alumniResearchTags(r,v),mBadge=matchBadge(r);
  const researchMarkup=tags.length?`<div class="research-tag-group alumni-research-tags" aria-label="研究领域"><span class="research-tag-label">研究领域</span><div class="research-tags">${tags.map(t=>`<span class="research-tag">${esc(t)}</span>`).join('')}</div></div>`:'';
  const headRight=mBadge?`<span class="card-badges">${mBadge}<a class="alumni-entry-arrow" href="${link('alumni',r._id)}" aria-label="查看${esc(who)}的系友档案">↗</a></span>`:`<a class="alumni-entry-arrow" href="${link('alumni',r._id)}" aria-label="查看${esc(who)}的系友档案">↗</a>`;
  return `<article class="alumni-entry editorial-card"><div class="editorial-card-body"><div class="alumni-entry-heading"><h2><a href="${link('alumni',r._id)}">${esc(who)}</a></h2>${headRight}</div><p class="alumni-affiliation">${esc(v['任职单位']||'任职单位尚未登记')}</p>${v['职称职务']?`<p class="alumni-position">${esc(v['职称职务'])}</p>`:''}</div><div class="editorial-card-foot"><div class="alumni-entry-education"><span>北大就读</span><p>${esc(v['北大就读经历']||'就读经历尚未登记')}</p></div>${researchMarkup}</div></article>`;
 }
 function alumniDirectoryMarkup(d){
  const sortLabel=currentSortLabel('alumni',d),hasFilter=Boolean(state.queries.alumni||state.categories.alumni);
  return `<div class="alumni-page page-width inner-page"><p class="breadcrumb alumni-breadcrumb"><a href="#home">首页</a><span>/</span><span>系友资料库</span></p><header class="alumni-page-title"><div><h1>系友资料库</h1><p class="alumni-lead">${directorySubtitles.alumni}</p></div><p class="alumni-total">当前收录 <strong>${fmtNum(meta('alumni').count)}</strong> 条</p></header><form id="local-directory-search" data-db="alumni" class="alumni-search editorial-search-bar">${searchIcon}<input name="query" aria-label="资料关键词" value="${esc(state.queries.alumni||'')}" placeholder="姓名、就读经历、任职单位或专业领域"><select name="category" aria-label="职业类别"><option value="">全部职业</option>${d.categories.map(x=>`<option ${state.categories.alumni===x?'selected':''}>${esc(x)}</option>`).join('')}</select>${sortSelect('alumni',d)}<button class="primary">检索</button></form><div class="alumni-results-note directory-status-bar"><p>${hasFilter?'筛选结果':'系友名录'} · 共 ${fmtNum(d.total)} 条记录${hasFilter?' <button type="button" class="text-link directory-reset-btn" data-local="reset-filters" data-db="alumni">重置筛选</button>':''}</p><span>${sortLabel?esc(sortLabel)+' · ':''}第 ${d.page} / ${d.pages} 页</span></div><div class="alumni-directory editorial-card-grid">${d.records.map(alumniEntry).join('')||'<p class="empty-state">没有符合条件的系友资料，请调整关键词。</p>'}</div><div class="alumni-pagination editorial-pagination">${pager(d,'alumni')}</div><details class="alumni-source"><summary>资料来源</summary>${source('alumni')}</details></div>`;
 }
 function alumniPassage(v,keys){const present=keys.filter(k=>v[k]);return present.length?present.map(k=>`<div class="alumni-passage"><h3>${esc(k)}</h3><p>${esc(v[k])}</p></div>`).join(''):'<p class="alumni-unavailable">原始资料尚未登记。</p>';}
 function alumniEducation(v){
  const order=['专科','本科','学士','硕士','博士','博士后'];
  function labeled(text){if(!String(text||'').trim())return {};const values={};for(const piece of String(text).split(/[；;\n]+/).map(x=>x.trim()).filter(Boolean)){const match=piece.match(/^([^：:]+)[：:]\s*(.+)$/);if(!match||!order.includes(match[1].trim())||Object.hasOwn(values,match[1].trim()))return null;values[match[1].trim()]=match[2].trim();}return values;}
  const years=labeled(v['各学历毕业年份']),mentors=labeled(v['导师']);
  if(years===null&&mentors===null)return alumniPassage(v,alumniFields.education);
  const degrees=order.filter(x=>Object.hasOwn(years||{},x)||Object.hasOwn(mentors||{},x));
  if(!degrees.length)return alumniPassage(v,alumniFields.education);
  const overview=v['北大就读经历']?`<p class="alumni-education-overview">${esc(v['北大就读经历'])}</p>`:'';
  const fallback=[...(years===null?['各学历毕业年份']:[]),...(mentors===null?['导师']:[])];
  return overview+`<ol class="alumni-education-records">${degrees.map(degree=>{const year=years?.[degree];return `<li><h3>${esc(degree)}${year?`<span>${/^\d{4}$/.test(year)?esc(year)+'年毕业':'毕业年份：'+esc(year)}</span>`:''}</h3>${mentors?.[degree]?`<p><span>导师</span>${esc(mentors[degree])}</p>`:''}</li>`;}).join('')}</ol>`+(fallback.length?alumniPassage(v,fallback):'');
 }
 function alumniProfileMarkup(r){
  const v=displayValues(r.values),alumniMeta=meta('alumni');
  return `<div class="alumni-page alumni-profile page-width inner-page"><p class="breadcrumb alumni-breadcrumb"><a href="#home">首页</a><span>/</span><a href="#alumni">系友资料库</a><span>/</span><span>个人档案</span></p><header class="alumni-profile-title"><div><h1>${esc(v['姓名'])}</h1><p class="alumni-profile-affiliation">${esc(v['任职单位']||'任职单位尚未登记')}</p>${v['职称职务']?`<p class="alumni-profile-position">${esc(v['职称职务'])}</p>`:''}</div><a class="secondary alumni-back" href="#alumni">返回系友名录</a></header><div class="alumni-profile-layout"><div class="alumni-profile-body"><section class="alumni-section"><h2>北大就读经历</h2>${alumniEducation(v)}</section><section class="alumni-section"><h2>任职情况</h2>${alumniPassage(v,alumniFields.career)}</section><section class="alumni-section"><h2>学术与专业领域</h2>${alumniPassage(v,alumniFields.research)}</section><section class="alumni-section"><h2>学术服务与北大交流</h2>${alumniPassage(v,alumniFields.activity)}</section></div><aside class="alumni-profile-aside"><section class="alumni-archive-note"><h2>档案定位</h2><p>系友资料库</p><button class="secondary archive-action-btn" data-integrated="revise" data-db="alumni" data-id="${esc(r._id)}">官网核查与资料修订</button><details class="aside-source-details"><summary>来源文件与工作表</summary><p>源文件：${esc(alumniMeta?.file||'系友资料库')}</p>${r._sheet?`<p>工作表：${esc(r._sheet)}</p>`:''}</details></section></aside></div><details class="alumni-source"><summary>查看来源与原始记录说明</summary>${source('alumni',r)}</details></div>`;
 }

 const WORK_HIDDEN_FIELDS=new Set(['经费（万元）','经费口径说明','整理说明','成果标识','清洗后批准号','时间核查状态','记录编号','核对后作者或角色','核对后来源或机构']);
 function cleanWorkValues(rawValues){
  const merged={...rawValues};
  if(fieldState(rawValues?.['核对后作者或角色'])==='recorded')merged['作者/项目角色/任职职务']=rawValues['核对后作者或角色'];
  if(fieldState(rawValues?.['核对后来源或机构'])==='recorded')merged['刊物/出版社/项目来源/颁奖机构']=rawValues['核对后来源或机构'];
  return Object.fromEntries(Object.entries(merged).filter(([k])=>!WORK_HIDDEN_FIELDS.has(k)));
 }

 function entry(db,r,resume=false){
  if(db==='alumni')return alumniEntry(r);
  if(['experts','benchmarks','benchmark_articles'].includes(db))return IntegratedViews.entry(db,r);
  const href=resume?'#resume/'+encodeURIComponent(r._id):link(db,r._id);
  if(db==='faculty'){
   const v=displayValues(r.values);
   return `<article class="directory-entry editorial-card"><div class="editorial-card-body"><div class="alumni-entry-heading"><h2><a href="${href}">${esc(title(db,r))}</a></h2>${v['官网职称']?`<span class="card-badge">${esc(v['官网职称'])}</span>`:''}</div><p class="alumni-affiliation">北京大学社会学系${v['官网人员分类']?' · '+esc(v['官网人员分类']):''}</p></div><div class="editorial-card-foot card-foot-end"><a class="text-link" href="${href}">${resume?'整理此教师资料 →':'查看教师档案 →'}</a></div></article>`;
  }
  const v=displayValues(cleanWorkValues(r.values)),typeText=v['成果类型']||'',isProject=typeText==='科研项目';
  const metaLine=[v['教师'],typeText,v['年份']||v['时间原文/起止']].filter(Boolean).map(esc).join(' · ');
  const venue=v['刊物/出版社/项目来源/颁奖机构']||'',roleOrAuthor=v['作者/项目角色/任职职务']||'';
  const bodySub=(roleOrAuthor&&venue)?venue:'';
  const footLeft=roleOrAuthor||venue||v['成果形式/类别']||'';
  const mBadge=matchBadge(r),tBadge=typeText?`<span class="card-badge">${esc(typeText)}</span>`:'',pBadge=isProject?projectRoleBadge(r,v):'';
  const badgeCluster=(mBadge||tBadge||pBadge)?`<span class="card-badges">${mBadge}${tBadge}${pBadge}</span>`:'';
  return `<article class="directory-entry editorial-card editorial-card-wide"><div class="editorial-card-body"><div class="alumni-entry-heading"><h2><a href="${href}">${esc(title(db,r))}</a></h2>${badgeCluster}</div>${metaLine?`<p class="alumni-affiliation">${metaLine}</p>`:''}${bodySub?`<p class="alumni-position">${esc(bodySub)}</p>`:''}</div><div class="editorial-card-foot works-card-foot${footLeft?'':' card-foot-end'}">${footLeft?`<span class="works-foot-meta">${esc(footLeft)}</span>`:''}<a class="text-link" href="${href}">查看详情 →</a></div></article>`;
 }

 function pager(d,db){return `<div class="search-controls pager-controls"><button class="secondary" data-local="page" data-db="${db}" data-page="${d.page-1}" ${d.page<=1?'disabled':''}>上一页</button><span>第 ${d.page} / ${d.pages} 页 · 共 ${fmtNum(d.total)} 条记录</span><button class="secondary" data-local="page" data-db="${db}" data-page="${d.page+1}" ${d.page>=d.pages?'disabled':''}>下一页</button></div>`;}

 function home(){
  const fmt=n=>Number(n||0).toLocaleString('en-US');
  const bmArtMeta=meta('benchmark_articles');
  const bmDesc=bmArtMeta?.available&&Number(bmArtMeta.count)>0?`任职、长聘依据与 ${fmt(bmArtMeta.count)} 篇发表`:'任职与长聘依据';
  const collections=[['faculty','教师资料','任职与教学科研资料','条'],['alumni','系友资料','就读、任职与专业领域','条'],['experts','外审专家','领域、任职与资料依据','条'],['benchmarks','海外对标学者',bmDesc,'人'],['works','教师成果','发表、项目、获奖与任职','条']].filter(([id])=>meta(id)?.available);
  const allArchiveIds=['faculty','alumni','experts','benchmarks','works','benchmark_articles'];
  const totalRecords=allArchiveIds.filter(id=>meta(id)?.available).reduce((sum,id)=>sum+(Number(meta(id)?.count)||0),0);
  const facultyMeta=meta('faculty');
  const workflows=[['forms','按模板填报','上传院系通知或空白表格，按原格式回填'],['summary','成果汇总','一键导出近五年成果清单与年度科研统计表'],['report','报告写作','结合系内资料与学术成果起草文字报告'],['tasks','任务记录','查看在办草稿、下载文档与历史存档']];
  return `<div class="page-width local-home">
  <header class="local-home-heading">
   <div class="home-masthead-title">
    <p class="home-eyebrow">北京大学社会学系 · 综合事务平台</p>
    <h1>办事大厅</h1>
   </div>
   <div class="home-ledger" aria-label="平台资料概况">
    <div class="home-ledger-item"><span class="home-ledger-label">已连资料库</span><strong class="home-ledger-value">${fmt(collections.length)}<small>项</small></strong></div>
    <div class="home-ledger-item"><span class="home-ledger-label">收录档案与成果</span><strong class="home-ledger-value">${fmt(totalRecords)}<small>条</small></strong></div>
    ${facultyMeta?.available?`<div class="home-ledger-item"><span class="home-ledger-label">系内教师</span><strong class="home-ledger-value">${fmt(facultyMeta.count)}<small>人</small></strong></div>`:''}
   </div>
  </header>
  <div class="home-tracks home-tracks-vertical">
   <section class="home-track home-track-archive" aria-labelledby="home-archive-title">
    <div class="home-track-head">
     <div class="home-track-title"><span class="home-track-index" aria-hidden="true">01</span><h2 id="home-archive-title">资料查询</h2></div>
    </div>
    <form id="local-global-search" class="home-search-form" role="search">
     <span class="home-search-icon" aria-hidden="true"><svg viewBox="0 0 24 24"><circle cx="10.5" cy="10.5" r="6.5"/><path d="m15.5 15.5 5 5"/></svg></span>
     <input name="query" aria-label="检索平台资料" placeholder="姓名、单位、研究领域或成果题名" required>
     <button type="submit" class="home-search-btn">检索</button>
    </form>
    <nav class="local-home-links" aria-label="资料分类">${collections.length?collections.map(([id,label,description,unit])=>`<a class="home-collection-card" href="#${id}"><div class="home-collection-main"><strong>${label}</strong><span class="home-collection-desc">${description}</span></div><div class="home-collection-meta"><small class="home-collection-count">${fmt(meta(id).count)}<em class="home-collection-unit">${unit}</em></small><span class="home-action-arrow" aria-hidden="true">→</span></div></a>`).join(''):'<p class="empty-state">尚未检测到可用资料库。</p>'}</nav>
   </section>
   <section class="home-track home-track-business" aria-labelledby="home-business-title">
    <div class="home-track-head">
     <div class="home-track-title"><span class="home-track-index" aria-hidden="true">02</span><h2 id="home-business-title">办理材料任务</h2></div>
     <span class="home-track-tag">核对后可导出 Word / Excel</span>
    </div>
    <div class="home-business-panel">
     <p class="home-business-lead">支持上传院系通知或空白表格，也可直接口述要求起草；系统自动汇总系内资料，在线核对后导出。</p>
     <div class="home-business-cta">
      <a class="primary home-cta-btn" href="#business">新建材料任务<span aria-hidden="true">→</span></a>
      <span class="home-cta-note">初稿随时下载 Word 审阅 · 确认后导出正式稿与已填表格</span>
     </div>
     <div class="home-workflow-group">
      <p class="home-group-label">专项办理入口</p>
      <nav class="local-home-actions" aria-label="其他常用事务">${workflows.map(([route,label,desc])=>`<a href="#${route}"><div><strong>${label}</strong><span>${desc}</span></div><span class="home-action-arrow" aria-hidden="true">→</span></a>`).join('')}</nav>
     </div>
    </div>
   </section>
  </div>
 </div>`;
 }

 async function directory(db,resume=false){
  if(['experts','benchmarks','benchmark_articles'].includes(db)){
   if(meta(db)?.available)return IntegratedViews.directory(db);
   const pageTitle=db==='experts'?'外审专家数据库':'海外对标学者';
   const emptyMsg=db==='experts'?'当前尚未接入外审专家独立数据源。':'当前尚未挂载整合数据库，暂无法查看海外对标学者与发表记录。';
   return `<div class="page-width inner-page collection-page"><p class="breadcrumb"><a href="#home">首页</a> / <span>${esc(pageTitle)}</span></p><header class="collection-heading"><div><h1>${esc(pageTitle)}</h1></div></header><p class="empty-state">${esc(emptyMsg)}</p></div>`;
  }
  const q=state.queries[db]||'',cat=state.categories[db]||'';
  const roleParam=(db==='works'&&cat==='科研项目'&&state.roles?.[db])?{role:state.roles[db]}:{};
  const params={database:db,query:q,category:cat,page:state.pages[db]||1,...(state.sorts?.[db]?{sort:state.sorts[db]}:{}),...(q&&state.matches?.[db]?{match:state.matches[db]}:{}),...roleParam};
  const d=await api('records',params);state.pages[db]=d.page;
  if(db==='alumni')return alumniDirectoryMarkup(d);
  const isWide=db==='works',sortLabel=currentSortLabel(db,d);
  const hasFilter=Boolean(q||cat||(db==='works'&&state.roles?.works&&state.roles.works!=='all')||(state.matches?.[db]&&state.matches[db]!=='all'));
  return `<div class="page-width inner-page collection-page"><p class="breadcrumb"><a href="#home">首页</a> / ${resume?'<a href="#faculty">系内教师数据库</a> / <span>选择教师</span>':`<span>${esc(labels[db])}</span>`}</p><header class="collection-heading"><div><h1>${esc(resume?'选择教师整理履历':labels[db])}</h1><p>${esc(resume?'从已有档案字段生成纯文本履历底稿':directorySubtitles[db]||'档案资料检索')}</p></div>${meta(db)?.available?`<p class="directory-count">当前收录 <strong>${fmtNum(meta(db).count)}</strong> 条</p>`:''}</header>${!meta(db)?.available?'<p class="empty-state">当前尚未接入该数据源。</p>':`<form id="local-directory-search" data-db="${db}" class="search-controls editorial-search-bar">${searchIcon}<input name="query" aria-label="资料关键词" value="${esc(q)}" placeholder="${db==='works'?'题名、教师姓名、刊物/来源或年份':'教师姓名、职称或分类'}">${d.categories.length?`<select name="category" aria-label="${db==='works'?'成果类型':'人员分类'}"><option value="">${db==='works'?'全部成果类型':'全部人员分类'}</option>${d.categories.map(x=>`<option ${cat===x?'selected':''}>${esc(x)}</option>`).join('')}</select>`:''}${sortSelect(db,d)}<button class="primary">检索</button></form>${db==='works'?matchScopeBar(db,d)+projectRoleBar(db,d):''}<div class="directory-status-bar"><p>${q||cat?'筛选结果':'全部记录'} · 共 ${fmtNum(d.total)} 条记录${hasFilter?` <button type="button" class="text-link directory-reset-btn" data-local="reset-filters" data-db="${esc(db)}">重置筛选</button>`:''}</p><span>${sortLabel?esc(sortLabel)+' · ':''}第 ${d.page} / ${d.pages} 页</span></div><div class="editorial-card-grid${isWide?' editorial-card-stack':''}">${d.records.map(r=>entry(db,r,resume)).join('')||'<p class="empty-state">没有符合条件的记录。</p>'}</div><div class="editorial-pagination">${pager(d,db)}</div><details class="faculty-source"><summary>资料来源</summary>${source(db)}</details>`}</div>`;
 }

 async function search(query){
  const preferredOrder=['faculty','alumni','experts','benchmarks','works','benchmark_articles'];
  const availIds=state.catalog.databases.filter(d=>d.available).map(d=>d.id);
  const dbs=[...preferredOrder.filter(id=>availIds.includes(id)),...availIds.filter(id=>!preferredOrder.includes(id))];
  const raw=await Promise.all(dbs.map(database=>api('records',{database,query})));
  const paired=dbs.map((db,i)=>({db,data:raw[i]})),hitGroups=paired.filter(x=>x.data.total>0),zeroGroups=paired.filter(x=>x.data.total===0);
  const totalHits=paired.reduce((s,x)=>s+(Number(x.data.total)||0),0);
  const wideDbs=['works','benchmark_articles'];
  function groupHeader(db,d){
   const mc=wideDbs.includes(db)?d.match_counts:null;
   const bothScopes=mc&&mc.owner>0&&mc.mention>0;
   const singleScope=mc&&!bothScopes&&(mc.owner>0||mc.mention>0)?`<span class="search-match-breakdown">${mc.owner>0?`本人名下 ${fmtNum(mc.owner)} 条`:`其他记录提及 ${fmtNum(mc.mention)} 条`}</span>`:'';
   const breakdown=bothScopes?`<span class="search-match-breakdown">本人名下 ${fmtNum(mc.owner)} 条 · 其他记录提及 ${fmtNum(mc.mention)} 条</span>`:singleScope;
   const actions=bothScopes
    ?`<div class="search-group-actions"><button type="button" class="text-link search-scope-jump" data-local="search-more" data-db="${esc(db)}" data-query="${esc(query)}" data-match="owner">仅看本人名下 →</button><button type="button" class="text-link search-scope-jump" data-local="search-more" data-db="${esc(db)}" data-query="${esc(query)}" data-match="mention">查看提及记录 →</button></div>`
    :`<div class="search-group-actions"><button type="button" class="text-link" data-local="search-more" data-db="${esc(db)}" data-query="${esc(query)}" data-match="${mc&&mc.owner>0&&!mc.mention?'owner':'all'}">在此资料库继续筛选 →</button></div>`;
   return `<div class="search-group-head"><div class="search-group-title"><h2>${esc(labels[db]||meta(db)?.label||db)}<small class="search-group-count">${fmtNum(d.total)} 条匹配${d.total>d.records.length?` · 显示前 ${d.records.length} 条`:''}</small></h2>${breakdown}</div>${actions}</div>`;
  }
  return `<div class="page-width inner-page collection-page"><p class="breadcrumb"><a href="#home">首页</a> / <span>全局检索</span></p><header class="collection-heading"><div><h1>全局检索</h1><p>跨教师、系友、外审专家、海外对标学者与科研成果库联合检索，优先呈现人物档案。</p></div><p class="directory-count">共命中 <strong>${fmtNum(totalHits)}</strong> 条</p></header><form id="local-global-search" class="search-controls editorial-search-bar" role="search">${searchIcon}<input name="query" value="${esc(query)}" aria-label="检索平台资料" placeholder="姓名、单位、研究领域或成果题名" required><button class="primary">检索</button></form>${hitGroups.length?hitGroups.map(({db,data:d})=>`<section class="search-group">${groupHeader(db,d)}<div class="editorial-card-grid${wideDbs.includes(db)?' editorial-card-stack':''}">${d.records.map(r=>entry(db,r)).join('')}</div></section>`).join(''):`<p class="empty-state">已检索全部可用资料库，未找到与「${esc(query)}」匹配的记录。</p>`}${hitGroups.length&&zeroGroups.length?`<p class="search-zero-summary">未命中资料库：${zeroGroups.map(x=>esc(labels[x.db]||meta(x.db)?.label||x.db)).join('、')}（0 条匹配）。</p>`:''}</div>`;
 }

 const facultyGroups=[{id:'publications',title:'学术发表',types:['论文','著作']},{id:'projects',title:'科研项目',types:['科研项目']},{id:'awards',title:'获奖',types:['获奖']},{id:'appointments',title:'社会任职',types:['社会任职']}];
 const workYear=w=>/^\d{4}$/.test(w.values['年份']||'')?Number(w.values['年份']):null;
 function orderedWorks(rows){return rows.map((row,i)=>({row,i})).sort((a,b)=>(workYear(b.row)||0)-(workYear(a.row)||0)||a.i-b.i).map(x=>x.row);}
 function resolveWorkDate(v,type){
  const year=v['年份']||'',rawTime=v['时间原文/起止']||'';
  if(['论文','著作','序言','获奖'].includes(type))return year||rawTime;
  const hasStructuredTime=/(?:19|20)\d{2}|起点未注明|起始(?:时间)?未注明|开始(?:时间)?未注明/.test(rawTime);
  return (hasStructuredTime?rawTime:'')||year||rawTime;
 }
 function workItem(w){
  const v=displayValues(cleanWorkValues(w.values)),type=v['成果类型']||'记录',isPublication=['论文','著作','序言'].includes(type),isProject=type==='科研项目',year=v['年份']||'',rawTime=v['时间原文/起止']||'',date=resolveWorkDate(v,type),role=v['作者/项目角色/任职职务']||'',venue=v['刊物/出版社/项目来源/颁奖机构']||'',number=v['卷期页码/批准号']||'',titleText=v['题名/项目/任职机构']||'题名尚未登记';
  const pRoleBadge=isProject?projectRoleBadge(w,v):'';
  let parts=[];
  if(isPublication){if(role)parts.push(`<p class="faculty-citation-author">${esc(role)}</p>`);if(venue||number)parts.push(`<p class="faculty-citation-venue">${[venue,number].filter(Boolean).map(esc).join('，')}</p>`);if(v['成果形式/类别'])parts.push(`<p class="faculty-item-note">${esc(v['成果形式/类别'])}</p>`);}
  else {const venueLabel=isProject?'项目来源':type==='获奖'?'授奖机构':'任职机构',roleLabel=isProject?'承担角色':type==='获奖'?'获奖信息':'担任职务';if(venue&&venue!==titleText)parts.push(`<p><span>${venueLabel}</span>${esc(venue)}</p>`);if(role)parts.push(`<p><span>${roleLabel}</span>${esc(role)}</p>`);if(number)parts.push(`<p><span>${isProject?'项目编号':'相关编号'}</span>${esc(number)}</p>`);}
  if(year&&date&&date!==year)parts.push(`<p class="faculty-item-date">原表年度 ${esc(year)}</p>`);
  return `<article class="faculty-work"><div class="faculty-work-meta"><span class="faculty-work-year">${esc(date||'时间未登记')}</span><span class="faculty-work-kind">${esc(type)}</span>${pRoleBadge}</div><div class="faculty-work-main"><h4><a href="${link('works',w._id)}">${esc(titleText)}</a></h4>${parts.join('')}</div></article>`;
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
 function workGroups(works){return facultyGroups.map(group=>{const rows=works.filter(w=>group.types.includes(w.values['成果类型']));const badgeText=group.id==='projects'?projectSummaryBadge(rows):`${fmtNum(rows.length)} 条`;return `<section id="faculty-${group.id}" class="faculty-section"><div class="section-head-inline"><h2>${group.title}</h2><span class="section-count-badge">${badgeText}</span></div>${rows.length?group.types.map(type=>{const selected=orderedWorks(rows.filter(w=>w.values['成果类型']===type));return selected.length?`${group.types.length>1?`<h3 class="faculty-subheading">${type}（${fmtNum(selected.length)}）</h3>`:''}<div class="faculty-work-list">${selected.map(workItem).join('')}</div>`:''}).join(''):'<p class="faculty-empty">当前工作簿未登记相关条目。</p>'}</section>`;}).join('')+(()=>{const remaining=works.filter(w=>!facultyGroups.some(g=>g.types.includes(w.values['成果类型'])));return remaining.length?`<section class="faculty-section"><div class="section-head-inline"><h2>其他原始记录</h2><span class="section-count-badge">${fmtNum(remaining.length)} 条</span></div><div class="faculty-work-list">${remaining.map(workItem).join('')}</div></section>`:''})();}

 const facultyProfileFields={background:['个人简介','个人背景','教育背景','教育经历','工作经历','学术简历'],research:['研究方向','研究领域'],teaching:['教学情况','主讲课程','讲授课程','本科课程','研究生课程']};
 function facultyFacets(d){const v=displayValues(d.record.values);return {background:facultyProfileFields.background.filter(k=>v[k]).map(k=>({label:k,text:v[k]})),research:facultyProfileFields.research.filter(k=>v[k]).map(k=>({label:k,text:v[k]})),teaching:facultyProfileFields.teaching.filter(k=>v[k]).map(k=>({label:k,text:v[k]})),homepage:d.record.links?.['官网主页']||(/^https?:\/\//.test(v['官网主页']||'')?v['官网主页']:'')};}
 function facultyBackground(p){return `<section id="faculty-background" class="faculty-section"><h2>个人背景</h2>${p.background.map(x=>`<article class="faculty-background-item"><h3>${esc(x.label)}</h3><p>${esc(x.text)}</p></article>`).join('')}${p.research.length?`${p.background.length?'<h3 class="faculty-subheading">研究方向</h3>':''}${p.research.map(x=>`<article class="faculty-background-item"><h3>${esc(x.label)}</h3><p>${esc(x.text)}</p></article>`).join('')}`:''}</section>`;}
 function facultyTeaching(p){return `<section id="faculty-teaching" class="faculty-section"><h2>教学与课程</h2>${p.teaching.map(x=>`<article class="faculty-background-item"><h3>${esc(x.label)}</h3><p>${esc(x.text)}</p></article>`).join('')}</section>`;}
 function facultyLeadSections(d){
  const p=facultyFacets(d),hasBg=p.background.length>0||p.research.length>0,hasTeach=p.teaching.length>0;
  return `${hasBg?facultyBackground(p):''}${hasTeach?facultyTeaching(p):''}`;
 }
 function facultyHomepage(d){const url=facultyFacets(d).homepage;return url?`<a class="text-link" href="${esc(url)}" target="_blank" rel="noopener noreferrer">查看官网教师主页 ↗</a>`:'<span class="faculty-empty">暂未提供官网主页链接</span>';}
 function facultyProfileMarkup(d){
  const r=d.record,v=r.values,id=r._id,p=facultyFacets(d);
  const asideSections=[...((p.background.length||p.research.length)?[{id:'background',title:'个人背景'}]:[]),...(p.teaching.length?[{id:'teaching',title:'教学与课程'}]:[]),...facultyGroups];
  const quickNav=`<nav class="faculty-quick-nav" aria-label="成果分节导览">${facultyGroups.map(g=>{const n=d.works.filter(w=>g.types.includes(w.values['成果类型'])).length;return `<button type="button" class="faculty-quick-chip${n?'':' is-zero'}" data-local="teacher-section" data-target="faculty-${g.id}"><span>${g.title}</span><strong>${fmtNum(n)}</strong></button>`;}).join('')}</nav>`;
  return `<div class="page-width inner-page faculty-page"><p class="breadcrumb"><a href="#home">首页</a> / <a href="#faculty">系内教师</a> / <span>教师档案</span></p><section class="profile-heading faculty-heading"><div><h1>${esc(v['教师'])} <span>${esc(v['官网职称']||'职称尚未登记')}</span></h1><p>北京大学社会学系${v['官网人员分类']?' · '+esc(v['官网人员分类']):''}</p></div><a class="primary" href="#resume/${encodeURIComponent(id)}">整理个人履历</a></section><div class="profile-layout"><div class="faculty-content">${facultyLeadSections(d)}${quickNav}${workGroups(d.works)}<details class="faculty-source"><summary>来源与原始登记字段</summary>${source('faculty',r)}${fields(v,['教师','官网职称','官网主页'])}<p class="source-field"><strong>官网主页：</strong>${facultyHomepage(d)}</p></details></div><aside class="profile-aside faculty-aside"><section class="aside-section"><h2>档案内容</h2>${asideSections.map(g=>`<button class="profile-operation" data-local="teacher-section" data-target="faculty-${g.id}">${g.title}<span>↓</span></button>`).join('')}</section><section class="aside-section"><h2>常用操作</h2><p>${facultyHomepage(d)}</p><p><a class="text-link" href="#resume/${encodeURIComponent(id)}">整理个人履历</a></p><p><button class="text-link" data-local="teacher-works" data-name="${esc(v['教师'])}">查找原始成果条目</button></p><p><button class="text-link" data-local="refresh">重新读取源文件</button></p></section></aside></div></div>`;
 }
 async function profile(id){const d=await api('record',{database:'faculty',id});return facultyProfileMarkup(d);}
 function facultyResumeText(d){
  const v=d.record.values,p=facultyFacets(d),bgItems=[...p.background,...p.research],fMeta=meta('faculty');
  const formatLine=w=>{const x=displayValues(cleanWorkValues(w.values)),t=x['成果类型']||'';return [x['题名/项目/任职机构'],x['作者/项目角色/任职职务'],x['刊物/出版社/项目来源/颁奖机构'],x['卷期页码/批准号'],resolveWorkDate(x,t)||'时间尚未登记'].filter(Boolean).join(' · ');};
  const remaining=d.works.filter(w=>!facultyGroups.some(g=>g.types.includes(w.values['成果类型'])));
  return [
   v['教师']+' · '+(v['官网职称']||'职称尚未登记'),
   '北京大学社会学系',
   ...(bgItems.length?['\n个人背景',...bgItems.map(x=>x.label+'：'+x.text)]:[]),
   ...(p.teaching.length?['\n教学与课程',...p.teaching.map(x=>x.label+'：'+x.text)]:[]),
   ...facultyGroups.flatMap(g=>{const rows=d.works.filter(w=>g.types.includes(w.values['成果类型']));return ['\n'+g.title,...(rows.length?orderedWorks(rows).map(formatLine):['当前工作簿未登记相关条目。'])];}),
   ...(remaining.length?['\n其他记录',...orderedWorks(remaining).map(w=>`[${w.values['成果类型']||'其他'}] ${formatLine(w)}`)]:[]),
   '\n来源：'+fMeta.file+(fMeta.sheet?'（'+fMeta.sheet+'）':'')+'及关联成果原条目。',
   '本稿按已有档案字段分类整理，正式使用前请核对。'
  ].join('\n\n');
 }
 async function record(db,id){
  const d=await api('record',{database:db,id});
  if(db==='alumni')return alumniProfileMarkup(d.record);
  if(['experts','benchmarks','benchmark_articles'].includes(db))return IntegratedViews.detail(db,d);
  const r=d.record,shownValues=db==='works'?cleanWorkValues(r.values):r.values,v=displayValues(shownValues),sub=[v['教师'],v['成果类型'],v['年份']||v['时间原文/起止']].filter(Boolean).map(esc).join(' · ');
  const isProject=db==='works'&&v['成果类型']==='科研项目';
  return `<div class="page-width inner-page collection-page"><p class="breadcrumb"><a href="#home">首页</a> / <a href="#${db}">${esc(labels[db])}</a> / <span>资料详情</span></p><header class="collection-heading"><div><h1>${esc(title(db,r))}</h1>${sub?`<p class="collection-affiliation">${sub}${isProject?' · '+projectRoleBadge(r,v):''}</p>`:''}</div><a class="secondary" href="#${db}">返回${esc(labels[db])}</a></header><div class="collection-profile"><div class="collection-main"><section class="collection-section"><h2>原始登记字段</h2>${kvDl(shownValues,[],db!=='works')}</section></div><aside class="collection-aside"><div class="aside-group"><h2>来源说明</h2><p>${esc(labels[db])}</p>${Object.entries(shownValues).filter(([,x])=>['searched_unconfirmed','pending'].includes(fieldState(x))).map(([k,x])=>`<p class="collection-use-note">原库检索备注 · ${esc(k)}：${esc(x)}</p>`).join('')}<details class="aside-source-details"><summary>来源文件与工作表</summary><p>源文件：${esc(meta(db).file)}</p>${r._sheet?`<p>工作表：${esc(r._sheet)}</p>`:''}</details></div></aside></div></div>`;
 }
 function update(){return `<div class="page-width inner-page">${heading('数据源与版本','<button class="primary" data-local="refresh">重新读取数据</button>')}${state.catalog.databases.map(d=>`<section class="profile-section"><h2>${esc(d.label)}</h2><p>${d.available?esc(d.file)+' · '+esc(d.sheet)+' · '+d.count+' 条记录':'缺少独立数据源，尚未接入。'}</p>${d.available?`<p class="secondary-note">源文件 SHA256：${esc(d.sha256)}</p>`:''}</section>`).join('')}<p class="secondary-note">服务运行期间自动检查本机源文件是否变化，查询时也会核对版本。</p>${state.catalog.integrated?.available?`<p class="secondary-note">${esc(state.catalog.integrated.archive_policy)}</p><p class="secondary-note">${esc(state.catalog.integrated.alumni_notice)}</p><p><a class="text-link" href="#catalog">查看全部资料目录与后台说明 →</a></p>`:''}</div>`;}
 async function resume(id){if(!id)return directory('faculty',true);const d=await api('record',{database:'faculty',id}),v=d.record.values;state.resume={title:v['教师']+'个人资料整理',text:facultyResumeText(d)};return `<div class="page-width inner-page">${heading(state.resume.title,'<button class="secondary" data-local="export-resume">导出当前文本</button>')}<p class="notice-block">以下底稿按现有档案与成果条目自动汇编，可直接在下方编辑并导出文本。</p><textarea id="local-resume" class="local-resume" aria-label="个人资料整理正文" rows="24">${esc(state.resume.text)}</textarea></div>`;}
 function helpMarkup(){
  return `<div class="page-width inner-page guide-page">
   <p class="breadcrumb"><a href="#home">首页</a> / <span>使用指南</span></p>
   <header class="collection-heading"><div><h1>使用指南</h1><p>面向本系师生查人查成果、导出统计报表与办理日常材料的核心功能速览，点击下方入口直达对应页面。</p></div></header>
   <div class="help-guide-grid guide-grid guide-grid-vertical">
    <section class="help-guide-card guide-card">
     <div class="help-guide-head"><span>01</span><h2>查人、查成果</h2></div>
     <p class="guide-card-desc">支持跨库联合检索，教师名录按官网顺序排列，成果检索自动区分「本人名下成果」与「其他记录提及」。</p>
     <div class="guide-card-links"><a class="guide-link-chip" href="#faculty">系内教师 →</a><a class="guide-link-chip" href="#works">学术成果 →</a><a class="guide-link-chip" href="#alumni">系友资料 →</a><a class="guide-link-chip" href="#experts">外审专家 →</a><a class="guide-link-chip" href="#benchmarks">海外对标学者 →</a></div>
    </section>
    <section class="help-guide-card guide-card">
     <div class="help-guide-head"><span>02</span><h2>一键导出统计表</h2></div>
     <p class="guide-card-desc">无需模型等待，按年份直接导出《教师近五年成果清单》（Excel / Word）与《年度科研成果统计表》（Excel）。</p>
     <div class="guide-card-links"><a class="guide-link-chip guide-link-primary" href="#summary">前往成果汇总（标准制表）→</a></div>
    </section>
    <section class="help-guide-card guide-card">
     <div class="help-guide-head"><span>03</span><h2>起草材料与模板填报</h2></div>
     <p class="guide-card-desc">可输入写作要求或上传院系通知与空白表格，在线逐节改稿并随时下载 Word 初稿与正式稿。</p>
     <div class="guide-card-links"><a class="guide-link-chip guide-link-primary" href="#business">新建材料任务 →</a><a class="guide-link-chip" href="#forms">按模板填报 →</a><a class="guide-link-chip" href="#report">报告写作 →</a><a class="guide-link-chip" href="#tasks">任务记录 →</a></div>
    </section>
    <section class="help-guide-card guide-card">
     <div class="help-guide-head"><span>04</span><h2>模型连接与资料修订</h2></div>
     <p class="guide-card-desc">在连接设置配置 DeepSeek、Codex 或本机模型后即可启用起草助手，档案页支持附官方来源提交修订。</p>
     <div class="guide-card-links"><button type="button" class="secondary guide-action-btn" data-action="settings">打开连接设置</button><a class="guide-link-chip" href="#alumni">前往系友档案 →</a><a class="guide-link-chip" href="#experts">前往外审专家 →</a></div>
    </section>
   </div>
  </div>`;
 }
 function modal(title,text){$('dialog-title').textContent=title;$('dialog-body').innerHTML=text;$('dialog-actions').innerHTML='<button class="secondary" data-local="close">关闭</button>';$('dialog').showModal();}
 async function render(){if(typeof BusinessWorkbench!=='undefined')BusinessWorkbench.leave();const serial=++state.sequence;const [path,query='']=location.hash.slice(1).split('?'),parts=(path||'home').split('/'),route=parts[0];try{let html;if(route==='home')html=home();else if(route==='guide')html=helpMarkup();else if(Object.hasOwn(labels,route)&&!(route==='faculty'&&parts[1]))html=await directory(route);else if(route==='faculty'&&parts[1])html=await profile(decodeURIComponent(parts[1]));else if(route==='record'&&labels[parts[1]]&&parts[2])html=await record(parts[1],decodeURIComponent(parts[2]));else if(route==='catalog')html=parts[1]?await IntegratedViews.browse(parts[1],parts[2]?decodeURIComponent(parts[2]):null):await IntegratedViews.overview();else if(route==='data'||route==='source'){html='<div class="page-width inner-page">正在读取维护工作区…</div>';}else if(route==='search')html=await search(new URLSearchParams(query).get('q')||'');else if(['business','report','summary','assessment','forms','tasks','capabilities'].includes(route)){html='<div id="biz-mount" class="page-width inner-page">正在读取材料工作台…</div>';}else if(route==='resume')html=await resume(parts[1]?decodeURIComponent(parts[1]):null);else if(route==='updates')html=update();else if(route==='selection')html=await directory('experts');else if(route==='teaching')html=`<div class="page-width inner-page">${heading('教学安排')}<p class="notice-block">教师档案中的教学与课程信息，与每学期的排课资料分别维护。现有成果库包含部分课程获奖记录，但没有完整授课清单、学期课程计划、教师可用时段与教室资料，暂不能生成实际课表。</p><a class="text-link" href="#home">返回首页</a></div>`;else html=`<div class="page-width inner-page">${heading('页面不存在')}<a href="#home">返回首页</a></div>`;if(serial!==state.sequence)return;$('main').innerHTML=html;if(route==='source'&&['experts','benchmarks','benchmark_articles'].includes(parts[1])){html=await IntegratedViews.directory(parts[1]);if(serial!==state.sequence)return;$('main').innerHTML=html;}else if(route==='data'||route==='source'){await DataMaintenance.mount(route==='source'?parts[1]:null);if(serial!==state.sequence)return;}if(['business','report','summary','assessment','forms','tasks','capabilities'].includes(route)){await BusinessWorkbench.mount(route==='business'?parts:['business'],route==='business'?'':route);if(serial!==state.sequence)return;}document.title=route==='home'||!routeTitles[route]?'社会学系综合事务平台':routeTitles[route]+' · 社会学系综合事务平台';document.querySelectorAll('[data-nav]').forEach(n=>n.classList.toggle('active',n.dataset.nav===(route==='home'?'home':route==='guide'?'guide':Object.hasOwn(labels,route)||['record','catalog','updates','data','source','selection','search','resume'].includes(route)?'database':['business','report','summary','assessment','forms','tasks','capabilities'].includes(route)?'business':route==='teaching'?'teaching':'')));document.querySelectorAll('.nav-menu[open]').forEach(d=>d.open=false);}catch(e){if(serial===state.sequence)$('main').innerHTML=`<div class="page-width inner-page"><h1>资料读取失败</h1><p>${esc(e.message)}</p><button class="primary" data-local="refresh">重试读取</button></div>`;}}
 async function refresh(){state.catalog=await api('catalog');await render();}
 function download(text,name){const a=document.createElement('a'),u=URL.createObjectURL(new Blob(['\ufeff'+text],{type:'text/plain;charset=utf-8'}));a.href=u;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(u),1000);}
 async function boot(){
  IntegratedViews.bind();
  const header=document.querySelector('.site-header');
  if(header&&typeof ResizeObserver==='function'){const measure=()=>document.documentElement.style.setProperty('--header-height',header.getBoundingClientRect().height+'px');measure();new ResizeObserver(measure).observe(header);}
  const dbPopover=document.querySelector('[data-nav="database"]')?.parentElement?.querySelector('.nav-popover');
  if(dbPopover)dbPopover.innerHTML='<a href="#faculty">系内教师数据库</a><a href="#alumni">系友数据库</a><a href="#experts">外审专家数据库</a><a href="#benchmarks">海外对标学者</a><a href="#works">学术成果</a>';
  const bizPopover=document.querySelector('[data-nav="business"]')?.parentElement?.querySelector('.nav-popover');
  if(bizPopover)bizPopover.innerHTML='<a href="#business">新建材料任务</a><a href="#summary">成果汇总（标准制表）</a><a href="#forms">模板填报</a><a href="#report">报告写作</a><a href="#tasks">任务记录</a>';
  const legacyHelp=document.querySelector('.primary-nav [data-action="help"]');
  if(legacyHelp&&!document.querySelector('.primary-nav [data-nav="guide"]')){const a=document.createElement?.('a');if(a&&a.dataset){a.className='nav-control';a.href='#guide';a.dataset.nav='guide';a.textContent='使用指南';document.querySelector('.primary-nav [data-nav="home"]')?.after?.(a);legacyHelp.remove?.();}}
  const guideNav=document.querySelector('.primary-nav [data-nav="guide"]');
  if(guideNav)guideNav.textContent='使用指南';
  const accountBtn=document.querySelector('.account-label');
  if(accountBtn)accountBtn.innerHTML='连接设置';
  const teachNav=document.querySelector('[data-nav="teaching"]');
  if(teachNav)teachNav.hidden=true;
  const footer=document.querySelector('.site-footer');
  if(footer)footer.innerHTML='<span>北京大学社会学系综合事务平台</span><a class="text-link footer-help-link" href="#guide">使用指南</a>';
  document.addEventListener('submit',e=>{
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
    render();
   }
  });
  document.addEventListener('change',e=>{
   const f=e.target.closest?.('#local-directory-search');
   if(!f||(e.target.name!=='sort'&&e.target.name!=='category'))return;
   const db=f.dataset.db,v=new FormData(f),nextQ=String(v.get('query')??''),nextCat=v.get('category')||'';
   if(nextQ!==(state.queries[db]||''))delete (state.matches??={})[db];
   state.queries[db]=nextQ;
   state.categories[db]=nextCat;
   if(db==='works'&&nextCat!=='科研项目')(state.roles??={}).works='';
   if(v.get('sort')!==null)(state.sorts??={})[db]=v.get('sort');
   state.pages[db]=1;
   render();
  });
  document.addEventListener('click',async e=>{
   document.querySelectorAll('.nav-menu[open]').forEach(d=>{if(!d.contains(e.target))d.open=false;});
   const b=e.target.closest('[data-local],[data-action]');
   if(!b)return;
   try{
    switch(b.dataset.local||b.dataset.action){
     case'close':$('dialog').close();break;
     case'refresh':await refresh();break;
     case'page':state.pages[b.dataset.db]=Number(b.dataset.page);await render();window.scrollTo(0,0);break;
     case'match-scope':{const f=$('local-directory-search'),qi=f?.dataset?.db===b.dataset.db?f.querySelector?.('input[name="query"]'):null;if(qi&&typeof qi.value==='string')state.queries[b.dataset.db]=qi.value;(state.matches??={})[b.dataset.db]=b.dataset.match||'all';state.pages[b.dataset.db]=1;await render();break;}
     case'project-role':{const f=$('local-directory-search'),qi=f?.dataset?.db===b.dataset.db?f.querySelector?.('input[name="query"]'):null;if(qi&&typeof qi.value==='string')state.queries[b.dataset.db]=qi.value;(state.roles??={})[b.dataset.db]=b.dataset.role||'all';state.pages[b.dataset.db]=1;await render();break;}
     case'reset-filters':{const db=b.dataset.db;state.queries[db]='';state.categories[db]='';if(state.roles)state.roles[db]='';if(state.connections)state.connections[db]='';if(state.matches)delete state.matches[db];state.pages[db]=1;await render();break;}
     case'search-more':state.queries[b.dataset.db]=b.dataset.query;state.categories[b.dataset.db]='';if(b.dataset.db==='works')(state.roles??={}).works='';if(b.dataset.db==='experts')(state.connections??={}).experts='';(state.matches??={})[b.dataset.db]=b.dataset.match||'all';state.pages[b.dataset.db]=1;location.hash=b.dataset.db;break;
     case'teacher-section':$(b.dataset.target)?.scrollIntoView({behavior:'smooth',block:'start'});break;
     case'teacher-works':state.queries.works=b.dataset.name;state.categories.works='';(state.roles??={}).works='';(state.matches??={}).works='owner';state.pages.works=1;location.hash='works';break;
     case'export-resume':download($('local-resume').value,state.resume.title+'.txt');break;
     case'help':location.hash='guide';break;
     case'settings':await InternalAssistant.showSettings();break;
     case'notifications':location.hash='tasks';break;
    }
   }catch(err){modal('读取提示','<p>'+esc(err.message)+'</p>');}
  });
  window.addEventListener('hashchange',()=>{render();window.scrollTo(0,0);});
  await refresh();
 }
 return {boot,api,state,esc,fieldState,displayValues,pager,render,home,entry,directory,search,record,cleanWorkValues,resolveProjectRole,projectRoleBadge,helpMarkup,workItem,alumniFields,alumniResearchTags,alumniEntry,alumniDirectoryMarkup,alumniProfileMarkup,facultyGroups,facultyFacets,facultyProfileMarkup,facultyResumeText};
})();
LocalDataPlatform.boot();
