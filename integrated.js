'use strict';
/* Human-readable scholarly collections & SQLite table browser. */
const IntegratedViews=(()=>{
 const L=()=>LocalDataPlatform,E=v=>L().esc(v),A=(p,args)=>L().api(p,args),S=()=>L().state;
 const names={experts:'外审专家',benchmarks:'海外对标学者',benchmark_articles:'海外对标学者 · 发表记录'};
 const descriptions={experts:'按姓名、任职单位、国家与地区或研究领域检索。',benchmarks:'按研究领域、姓名或任职单位检索，查看长聘依据与发表记录。',benchmark_articles:'按学者、论文题名、发表刊物或年份检索发表记录。'};
 const url=v=>/^https?:\/\//i.test(String(v||''))?String(v):'';
 const recordLink=(db,r)=>'#record/'+db+'/'+encodeURIComponent(r._id);
 const nonempty=v=>String(v??'').trim()!=='';
 const fmtNum=n=>Number(n||0).toLocaleString('en-US');
 const friendly=err=>L().friendlyError?L().friendlyError(err):String(err?.message??err??'读取失败');

 const fallbackArrow='<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M3 8h10M9 4l4 4-4 4"/></svg>';
 const fallbackExternal='<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M5 11L11 5M6 5h5v5"/></svg>';
 const fallbackChevron='<svg class="summary-chevron" viewBox="0 0 16 16" aria-hidden="true"><path d="m6 4 4 4-4 4"/></svg>';
 const fallbackSelectChevron='<svg class="select-chevron" viewBox="0 0 16 16" aria-hidden="true"><path d="m4 6 4 4 4-4"/></svg>';
 const fallbackSearch='<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="10.5" cy="10.5" r="6.5"/><path d="m15.5 15.5 5 5"/></svg>';
 const fallbackFilter='<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M2 4h12M4.5 8h7M6.5 12h3"/></svg>';

 const icon=k=>L().icons?.[k]||({arrowRight:fallbackArrow,external:fallbackExternal,chevronRight:fallbackChevron,chevronDown:fallbackSelectChevron,search:fallbackSearch,filter:fallbackFilter}[k]||'');
 const summaryHtml=t=>L().summaryHtml?L().summaryHtml(t):`<summary>${icon('chevronRight')}<span>${t}</span></summary>`;
 const selectWrap=s=>L().selectWrap?L().selectWrap(s):`<span class="select-wrap">${s}${icon('chevronDown')}</span>`;
 const shortOpt=s=>L().shortOptionLabel?L().shortOptionLabel(s):String(s??'').trim();
 const crumb=items=>L().breadcrumb?L().breadcrumb(items):`<nav class="breadcrumb" aria-label="面包屑">${items.map(([lbl,href],idx)=>idx<items.length-1&&href?`<a href="${href}">${E(lbl)}</a><span aria-hidden="true">/</span>`:`<span aria-current="page">${E(lbl)}</span>`).join('')}</nav>`;
 const masthead=(h1,sub='',right='')=>L().masthead?L().masthead(h1,sub,right):`<header class="page-masthead collection-heading"><div><h1>${h1}</h1>${sub?`<p class="page-subtitle">${sub}</p>`:''}</div>${right}</header>`;
 const stateBlock=(t,d,act='')=>L().stateBlock?L().stateBlock(t,d,act):`<div class="state-block" role="status"><h2 class="state-block-title">${E(t)}</h2><p class="state-block-desc">${E(d)}</p>${act?`<div class="state-block-actions">${act}</div>`:''}</div>`;
 const catalogCrumb=label=>label==='资料目录'?crumb([['首页','#home'],['资料目录']]):crumb([['首页','#home'],['资料目录','#catalog'],[label]]);
 const directoryCrumb=db=>db==='benchmark_articles'?crumb([['首页','#home'],['海外对标学者','#benchmarks'],[names.benchmark_articles]]):crumb([['首页','#home'],[names[db]||'海外对标学者']]);
 const detailCrumb=db=>db==='benchmark_articles'?crumb([['首页','#home'],['海外对标学者','#benchmarks'],['发表详情']]):db==='benchmarks'?crumb([['首页','#home'],['海外对标学者','#benchmarks'],['学者详情']]):crumb([['首页','#home'],['外审专家','#experts'],['专家详情']]);

 const RAW_CODE_RE=/\b(?:PER|BAR|WRK|BPR|EXP|SRC|TRK|REC|AWD|PRJ|SAP|EMP|CEV|POL|INS|EDU|ADV|HYP|REL|SUP|WID|RC|RD|DQI)-[A-Za-z0-9_-]+\b|\b(?:EX|NB)\d+\b/g;
 const PURE_CODE_RE=/^(?:(?:PER|BAR|WRK|BPR|EXP|SRC|TRK|REC|AWD|PRJ|SAP|EMP|CEV|POL|INS|EDU|ADV|HYP|REL|SUP|WID|RC|RD|DQI)-[A-Za-z0-9_-]+|(?:EX|NB)\d+)$/;
 const ID_COL_RE=/(?:^|_)(?:id|pk|fk|key|sha256|hash)$/i;
 const TECH_COLS=new Set(['_key','person_id','work_id','article_id','profile_id','record_pk','record_id','source_id','source_record_id','related_id','original_id','original_expert_id','original_record_id','candidate_id','decision_id','issue_id','log_id','supplement_id','segment_id','relationship_id','employment_id','career_event_id','policy_id','summary_id','readme_id','hyperlink_id','sha256','source_row']);
 const FALLBACK_LABELS={
  work_title:'成果名称',title:'成果名称',title_raw:'题名',award_name:'奖项名称',project_name:'项目名称',
  author_name:'学者姓名',teacher_name:'教师姓名',name:'姓名',name_raw:'姓名',
  institution:'任职单位',institution_name:'机构名称',institution_raw:'任职单位',department:'院系',department_raw:'院系',
  journal:'刊物',publisher_or_source:'刊物或来源',pub_year:'年份',year_raw:'年份',year_start:'起始年份',year_end:'结束年份',
  fixed_quartile:'JCR 分区',ssci:'SSCI 收录',scie:'SCIE 收录',
  main_included:'统计纳入',author_order_category:'作者顺位',author_count_scope:'作者计数口径',
  ap_stage:'助理→普通副阶段',at_stage:'助理→长聘副阶段',af_stage:'普通副→正教授阶段',tf_stage:'长聘副→正教授阶段',
  role_raw:'承担角色或署名',authors_or_role_raw:'作者或角色',publisher_or_body_raw:'来源或授奖机构',
  approval_no:'批准号或卷期',work_subtype:'成果细类',work_type:'成果类型',
  award_level:'奖励级别',award_grade:'奖励等级',granting_body:'授奖机构',project_source:'项目来源',
  organization:'任职机构',role_title:'担任职务',period_raw:'起止时间',
  admission_category:'准入类别',direct_tenure_basis:'长聘依据',current_title:'职称职务',current_title_raw:'职称职务',
  research_fields:'研究领域',research_direction_raw:'原库研究方向',project_role:'项目承担角色',
  homepage_url:'官网主页',public_url:'公开链接',source_use:'资料用途',source_table:'来源分类',
  event_type:'职业阶段事件',event_date_raw:'记录日期',check_name:'检查项',detail:'说明'
 };
 const HEADING_PRIORITY=['work_title','title','title_raw','award_name','project_name','organization','name','name_raw','author_name','teacher_name','student_name','appointment_title','institution_name','institution','institution_raw','description','topic','source_sheet'];
 const PRIMARY_TABLE_ROUTES={teacher_profile:'#faculty',teacher_record:'#works',expert_profile:'#experts',benchmark_profile:'#benchmarks',benchmark_article:'#benchmark_articles'};
 const PERSON_DBS=new Set(['faculty','alumni','experts','benchmarks']);
 const unitOf=db=>L().unitOf?L().unitOf(db):(PERSON_DBS.has(db)?'人':'条');

 function stripCodes(text){return String(text??'').replace(RAW_CODE_RE,'').replace(/\s{2,}/g,' ').trim();}
 function isTechField(f,d){
  if(Array.isArray(d?.id_fields)&&d.id_fields.includes(f))return true;
  if(Array.isArray(d?.display_fields)&&d.display_fields.includes(f))return false;
  return TECH_COLS.has(f)||ID_COL_RE.test(f);
 }
 function fieldLabel(f,d){
  const raw=d?.labels?.[f];
  if(raw&&raw!==f&&raw!==f.replace(/_/g,' '))return raw;
  return FALLBACK_LABELS[f]||raw||f;
 }

 const TAG_UNRECORDED=new Set(['','未提供','待核','待核实','待补充','待更新','未找到','未查到','无','暂无','暂无资料','暂无信息','尚未登记','未登记','个人依据待核','制度推定或个人依据待核']);
 function cleanTagItem(raw){
  const s=stripCodes(raw).replace(/^[\s;；、,，。.]+|[\s;；、,，。.]+$/g,'');
  if(!s||TAG_UNRECORDED.has(s)||L().fieldState(s)!=='recorded')return '';
  return s;
 }
 function dedupeCapTags(items,max=3){
  const seen=new Set(),out=[];
  for(const raw of items){
   const s=cleanTagItem(raw);
   if(!s)continue;
   const key=s.toLowerCase();
   if(seen.has(key))continue;
   seen.add(key);
   out.push(s);
   if(max>0&&out.length>=max)break;
  }
  return out;
 }
 function extractBenchmarkTags(r,v,max=3){
  if(Array.isArray(r?._research_tags)&&r._research_tags.length){
   const fromArr=dedupeCapTags(r._research_tags,max);
   if(fromArr.length)return fromArr;
  }
  const raw=stripCodes(v?.['研究领域']||v?.['专业领域']||'');
  if(!raw)return [];
  return dedupeCapTags(raw.split(/[、；;，,/]+/).map(x=>x.trim()),max);
 }
 function extractExpertTags(r,v,max=3){
  if(Array.isArray(r?._research_tags)&&r._research_tags.length){
   const fromArr=dedupeCapTags(r._research_tags,max);
   if(fromArr.length)return fromArr;
  }
  const raw=stripCodes(v?.['专业领域']||'');
  if(!raw)return [];
  const primary=raw.split(/[;；、\n]+/).map(x=>x.trim()).filter(Boolean);
  const parts=primary.length>1?primary:raw.split(/[,，]+/).map(x=>x.trim()).filter(Boolean);
  return dedupeCapTags(parts,max);
 }
 function benchmarkResearchTags(r,v){return extractBenchmarkTags(r,v,3);}
 function expertResearchTags(r,v){return extractExpertTags(r,v,3);}

 const CONNECTION_GROUPS=new Set(['已确认大陆交流','仅港澳台活动参考','待核及其他涉华线索','本轮未检得']);
 const CONNECTION_RAW_ALIASES={'有公开活动依据':'已确认大陆交流','仅港澳台活动参考':'仅港澳台活动参考','仅有待核线索':'待核及其他涉华线索','其他涉华活动参考':'待核及其他涉华线索','本轮未检得':'本轮未检得'};
 function expertConnectionGroup(r){
  if(CONNECTION_GROUPS.has(r?._connection_group))return r._connection_group;
  const mark=String(r?.values?.['大陆交流标记']||'').trim();
  if(!mark||mark==='本轮未检得')return '本轮未检得';
  if(CONNECTION_GROUPS.has(mark))return mark;
  if(Object.hasOwn(CONNECTION_RAW_ALIASES,mark))return CONNECTION_RAW_ALIASES[mark];
  if(/^(?:无|未|否|暂无)|无大陆|未见/.test(mark))return '本轮未检得';
  if(mark.includes('港澳台'))return '仅港澳台活动参考';
  if(mark.includes('待核')||mark.includes('线索')||mark.includes('涉华'))return '待核及其他涉华线索';
  if(mark.includes('有公开活动')||mark.startsWith('已确认'))return '已确认大陆交流';
  return '本轮未检得';
 }
 function normalizeDepartment(raw){
  if(!nonempty(raw))return '';
  return String(raw).split(/[;；]+/).map(x=>x.trim()).filter(Boolean).join(' · ');
 }

 function passage(v,keys){const present=keys.filter(k=>nonempty(v[k]));return present.length?present.map(k=>`<div class="collection-passage"><span class="passage-label">${E(k)}</span><p>${E(v[k])}</p></div>`).join(''):'<p class="collection-empty">此项暂未登记。</p>';}
 function pairsPassage(pairs){const present=pairs.filter(([,val])=>nonempty(val));return present.length?present.map(([label,val])=>`<div class="collection-passage"><span class="passage-label">${E(label)}</span><p>${E(val)}</p></div>`).join(''):'<p class="collection-empty">此项暂未登记。</p>';}

 function sortSelect(db,d,extraAttr=''){
  if(!Array.isArray(d?.sort_options)||d.sort_options.length<2)return '';
  const state=S(),active=d.sort||state.sorts?.[db]||d.sort_options[0].id;
  return selectWrap(`<select name="sort" aria-label="排序方式"${extraAttr}>${d.sort_options.map(o=>`<option value="${E(o.id)}" title="${E(o.label)}" ${active===o.id?'selected':''}>${E(shortOpt(o.label))}</option>`).join('')}</select>`);
 }
 function categorySelect(db,d,catAria,catAll,extraAttr=''){
  if(!Array.isArray(d?.categories)||!d.categories.length)return '';
  const state=S(),active=state.categories?.[db]||'';
  return selectWrap(`<select name="category" aria-label="${E(catAria)}"${extraAttr}><option value="">${E(catAll)}</option>${d.categories.map(x=>`<option value="${E(x)}" title="${E(x)}" ${active===x?'selected':''}>${E(shortOpt(x))}</option>`).join('')}</select>`);
 }
 function matchScopeBar(db,d){
  const state=S();
  if(!String(state.queries?.[db]||'').trim()||!d?.match_counts||typeof d.match_counts!=='object')return '';
  const active=d.match||state.matches?.[db]||'all',mc=d.match_counts;
  return `<div class="match-scope-bar" role="group" aria-label="成果归属范围"><div class="segmented-tabs"><button type="button" class="match-scope-tab${active==='all'?' is-active':''}" aria-pressed="${active==='all'}" data-integrated="match-scope" data-db="${E(db)}" data-match="all">全部相关 (${fmtNum(mc.all)})</button><button type="button" class="match-scope-tab${active==='owner'?' is-active':''}" aria-pressed="${active==='owner'}" data-integrated="match-scope" data-db="${E(db)}" data-match="owner">本人名下成果 (${fmtNum(mc.owner)})</button><button type="button" class="match-scope-tab${active==='mention'?' is-active':''}" aria-pressed="${active==='mention'}" data-integrated="match-scope" data-db="${E(db)}" data-match="mention">其他记录提及 (${fmtNum(mc.mention)})</button></div></div>`;
 }
 function connectionFilterBar(db,d){
  if(db!=='experts'||!d?.connection_counts||typeof d.connection_counts!=='object')return '';
  const state=S(),active=(d.connection||state.connections?.experts||'all')||'all',cc=d.connection_counts;
  const tabs=[['all','全部',cc.all],['已确认大陆交流','已确认大陆交流',cc['已确认大陆交流']],['仅港澳台活动参考','仅港澳台参考',cc['仅港澳台活动参考']],['待核及其他涉华线索','待核及其他线索',cc['待核及其他涉华线索']],['本轮未检得','未检得',cc['本轮未检得']]];
  return `<div class="connection-filter-bar" role="group" aria-label="与大陆交流"><span class="connection-filter-label">与大陆交流</span><div class="segmented-tabs">${tabs.map(([key,lbl,cnt])=>`<button type="button" class="connection-filter-tab${active===key?' is-active':''}" aria-pressed="${active===key}" data-integrated="connection-filter" data-db="experts" data-connection="${E(key)}">${E(lbl)} (${fmtNum(cnt)})</button>`).join('')}</div></div>`;
 }
 function matchBadge(r){
  if(r?._match_kind==='owner')return '<span class="match-kind-badge match-kind-owner">本人名下</span>';
  if(r?._match_kind==='mention')return `<span class="match-kind-badge match-kind-mention">${r._match_field?'提及 · '+E(r._match_field):'正文提及'}</span>`;
  return '';
 }

 function articleBadges(v,r){
  const tags=[matchBadge(r)].filter(Boolean);
  const qm=String(v['原分区']||'').match(/\b(Q[1-4])\b/i);
  if(qm)tags.push(`<span class="card-badge card-badge-quartile">${E(qm[1].toUpperCase())}</span>`);
  if(v['SSCI']==='是')tags.push('<span class="card-badge">SSCI</span>');
  else if(v['SCIE']==='是')tags.push('<span class="card-badge">SCIE</span>');
  return tags.join('');
 }
 const STAGE_SKIP_RE=/^(?:0|false|no|否|无|不适用|n\/a|-|—)$/i;
 const STAGE_OUTSIDE_RE=/窗口外|未形成|无确定窗口|无可确定窗口|无窗口|不计|排除|未晋升|尚未取得|待核|缺失|未知|非本阶段|晋升后|入职前|未适用|不在窗口/;
 function meaningfulStages(v){
  const defs=[['AP阶段','助理→副教授'],['AT阶段','助理→长聘'],['AF阶段','副升正'],['TF阶段','副升正']];
  const seen=new Set(),out=[];
  for(const [field,shortLabel] of defs){
   const raw=stripCodes(v[field]||'');
   if(!raw||STAGE_SKIP_RE.test(raw)||STAGE_OUTSIDE_RE.test(raw))continue;
   if(seen.has(shortLabel))continue;
   seen.add(shortLabel);
   out.push(/同年|不确定|待定|边界/.test(raw)?`${shortLabel}（同年待定）`:shortLabel);
  }
  return out;
 }
 function formatMainIncluded(raw){
  const s=stripCodes(raw);
  if(!s)return '';
  if(/^(?:1|true|yes|是|计入|纳入|计入主统计|纳入主统计)$/i.test(s))return '纳入主统计';
  if(/^(?:0|false|no|否|不计入|不纳入|不计入主统计|不纳入主统计)$/i.test(s))return '不纳入主统计';
  if(s.includes('不计')||s.includes('不纳入')||s.includes('排除'))return s.startsWith('不纳入主统计')?s:`不纳入主统计（${s}）`;
  if(s.includes('计入')||s.includes('纳入'))return s.startsWith('纳入主统计')?s:`纳入主统计（${s}）`;
  return s;
 }
 function formatIndexing(v){
  const ssci=String(v['SSCI']||'').trim(),scie=String(v['SCIE']||'').trim();
  if(ssci==='是'&&scie==='是')return 'SSCI、SCIE 收录';
  if(ssci==='是')return 'SSCI 收录';
  if(scie==='是')return 'SCIE 收录';
  if(ssci==='否'&&scie==='否')return '未收录于 SSCI / SCIE';
  return [ssci?`SSCI：${ssci}`:'',scie?`SCIE：${scie}`:''].filter(Boolean).join('；');
 }
 function formatStageDetail(raw){
  const s=stripCodes(raw);
  if(!s)return '';
  if(/^(?:1|true|yes|是|窗口内|确定窗口内|计入)$/i.test(s))return '计入该晋升阶段窗口';
  if(/^(?:0|false|no|否)$/i.test(s))return '不在该晋升阶段窗口';
  return s;
 }

 function entry(db,r){
  const v=L().displayValues(r.values),href=recordLink(db,r);
  if(db==='benchmark_articles'){
   const badges=articleBadges(v,r);
   const scholar=v['姓名']?(v['任职单位']?`${v['姓名']}（${v['任职单位']}）`:v['姓名']):(v['任职单位']||'');
   const subLine=[scholar,v['刊物'],v['年份']].filter(Boolean).join(' · ')||'发表信息未登记';
   const authorOrder=stripCodes(v['作者顺序类别']||'');
   const stages=meaningfulStages(v);
   const footTags=[...(authorOrder?[authorOrder]:[]),...stages];
   const extraMeta=footTags.length?footTags.join(' · '):(formatMainIncluded(v['原统计纳入'])||'');
   const metaLine=[subLine,extraMeta].filter(Boolean).join(' · ');
   return `<article class="compact-row directory-entry"><div class="alumni-entry-heading"><h2><a class="card-stretch-link" href="${href}">${E(v['成果名称']||'成果名称未登记')}</a></h2><span class="card-head-end">${badges?`<span class="card-badges">${badges}</span>`:''}<span class="card-arrow" aria-hidden="true">${icon('arrowRight')}</span></span></div><p class="compact-row-meta">${E(metaLine)}</p></article>`;
  }
  const mBadge=matchBadge(r),inst=String(v['任职单位']||'').trim(),dept=normalizeDepartment(v['院系']),showDept=Boolean(dept&&dept!==inst);
  const affilMarkup=`<p class="collection-affiliation expert-affiliation">${E(inst||'任职单位未登记')}${v['国家与地区']?`<span class="expert-region"> · ${E(v['国家与地区'])}</span>`:''}</p>${v['职称职务']?`<p class="expert-title">${E(v['职称职务'])}</p>`:''}${showDept?`<p class="expert-department">${E(dept)}</p>`:''}`;
  if(db==='benchmarks'){
   const bmTags=benchmarkResearchTags(r,v),bmExtra=Math.max(0,extractBenchmarkTags(r,v,0).length-bmTags.length);
   const bmFoot=bmTags.length?`<div class="editorial-card-foot benchmark-card-foot"><div class="research-tags" aria-label="研究领域">${bmTags.map(t=>`<span class="research-tag">${E(t)}</span>`).join('')}${bmExtra?`<span class="research-tag research-tag-more">+${bmExtra}</span>`:''}</div></div>`:'';
   return `<article class="collection-entry editorial-card"><div class="editorial-card-body"><div class="alumni-entry-heading"><h2><a class="card-stretch-link" href="${href}">${E(v['姓名']||'姓名未登记')}</a></h2><span class="card-head-end">${mBadge?`<span class="card-badges">${mBadge}</span>`:''}<span class="card-arrow" aria-hidden="true">${icon('arrowRight')}</span></span></div>${affilMarkup}</div>${bmFoot}</article>`;
  }
  const connGroup=expertConnectionGroup(r);
  const connBadge=connGroup==='已确认大陆交流'?'<span class="connection-badge connection-confirmed">大陆交流</span>':connGroup==='仅港澳台活动参考'?'<span class="connection-badge connection-hkmotw">港澳台参考</span>':'';
  const expTags=expertResearchTags(r,v),expExtra=Math.max(0,extractExpertTags(r,v,0).length-expTags.length);
  const expFoot=expTags.length?`<div class="editorial-card-foot expert-card-foot"><div class="research-tags" aria-label="研究领域">${expTags.map(t=>`<span class="research-tag">${E(t)}</span>`).join('')}${expExtra?`<span class="research-tag research-tag-more">+${expExtra}</span>`:''}</div></div>`:'';
  const badgeCluster=(connBadge||mBadge)?`<span class="card-badges">${connBadge}${mBadge}</span>`:'';
  return `<article class="collection-entry editorial-card"><div class="editorial-card-body"><div class="alumni-entry-heading"><h2><a class="card-stretch-link" href="${href}">${E(v['姓名']||'姓名未登记')}</a></h2><span class="card-head-end">${badgeCluster}<span class="card-arrow" aria-hidden="true">${icon('arrowRight')}</span></span></div>${affilMarkup}</div>${expFoot}</article>`;
 }

 function formatCareerDate(raw){
  const s=stripCodes(raw);
  if(!s)return '日期未登记';
  const parts=s.split(/[；;]+/).map(x=>x.trim()).filter(Boolean);
  return parts.length===2?`${parts[0]} 至 ${parts[1]}`:parts.join(' · ');
 }
 function renderCareerEvent(c){
  const titleText=stripCodes(c.event_type)||c.event_type||'职业阶段事件';
  const dateText=formatCareerDate(c.event_date_raw);
  const rawStatus=stripCodes(c.status||'');
  const isShortPrecision=/^[年月日]$/.test(rawStatus);
  const precisionBadge=isShortPrecision?`<span class="career-precision-badge">精度：${E(rawStatus)}</span>`:'';
  const statusNote=(!isShortPrecision&&rawStatus)?`<p class="career-status-note">${E(rawStatus)}</p>`:'';
  return `<article class="career-event-item"><h3 class="career-event-title">${E(titleText)}</h3><div class="career-event-meta"><span class="career-event-date">${E(dateText)}</span>${precisionBadge}</div>${statusNote}</article>`;
 }

 async function directory(db){
  const state=S(),q=state.queries?.[db]||'',conn=db==='experts'?(state.connections?.experts||''):'';
  const isArticles=db==='benchmark_articles';
  const params={database:db,query:q,category:state.categories?.[db]||'',page:state.pages?.[db]||1,...(isArticles?{page_size:50}:{}),...(state.sorts?.[db]?{sort:state.sorts[db]}:{}),...(q&&state.matches?.[db]?{match:state.matches[db]}:{}),...(db==='experts'&&conn&&conn!=='all'?{connection:conn}:{})};
  const d=await A('records',params);state.pages[db]=d.page;
  const catAria=db==='experts'?'职称类别':db==='benchmarks'?'研究领域':'类别';
  const catAll=db==='experts'?'全部职称':db==='benchmarks'?'全部研究领域':'全部类别';
  const isBmGroup=db==='benchmarks'||isArticles;
  const dbs=S().catalog?.databases||[];
  const bmMeta=dbs.find(x=>x.id==='benchmarks'),artMeta=dbs.find(x=>x.id==='benchmark_articles');
  const viewTabs=isBmGroup?`<nav class="benchmark-view-tabs" aria-label="海外对标学者视图切换"><a class="benchmark-view-tab${db==='benchmarks'?' is-active':''}" href="#benchmarks"${db==='benchmarks'?' aria-current="page"':''}><strong>对标学者</strong>${bmMeta?`<span class="benchmark-tab-count">${fmtNum(bmMeta.count)} 人</span>`:''}</a><a class="benchmark-view-tab${isArticles?' is-active':''}" href="#benchmark_articles"${isArticles?' aria-current="page"':''}><strong>发表记录</strong>${artMeta?`<span class="benchmark-tab-count">${fmtNum(artMeta.count)} 条</span>`:''}</a></nav>`:'';
  const hasFilter=Boolean(q||state.categories?.[db]||(state.matches?.[db]&&state.matches[db]!=='all')||(db==='experts'&&state.connections?.experts&&state.connections.experts!=='all'));
  const segmented=connectionFilterBar(db,d)+matchScopeBar(db,d);
  const toolbar=L().directoryToolbar
   ?L().directoryToolbar(db,d,isArticles?'学者姓名、论文题名、刊物或年份':'姓名、任职单位、研究领域',catAria,catAll,segmented)
   :`<form id="local-directory-search" data-db="${E(db)}" class="collection-search${db==='experts'?' experts-search':''} editorial-search-bar"><span class="editorial-search-icon" aria-hidden="true">${icon('search')}</span><input name="query" aria-label="资料关键词" placeholder="${isArticles?'学者姓名、论文题名、刊物或年份':'姓名、任职单位、研究领域'}" value="${E(q)}">${categorySelect(db,d,catAria,catAll)}${sortSelect(db,d)}<button type="submit" class="primary">检索</button></form>${segmented}`;
  const sortNote=d.total>0&&L().staticSortNote?L().staticSortNote(d):(d.total>0&&Array.isArray(d?.sort_options)&&d.sort_options.length===1?`${String(d.sort_options[0]?.label||'').replace(/\s*[（(][^()（）]+[）)]\s*$/,'').trim()}排列`:'');
  const statusHtml=L().statusBarMarkup
   ?L().statusBarMarkup(d,db,hasFilter)
   :`<div class="collection-results directory-status-bar"><p><span>共 ${fmtNum(d.total)} ${unitOf(db)}${d.total>0?` · 第 ${d.page} / ${d.pages} 页`:''}${sortNote?` · ${E(sortNote)}`:''}</span>${hasFilter?`<button type="button" class="text-link directory-reset-btn" data-local="reset-filters" data-db="${E(db)}">重置筛选</button>`:''}</p></div>`;
  const emptyHtml=stateBlock('未找到符合条件的资料','请尝试调整关键词或放宽筛选条件。',hasFilter?`<button type="button" class="secondary" data-local="reset-filters" data-db="${E(db)}">清除筛选</button>`:'');
  const listContainer=isArticles
   ?(d.records.length?`<div class="compact-list">${d.records.map(r=>entry(db,r)).join('')}</div>`:emptyHtml)
   :`<div class="collection-list editorial-card-grid">${d.records.length?d.records.map(r=>entry(db,r)).join(''):emptyHtml}</div>`;
  return `<div class="page-width inner-page collection-page directory-list-page">${directoryCrumb(db)}${masthead(E(names[db]),E(descriptions[db]))}${viewTabs}${toolbar}${statusHtml}${listContainer}<div class="editorial-pagination">${L().pager(d,db)}</div><details class="record-source-disclosure collection-source">${summaryHtml('资料来源')}<p>整合数据源已连接；各记录原始工作表与核查说明见详情页。</p><details class="aside-source-details">${summaryHtml('查看数据文件标识')}<p>数据文件：${E(S().catalog?.integrated?.file||'整合数据库')}</p></details></details></div>`;
 }

 function detail(db,d){
  const r=d.record,v=L().displayValues(r.values),article=db==='benchmark_articles';
  const missing=Object.entries(r.values).filter(([k,x])=>k!=='直接长聘依据'&&['searched_unconfirmed','pending'].includes(L().fieldState(x)));
  const links=['官方主页','个人简历','发表依据链接','交流依据链接'].filter(k=>url(v[k]));
  let mainHtml='';
  if(article){
   const pubPairs=[['学者姓名',v['姓名']],['任职单位',v['任职单位']],['发表年份',v['年份']],['发表刊物',v['刊物']],['JCR 分区',v['原分区']],['SSCI / SCIE 收录',formatIndexing(v)]];
   const statPairs=[['统计纳入状态',formatMainIncluded(v['原统计纳入'])],['作者顺位',stripCodes(v['作者顺序类别']||'')],['作者计数口径',stripCodes(v['作者数量口径']||'')],['助理→普通副阶段',formatStageDetail(v['AP阶段'])],['助理→长聘副阶段',formatStageDetail(v['AT阶段'])],['普通副→正教授阶段',formatStageDetail(v['AF阶段'])],['长聘副→正教授阶段',formatStageDetail(v['TF阶段'])]];
   mainHtml=`${pubPairs.some(([,x])=>nonempty(x))?`<section class="collection-section"><h2>发表与收录信息</h2>${pairsPassage(pubPairs)}</section>`:''}${statPairs.some(([,x])=>nonempty(x))?`<section class="collection-section"><h2>署名与晋升阶段口径</h2>${pairsPassage(statPairs)}</section>`:''}`;
  }else if(db==='benchmarks'){
   const bmTags=benchmarkResearchTags(r,v),rawDir=stripCodes(v['原库研究方向']||'');
   const tagsMarkup=bmTags.length?`<div class="research-tags research-tags-detail" aria-label="核心研究领域">${bmTags.map(t=>`<span class="research-tag">${E(t)}</span>`).join('')}</div>`:'';
   const rawDirMarkup=rawDir&&rawDir!==bmTags.join('、')?`<div class="collection-passage${bmTags.length?' benchmark-raw-direction':''}"><span class="passage-label">原库研究方向</span><p>${E(rawDir)}</p></div>`:'';
   const researchSection=(bmTags.length||rawDir)?`<section class="collection-section"><h2>研究领域</h2>${tagsMarkup}${rawDirMarkup}</section>`:'';
   const posKeys=['任职单位','院系','职称职务'].filter(k=>nonempty(v[k]));
   const posSection=posKeys.length?`<section class="collection-section"><h2>现任教职</h2>${passage(v,posKeys)}</section>`:'';
   mainHtml=researchSection+posSection;
  }else{
   const blocks=[['研究与发表',['专业领域','发表依据']],['学术任职',['学术称号','学术任职']],['交流记录',['大陆交流标记','港澳台活动','交流依据']],['补充说明',['备注']]];
   mainHtml=blocks.filter(([,ks])=>ks.some(k=>nonempty(v[k]))).map(([h,ks])=>`<section class="collection-section"><h2>${h}</h2>${passage(v,ks)}</section>`).join('');
  }
  const subLine=article?[v['刊物'],v['年份']].filter(Boolean).join(' · '):[normalizeDepartment(v['院系']),v['职称职务'],v['国家与地区']].filter(Boolean).join(' · ');
  const affilLine=article?[v['姓名'],v['任职单位']].filter(Boolean).join(' · '):v['任职单位'];
  const subtitleMarkup=[affilLine?`<span class="collection-affiliation">${E(affilLine)}</span>`:'',subLine?E(subLine):''].filter(Boolean).join(' · ');
  const admissionText=db==='benchmarks'&&nonempty(v['准入类别'])?(stripCodes(v['准入类别'])||v['准入类别']):'';
  const sourceDisclosure=`<details class="record-source-disclosure collection-source">${summaryHtml('来源与原始登记字段')}${missing.length?`<p class="collection-use-note">原库检索备注：${missing.map(([k,x])=>`${E(k)}（${E(x)}）`).join('；')}。</p>`:''}<p>记录：${E(r._id)}${r._person_id?` · 人员：${E(r._person_id)}`:''}${r.values['原记录编号']?` · 原记录：${E(r.values['原记录编号'])}`:''}${r._source_id?` · 来源：${E(r._source_id)}`:''}</p></details>`;
  return `<div class="page-width inner-page collection-page">${detailCrumb(db)}${masthead(E(article?v['成果名称']:v['姓名']),subtitleMarkup,`<a class="secondary" href="#${db}">${article?'返回发表记录':'返回名录'}</a>`)}<div class="collection-profile"><div class="collection-main">${mainHtml}${(d.career_events||[]).length?`<section class="collection-section"><h2>职业阶段记录</h2><div class="career-timeline">${d.career_events.map(renderCareerEvent).join('')}</div></section>`:''}${d.article_count?`<section class="collection-section"><div class="section-head-inline"><h2>代表发表记录</h2><span class="section-count-badge">共 ${fmtNum(d.article_count)} 条</span></div><div class="nested-article-stack">${d.articles.map(a=>entry('benchmark_articles',a)).join('')}</div><a class="text-link" href="#benchmark_articles" data-integrated="author" data-name="${E(v['姓名'])}"><span>查找该学者的全部发表记录</span>${icon('arrowRight')}</a></section>`:''}</div><aside class="collection-aside"><div class="aside-group"><p class="aside-heading">资料修订</p><button type="button" class="secondary btn-compact archive-action-btn" data-integrated="revise" data-db="${E(db)}" data-id="${E(r._id)}">提出有来源的修订</button>${missing.length?`<p class="collection-use-note">待补充核实：${missing.map(([k])=>E(k)).join('、')}。</p><details>${summaryHtml('原库检索备注')}${missing.map(([k,x])=>`<p>${E(k)}：${E(x)}</p>`).join('')}</details>`:''}</div>${db==='benchmarks'?`<div class="aside-group"><p class="aside-heading">长聘核查</p><p class="tenure-status-line">长聘依据状态：${E(r.values['直接长聘依据']||'未登记')}</p>${admissionText?`<p class="tenure-admission-line">准入类别：${E(admissionText)}</p>`:''}</div>`:''}<div class="aside-group"><p class="aside-heading">资料依据</p>${links.length?links.map(k=>`<p><a class="text-link" href="${E(url(v[k]))}" target="_blank" rel="noopener noreferrer"><span>${E(k)}</span>${icon('external')}</a></p>`).join(''):'<p>暂无直达公开链接。</p>'}${(d.references||[]).length?`<details class="aside-source-details">${summaryHtml(`原库参考链接 · ${d.references.length} 条`)}${d.references.filter(x=>url(x.public_url)).map(x=>`<p><a class="text-link" href="${E(url(x.public_url))}" target="_blank" rel="noopener noreferrer"><span>${E(x.source_use||x.source_table)}</span>${icon('external')}</a></p>`).join('')}</details>`:''}<details class="aside-source-details">${summaryHtml('来源文件与工作表')}<p>来源文件：${E(S().catalog?.integrated?.file||'整合数据库')}</p>${r._sheet?`<p>工作表：${E(r._sheet)}</p>`:''}</details></div></aside></div>${sourceDisclosure}</div>`;
 }

 const adminGroups=[['review','核对与裁定'],['provenance','来源与版本']];
 async function overview(){
  const d=await A('integrated');
  const coreTables=d.tables.filter(t=>t.group==='core');
  return `<div class="page-width inner-page collection-page">${catalogCrumb('资料目录')}${masthead('全部资料目录','仅供项目负责人与管理员核查底层数据表与字段结构使用。')}<nav class="collection-main-links" aria-label="核心资料库">${S().catalog.databases.filter(x=>x.available).map(x=>`<a class="catalog-primary-card" href="#${E(x.id)}"><strong>${E(L().labels?.[x.id]||x.label)}</strong><span class="catalog-card-count">${fmtNum(x.count)} <em>${unitOf(x.id)}</em></span><span class="card-arrow" aria-hidden="true">${icon('arrowRight')}</span></a>`).join('')}</nav><section class="catalog-group catalog-core-section" id="catalog-core"><div class="section-head-inline"><h2>业务资料分表</h2><span class="section-count-badge">${coreTables.length} 张表</span></div><ul>${coreTables.map(t=>{const href=PRIMARY_TABLE_ROUTES[t.id]||('#catalog/'+E(t.id));return `<li><a href="${href}">${E(t.label)}</a><span>${fmtNum(t.count)} 条</span></li>`;}).join('')}</ul></section>${d.alumni_notice?`<p class="collection-version-note">${E(d.alumni_notice)}</p>`:''}<details class="catalog-admin-details">${summaryHtml('后台核对表、字段说明与数据维护（管理员参考）')}<div class="catalog-admin-body"><div class="catalog-admin-toolbar"><span>系统管理入口：</span><a class="text-link" href="#data"><span>数据源与维护</span>${icon('arrowRight')}</a><a class="text-link" href="#updates"><span>数据源与版本</span>${icon('arrowRight')}</a><a class="text-link" href="#capabilities"><span>功能与连接状态</span>${icon('arrowRight')}</a></div>${adminGroups.map(([id,label])=>{const list=d.tables.filter(t=>t.group===id);return list.length?`<section class="catalog-group" id="catalog-${id}"><div class="section-head-inline"><h2>${label}</h2><span class="section-count-badge">${list.length} 张表</span></div><ul>${list.map(t=>`<li><a href="#catalog/${E(t.id)}">${E(t.label)}</a><span>${fmtNum(t.count)} 条</span></li>`).join('')}</ul></section>`:'';}).join('')}${(d.documentation||[]).map(doc=>`<details class="collection-source">${summaryHtml(`数据说明：${E(doc.file)}`)}<pre class="collection-documentation">${E(doc.text)}</pre></details>`).join('')}<details class="aside-source-details">${summaryHtml('查看整合库版本与校验指纹')}<p>整合库版本 ${E(d.schema_version)} · ${E(d.file)}</p>${d.archive_policy?`<p>${E(d.archive_policy)}</p>`:''}${d.raw_layer?`<p>${E(d.raw_layer)}</p>`:''}${d.sha256?`<p>来源指纹：<code>${E(d.sha256)}</code></p>`:''}</details></div></details></div>`;
 }

 function rowHeading(row,d){
  for(const k of HEADING_PRIORITY){
   if(nonempty(row[k])&&!PURE_CODE_RE.test(String(row[k]).trim()))return String(row[k]).trim();
  }
  for(const [k,v] of Object.entries(row)){
   if(!isTechField(k,d)&&nonempty(v)&&!PURE_CODE_RE.test(String(v).trim()))return String(v).trim();
  }
  return d?.label?`${d.label}记录`:'记录详情';
 }
 function rowSummaryPairs(row,d,headingText){
  const candidates=Array.isArray(d?.display_fields)&&d.display_fields.length
   ?d.display_fields.filter(f=>Object.hasOwn(row,f))
   :Object.keys(row).filter(f=>!isTechField(f,d)&&f!==d?.key);
  const out=[];
  for(const f of candidates){
   const raw=String(row[f]??'').trim();
   if(!raw||PURE_CODE_RE.test(raw)||raw===headingText)continue;
   out.push([fieldLabel(f,d),stripCodes(raw)||raw]);
   if(out.length>=4)break;
  }
  return out;
 }

 async function browse(table,id){
  const state=S(),key='core_'+table,d=await A('integrated-records',{table,query:id?'':state.queries[key]||'',page:id?1:(state.pages[key]||1),...(id?{id}:{})});if(!id)state.pages[key]=d.page;
  const form=id?'':`<div class="directory-toolbar"><form id="integrated-search" data-table="${E(table)}" class="collection-search editorial-search-bar"><span class="editorial-search-icon" aria-hidden="true">${icon('search')}</span><input name="query" aria-label="检索${E(d.label)}" value="${E(state.queries[key]||'')}" placeholder="在此资料表中检索关键词"><button type="submit" class="primary">检索</button></form></div>`;
  function renderRow(row){
   const headingText=rowHeading(row,d);
   if(!id){
    const summary=rowSummaryPairs(row,d,headingText);
    const href=`#catalog/${E(table)}/${encodeURIComponent(row[d.key])}`;
    return `<article class="catalog-record editorial-card editorial-card-wide"><div class="editorial-card-body"><div class="alumni-entry-heading"><h2><a class="card-stretch-link" href="${href}">${E(headingText.slice(0,140))}</a></h2><span class="card-arrow" aria-hidden="true">${icon('arrowRight')}</span></div>${summary.length?`<p class="catalog-summary-line">${summary.map(([lbl,val])=>`<span><strong>${E(lbl)}：</strong>${E(val.slice(0,120))}</span>`).join(' · ')}</p>`:''}</div></article>`;
   }
   const nonEmptyEntries=Object.entries(row).filter(([,v])=>nonempty(v));
   const readable=nonEmptyEntries.filter(([f])=>!isTechField(f,d));
   const tech=nonEmptyEntries.filter(([f])=>isTechField(f,d));
   const mainEntries=readable.length?readable:nonEmptyEntries;
   const hiddenTech=readable.length?tech:[];
   const dlHtml=entries=>`<dl class="catalog-fields">${entries.map(([f,v])=>{const s=String(v),wide=s.length>42||s.includes('\n');return `<div${wide?' class="kv-wide"':''}><dt>${E(fieldLabel(f,d))}</dt><dd>${E(s)}</dd></div>`;}).join('')}</dl>`;
   return `<article class="catalog-record catalog-record-sheet"><h2>${E(headingText)}</h2>${mainEntries.length?dlHtml(mainEntries):'<p class="collection-empty">暂无可显示的字段内容。</p>'}${hiddenTech.length?`<details class="record-empty-fields">${summaryHtml(`内部编号与来源定位（${hiddenTech.length} 项）`)}${dlHtml(hiddenTech)}</details>`:''}</article>`;
  }
  const hasQuery=Boolean(!id&&state.queries[key]);
  const emptyHtml=stateBlock('未找到符合条件的记录','请尝试调整检索关键词。',hasQuery?`<button type="button" class="secondary" data-integrated="reset-table" data-table="${E(table)}">清除筛选</button>`:'');
  const statusHtml=!id?(L().statusBarMarkup?L().statusBarMarkup(d,table,false,'integrated'):`<div class="directory-status-bar"><p>共 ${fmtNum(d.total)} 条 · 第 ${d.page} / ${d.pages} 页</p></div>`):'';
  const pagerHtml=!id?`<div class="editorial-pagination">${L().pager?L().pager(d,table,'integrated'):''}</div>`:'';
  return `<div class="page-width inner-page collection-page${id?'':' directory-list-page'}">${catalogCrumb(d.label)}${masthead(E(d.label),id?'分表记录详情':'底层数据表浏览',`<a class="secondary" href="${id?'#catalog/'+E(table):'#catalog'}">${id?'返回列表':'返回目录'}</a>`)}${form}${statusHtml}${table==='alumni_profile'||table==='education_segment'||table==='advisor_relationship'?`<p class="collection-version-note">${E(S().catalog.integrated.alumni_notice)}</p>`:''}${d.hidden_fields?'<p class="collection-use-note collection-banner-note">敏感个人信息字段已按规范隐藏。</p>':''}<div class="catalog-records${id?' catalog-detail-mode':' editorial-card-grid editorial-card-stack'}">${d.rows.length?d.rows.map(renderRow).join(''):emptyHtml}</div>${pagerHtml}</div>`;
 }

 let revisionRecord=null;
 async function propose(body){const r=await fetch('/api/data/proposals',{method:'POST',headers:{'Content-Type':'application/json','X-PKU-Workbench':'1'},credentials:'same-origin',body:JSON.stringify(body)});const d=await r.json();if(!r.ok)throw Error(d.error||'修订未提交');return d;}
 async function revise(db,id){
  const fresh=await A('catalog');const d=await A('record',{database:db,id});
  revisionRecord={db,row:d.record,version:fresh.databases.find(x=>x.id===db).sha256};
  const primaryAllowed={
   experts:['任职单位','院系','职称职务','任职状态','专业领域','学术称号','学术任职','官方主页','个人简历','发表依据','发表依据链接','交流依据','交流依据链接'],
   benchmarks:['任职单位','职称职务','直接长聘依据'],
   benchmark_articles:['成果名称','年份','刊物']
  };
  const excluded=['姓名','人员类别','国家与地区','职称类别','大陆交流标记','港澳台活动','备注','准入类别','研究领域','原库研究方向','原记录编号','原统计纳入','原分区','SSCI','SCIE','作者顺序类别','作者数量口径','AP阶段','AT阶段','AF阶段','TF阶段'];
  const fields=Object.hasOwn(primaryAllowed,db)
   ?primaryAllowed[db].filter(k=>Object.hasOwn(d.record.values,k))
   :Object.keys(d.record.values).filter(k=>!excluded.includes(k));
  document.getElementById('dialog-title').textContent='提出资料修订';
  document.getElementById('dialog-body').innerHTML=`<form id="integrated-revision"><p>公开职业资料需附官方来源及核查日期；经审核确认后生效。</p><label><span>办理内容</span>${selectWrap('<select name="kind"><option value="field_update">提出字段修订</option><option value="source_check">记录官网核查：原值一致</option></select>')}</label><label><span>字段</span>${selectWrap(`<select name="field">${fields.map(k=>`<option>${E(k)}</option>`).join('')}</select>`)}</label><p id="integrated-before"></p><label><span>建议内容</span><textarea name="after" required maxlength="20000"></textarea></label><label><span>官方来源与依据</span><textarea name="reason" required maxlength="8000" placeholder="https://… · 核查日期 YYYY-MM-DD · 身份匹配、任期与原文依据"></textarea></label><p id="integrated-revision-message" class="callout callout-error" role="alert" hidden></p><button type="submit" class="primary">提交待审核</button></form>`;
  document.getElementById('dialog-actions').innerHTML='<button type="button" class="secondary" data-local="close">关闭</button>';
  const f=document.getElementById('integrated-revision');
  const before=()=>{document.getElementById('integrated-before').textContent='原值：'+(d.record.values[f.elements.field.value]||'未登记');if(f.elements.kind.value==='source_check'){f.elements.after.value=d.record.values[f.elements.field.value]||'';f.elements.after.readOnly=true;}else f.elements.after.readOnly=false;};
  f.elements.field.addEventListener('change',before);f.elements.kind.addEventListener('change',before);before();
  document.getElementById('dialog').showModal();
 }
 function bind(){
  document.addEventListener('submit',async e=>{
   if(e.target.id==='integrated-revision'){
    e.preventDefault();const f=e.target,b=f.querySelector('button'),snapshot=revisionRecord;const data=new FormData(f);
    const origText=b.textContent;b.disabled=true;b.textContent='正在提交…';b.setAttribute?.('aria-busy','true');
    const msgEl=document.getElementById('integrated-revision-message');if(msgEl)msgEl.hidden=true;
    try{await propose({kind:data.get('kind'),database:snapshot.db,record_id:snapshot.row._id,field:data.get('field'),before:snapshot.row.values[data.get('field')],after:data.get('after'),reason:data.get('reason'),version:snapshot.version});document.getElementById('dialog').close();location.hash='data';}catch(err){if(msgEl){msgEl.textContent=friendly(err);msgEl.hidden=false;}}finally{b.disabled=false;b.textContent=origText;b.removeAttribute?.('aria-busy');}
    return;
   }
   if(e.target.id!=='integrated-search')return;
   e.preventDefault();const table=e.target.dataset.table;S().queries['core_'+table]=new FormData(e.target).get('query');S().pages['core_'+table]=1;await L().render();L().restoreFocus?.('#integrated-search input[name="query"]');
  });
  document.addEventListener('click',async e=>{
   const b=e.target.closest?.('[data-integrated]');if(!b)return;
   if(b.dataset.integrated==='revise'){try{await revise(b.dataset.db,b.dataset.id);}catch(err){document.getElementById('dialog-title').textContent='读取提示';document.getElementById('dialog-body').textContent=friendly(err);document.getElementById('dialog').showModal();}return;}
   if(b.dataset.integrated==='jump'){e.preventDefault();const target=document.getElementById(b.dataset.target);if(L().smoothScroll)L().smoothScroll(target,'start');else target?.scrollIntoView?.({behavior:'auto'});L().restoreFocus?.(target?.querySelector?.('h2')||target);}
   else if(b.dataset.integrated==='reset-table'){S().queries['core_'+b.dataset.table]='';S().pages['core_'+b.dataset.table]=1;await L().render();L().restoreFocus?.('#integrated-search input[name="query"]');}
   else if(b.dataset.integrated==='page'){S().pages['core_'+b.dataset.table]=Number(b.dataset.page);await L().render();window.scrollTo?.(0,0);L().restoreFocus?.('.pager-num[aria-current="page"], .pager-main-row button:not([disabled])');}
   else if(b.dataset.integrated==='match-scope'){const db=b.dataset.db,m=b.dataset.match||'all',f=document.getElementById('local-directory-search'),qi=f?.dataset?.db===db?f.querySelector?.('input[name="query"]'):null;if(qi&&typeof qi.value==='string')S().queries[db]=qi.value;(S().matches??={})[db]=m;(S().filterOpen??={})[db]=false;S().pages[db]=1;await L().render();L().restoreFocus?.(`[data-integrated="match-scope"][data-match="${m}"]`,'.mobile-filter-toggle, #local-directory-search input[name="query"]');}
   else if(b.dataset.integrated==='connection-filter'){const db=b.dataset.db||'experts',conn=b.dataset.connection||'all',f=document.getElementById('local-directory-search'),qi=f?.dataset?.db===db?f.querySelector?.('input[name="query"]'):null;if(qi&&typeof qi.value==='string')S().queries[db]=qi.value;(S().connections??={})[db]=conn;(S().filterOpen??={})[db]=false;S().pages[db]=1;await L().render();L().restoreFocus?.(`[data-integrated="connection-filter"][data-connection="${conn}"]`,'.mobile-filter-toggle, #local-directory-search input[name="query"]');}
   else if(b.dataset.integrated==='author'){S().queries.benchmark_articles=b.dataset.name;(S().categories??={}).benchmark_articles='';(S().matches??={}).benchmark_articles='owner';S().pages.benchmark_articles=1;}
  });
 }
 return {directory,detail,overview,browse,entry,benchmarkResearchTags,expertResearchTags,expertConnectionGroup,bind};
})();
