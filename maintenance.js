'use strict';
const DataMaintenance=(()=>{
 const L=()=>typeof LocalDataPlatform!=='undefined'?LocalDataPlatform:null;
 const esc=v=>L().esc(v);
 const friendlyError=err=>L()?.friendlyError?L().friendlyError(err):String(err?.message??err??'数据维护操作未完成');
 const smoothScroll=el=>L()?.smoothScroll?L().smoothScroll(el,'start'):el?.scrollIntoView?.({behavior:'auto',block:'start'});
 const restoreFocus=(target,fallback)=>L()?.restoreFocus?L().restoreFocus(target,fallback):null;

 const svg={
  chevronRight:'<svg class="summary-chevron" viewBox="0 0 16 16" aria-hidden="true"><path d="m6 4 4 4-4 4"/></svg>',
  chevronDown:'<svg class="select-chevron" viewBox="0 0 16 16" aria-hidden="true"><path d="m4 6 4 4 4-4"/></svg>',
  search:'<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="10.5" cy="10.5" r="6.5"/><path d="m15.5 15.5 5 5"/></svg>',
  arrowRight:'<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M3 8h10M9 4l4 4-4 4"/></svg>',
  alert:'<svg viewBox="0 0 16 16" aria-hidden="true"><circle cx="8" cy="8" r="6.5"/><path d="M8 5v3.5M8 11h.01"/></svg>',
  check:'<svg viewBox="0 0 16 16" aria-hidden="true"><path d="m3.5 8.5 3 3 6-6.5"/></svg>'
 };
 const summaryHtml=t=>`<summary>${svg.chevronRight}<span>${t}</span></summary>`;
 const selectWrap=s=>`<span class="select-wrap">${s}${svg.chevronDown}</span>`;

 let state=null,importFile=null,preview=null,records=new Map(),page=1,query='',epoch=0,pendingPage=1,reviewedPage=1,pendingQueue=null,reviewedQueue=null;
 const $=id=>document.getElementById(id),time=t=>t?new Date(t*1000).toLocaleString('zh-CN',{timeZone:'Asia/Shanghai'}):'尚未检查';

 async function api(path,body){
  const r=await fetch('/api/data/'+path,{method:body?'POST':'GET',headers:body?{'Content-Type':'application/json','X-PKU-Workbench':'1'}:{},body:body?JSON.stringify(body):undefined,cache:'no-store',credentials:'same-origin'});
  const d=await r.json();
  if(!r.ok)throw Error(d.error||'数据维护操作未完成');
  return d;
 }
 function note(text,error=false){
  const e=$('dm-notice');
  if(e){
   const shown=text?friendlyError(text):'';
   e.hidden=!shown;
   e.textContent=shown;
   e.innerHTML=shown?`${error?svg.alert:svg.check}<span>${esc(shown)}</span>`:'';
   e.className='biz-message callout '+(error?'callout-error error':'callout-success success');
   e.setAttribute?.('role',error?'alert':'status');
   if(shown)smoothScroll(e);
  }
 }
 function breadcrumbHtml(items){
  return `<nav class="breadcrumb" aria-label="面包屑">${items.map(([lbl,href],idx)=>idx<items.length-1&&href?`<a href="${href}">${esc(lbl)}</a><span aria-hidden="true">/</span>`:`<span aria-current="page">${esc(lbl)}</span>`).join('')}</nav>`;
 }
 function frame(title,subtitle,body,isSubSource=false){
  const crumbs=isSubSource?[['首页','#home'],['数据源与维护','#data'],[title]]:[['首页','#home'],[title]];
  return `<div class="page-width inner-page dm-page">${breadcrumbHtml(crumbs)}<header class="page-masthead"><div><h1>${esc(title)}</h1><p class="page-subtitle">${esc(subtitle)}</p></div><button type="button" class="secondary" data-dm="refresh">刷新来源与维护状态</button></header><p id="dm-notice" role="status" hidden></p>${body}</div>`;
 }
 function quality(){
  const q=state.quality;
  if(!q)return '';
  return `<section class="dm-section"><h2>资料完整性与更新</h2><p>${esc(q.meaning)}</p><p>以下覆盖六类业务资料；定期联网采集尚未启用。</p>${q.datasets.map(d=>`<details>${summaryHtml(`${esc(state.datasets.find(x=>x.id===d.database)?.label||d.database)} · ${d.available?d.count+' 条':'未连接'}`)}${d.notice?`<p>${esc(d.notice)}</p>`:''}${d.fields.map(f=>`<p><strong>${esc(f.field)}</strong>：${f.in_schema?`已登记 ${f.recorded}；未登记 ${f.unrecorded}；检索后未确认 ${f.searched_unconfirmed}；待核 ${f.pending}`:'现有来源缺少此字段，需要接入相应资料'}</p>`).join('')}</details>`).join('')}</section>`;
 }
 function queueMarkup(queue,kind){
  if(!queue.total)return `<div class="state-block" role="status"><h2 class="state-block-title">当前没有此类修订记录</h2><p class="state-block-desc">档案页或数据源页提交的修订建议将在此汇总审核。</p></div>`;
  return `<p class="biz-muted">共 ${queue.total} 条 · 第 ${queue.page} / ${queue.pages} 页</p>${queue.proposals.map(proposal).join('')}${queue.pages>1?`<div class="biz-bottom">${queue.page>1?`<button type="button" class="secondary" data-dm="queue-page" data-kind="${kind}" data-page="${queue.page-1}">上一页</button>`:''}${queue.page<queue.pages?`<button type="button" class="secondary" data-dm="queue-page" data-kind="${kind}" data-page="${queue.page+1}">下一页</button>`:''}</div>`:''}`;
 }
 function dashboard(){
  const pendingCount=pendingQueue.total;
  return frame('数据源与维护','原始工作簿只读；经人工确认的修订保存在平台维护层，全部变更保留依据和版本。',`<nav class="dm-nav" aria-label="维护分节导航"><button type="button" data-dm="scroll" data-target="dm-sources">数据源</button><button type="button" data-dm="scroll" data-target="dm-review">待审核 ${pendingCount}</button><button type="button" data-dm="scroll" data-target="dm-import">接入新数据源</button><button type="button" data-dm="scroll" data-target="dm-history">版本与记录</button><a href="#tasks">材料任务与存档</a></nav><section id="dm-sources" class="dm-section"><h2 tabindex="-1">已登记数据源</h2>${state.datasets.map(d=>`<article class="dm-source"><div><h3>${esc(d.label)}</h3><p>${d.available?`${d.count} 条记录 · ${d.custom?'独立结构化数据':'只读工作簿与维护层'}`:'尚未接入独立数据源'}</p>${d.custom?`<p class="biz-muted">模型可读字段：${d.model_fields.length?d.model_fields.map(esc).join('、'):'尚未授权，不能在模型任务中读取'}</p>`:''}${d.available&&d.file?`<details class="aside-source-details">${summaryHtml('查看源文件标识')}<p>文件：${esc(d.file)}</p>${d.sha256?`<p>SHA256：<code>${esc(d.sha256)}</code></p>`:''}</details>`:''}</div>${d.available?`<a class="text-link" href="#source/${d.id}"><span>查阅与提出修订</span>${svg.arrowRight}</a>`:''}</article>`).join('')}</section>${quality()}<section id="dm-review" class="dm-section"><h2 tabindex="-1">待人工审核的资料</h2><p class="biz-muted">当前为单机操作人审核，不具备独立复核人身份认证。模型没有数据维护写入工具。</p>${queueMarkup(pendingQueue,'pending')}${state.conflicts.length?`<p class="biz-message callout callout-error error" role="alert">${svg.alert}<span>${state.conflicts.length} 项已维护记录与新原件冲突，旧修订已停止套用；请打开相应源记录重新核实。</span></p>`:''}</section><section id="dm-import" class="dm-section"><h2 tabindex="-1">接入新的结构化数据源</h2><p>可接入课程、会议、项目、评估材料等自有 CSV/JSON 数据，不受原三类资料限制。先检查结构，再指定唯一标识、字段映射和模型读取范围。</p><div class="dm-file-row"><input id="dm-file" type="file" accept=".csv,.json"><button type="button" class="secondary" data-dm="inspect">检查文件结构</button></div><div id="dm-import-preview"></div></section><section id="dm-history" class="dm-section"><h2 tabindex="-1">来源更新与变更记录</h2><p>${state.watch.enabled?`每 ${state.watch.interval_seconds} 秒检查本地工作簿；只处理变化的文件，不联网采集。`:'尚未启动本地文件检查。'}最近检查：${time(state.watch.last_check)}</p>${state.watch.error?`<p class="biz-message callout callout-error error" role="alert">${svg.alert}<span>${esc(state.watch.error)}</span></p>`:''}<details>${summaryHtml(`最近 ${state.versions.length} 个来源版本`)}${state.versions.map(v=>`<p class="dm-version">${esc(v.label)} · ${time(v.observed_at)}<br><code>${esc(v.sha256)}</code><br><a class="text-link" href="/api/data/source-file?database=${v.id}&version=${v.sha256}" download>下载该版本原始来源文件</a></p>`).join('')}</details><details id="dm-reviewed">${summaryHtml(`已审核的资料 · 共 ${reviewedQueue.total} 条`)}${queueMarkup(reviewedQueue,'reviewed')}</details><details>${summaryHtml(`最近 ${state.audit.length} 项操作记录`)}${state.audit.map(a=>`<article class="dm-audit"><p>${time(a.at)} · ${esc(a.action)}</p><p>${esc(a.target)}</p><details>${summaryHtml('查看依据与差异')}<p>${esc(a.detail)}</p></details></article>`).join('')}</details></section><section class="dm-section"><h2>本机存储与安全边界</h2><p>任务、对话、附件及审核记录保存到非同步的本机目录，可跨服务重启恢复。附件按指纹复用，原工作簿不复制为每个任务的全库快照。</p><p class="biz-muted">运行文件逻辑大小 ${Math.ceil(state.storage.database_bytes/1024)} KB；采用本机用户文件权限，尚未配置应用级静态加密。多人身份、独立审批与系统出口控制仍需部署时落实。</p><details class="aside-source-details">${summaryHtml('查看本机存储路径')}<p class="dm-path"><code>${esc(state.storage.path)}</code></p></details></section>`);
 }
 function proposal(p){
  return `<article class="dm-proposal"><h3>${esc(p.record_name||p.record_id||'整批资料更新')} · ${esc(state.datasets.find(d=>d.id===p.database)?.label||p.database)} · ${esc(p.field)}</h3><p class="biz-muted">记录 ${esc(p.record_id)} · ${time(p.created_at)} · ${{pending:'待审核',approved:p.kind==='source_check'?'已确认官网核查，档案原值未变':'已应用至平台维护层',rejected:'已退回'}[p.status]}</p><p><strong>原值</strong> ${esc(p.before)}</p>${p.kind==='source_check'?'<p><strong>官网核查：原值一致</strong>（与档案修订分开记录）</p>':`<p><strong>建议值</strong> ${esc(p.after)}</p>`}<p><strong>依据</strong> ${esc(p.reason)}</p>${p.change_count?`<p>${p.change_count} 条记录差异。请分批核对完整差异后再确认。</p><button type="button" class="text-link" data-dm="diff" data-id="${p.id}">分批查阅全部差异</button>`:''}<div class="biz-bottom">${p.status==='pending'?`<button type="button" class="primary" data-dm="approve" data-id="${p.id}">${p.kind==='source_check'?'确认官网核查记录':'确认并应用此字段修订'}</button><button type="button" class="secondary" data-dm="reject" data-id="${p.id}">退回</button>`:p.status==='approved'&&p.kind!=='source_check'?`<button type="button" class="text-link" data-dm="rollback" data-id="${p.id}">提出回退建议</button>`:''}</div></article>`;
 }
 async function source(db){
  const meta=state.datasets.find(d=>d.id===db);
  if(!meta)throw Error('数据源不存在');
  const r=await LocalDataPlatform.api('records',{database:db,page,query});
  records=new Map(r.records.map(x=>[x._id,x]));
  return frame(meta.label,'查阅数据源原始记录并提交待审核修订建议。',`${meta.custom?`<section class="dm-section"><h2>检查新版本</h2><p>同一数据源按唯一标识比较新增、修改与缺失记录，先形成整批差异，再人工确认。</p><div class="dm-file-row"><input id="dm-version-file" type="file" accept=".csv,.json"><label class="dm-check"><input id="dm-allow-deletions" type="checkbox"><span>将新文件中缺失的记录列入拟移除差异（默认保留）</span></label><button type="button" class="secondary" data-dm="stage-version" data-db="${db}">形成新版本差异</button></div></section>`:''}<details class="aside-source-details">${summaryHtml('查看源文件与当前版本指纹')}<p>${esc(meta.file)} · 当前版本 <code>${esc(meta.sha256).slice(0,16)}</code></p></details><div class="directory-toolbar"><form id="dm-search" class="search-controls editorial-search-bar" data-db="${db}"><span class="editorial-search-icon" aria-hidden="true">${svg.search}</span><input name="query" value="${esc(query)}" placeholder="检索本数据源记录" aria-label="检索本数据源"><button type="submit" class="primary">检索</button></form></div><div class="directory-status-bar"><p>共 ${r.total} 条 · 第 ${r.page} / ${r.pages} 页</p></div>${r.records.map(row=>`<article class="dm-record"><h2>${esc(row.values['教师']||row.values['姓名']||row.values['题名/项目/任职机构']||Object.values(row.values).find(v=>v)||row._id)}</h2><p class="biz-muted">${esc(row._id)} · 原来源记录序号 ${row._row}${row._maintained?' · 已人工维护':''}${row._maintenance_conflict?' · 原件已变化，旧维护值未套用':''}</p><details>${summaryHtml('展开资料与提出字段修订')}<div class="dm-fields">${Object.entries(row.values).map(([k,v])=>`<p><strong>${esc(k)}</strong>${esc(v||'未提供')}</p>`).join('')}</div><form class="dm-edit" data-record="${esc(row._id)}" data-db="${db}"><label><span>要修订的字段</span>${selectWrap(`<select name="field" required><option value="">请选择字段</option>${Object.keys(row.values).map(k=>`<option>${esc(k)}</option>`).join('')}</select>`)}</label><label><span>原值</span><textarea name="before" readonly rows="2"></textarea></label><label><span>建议值</span><textarea name="after" rows="3" maxlength="20000" required></textarea></label><label><span>可核依据</span><textarea name="reason" rows="2" required placeholder="注明核对材料、日期或更新依据"></textarea></label><button class="primary" type="submit">送入待审核队列</button></form></details></article>`).join('')}<div class="biz-bottom">${r.page>1?`<button type="button" class="secondary" data-dm="page" data-page="${r.page-1}" data-db="${db}">上一页</button>`:''}${r.page<r.pages?`<button type="button" class="secondary" data-dm="page" data-page="${r.page+1}" data-db="${db}">下一页</button>`:''}<a class="text-link" href="#data">返回数据维护</a></div>`,true);
 }
 async function mount(db){
  const token=++epoch;
  const snapshot=await api('maintenance');
  if(token!==epoch)return;
  state=snapshot;
  if(!db){
   const queues=await Promise.all([api('proposals?status=pending&page='+pendingPage),api('proposals?status=reviewed&page='+reviewedPage)]);
   if(token!==epoch)return;
   [pendingQueue,reviewedQueue]=queues;
   pendingPage=pendingQueue.page;
   reviewedPage=reviewedQueue.page;
  }
  const html=db?await source(db):dashboard();
  if(token===epoch)$('main').innerHTML=html;
 }
 function previewMarkup(){
  const opts=preview.fields.map(f=>`<option>${esc(f)}</option>`).join('');
  return `<form id="dm-register"><p>${preview.count} 条记录，${preview.fields.length} 个字段。请核对字段后登记，不会自动推测连接关系。</p><details>${summaryHtml(`预览前 ${preview.preview.length} 条记录`)}${preview.preview.map(r=>`<article class="dm-record">${Object.entries(r).map(([k,v])=>`<p><strong>${esc(k)}</strong> ${esc(v)}</p>`).join('')}</article>`).join('')}</details><label><span>数据源名称</span><input name="label" required maxlength="100"></label><label><span>唯一标识字段</span>${selectWrap(`<select name="key_field" required><option value="">必须选择非空且唯一的字段</option>${opts}</select>`)}</label>${[['person_field','人员字段'],['year_field','年度字段'],['category_field','分类字段']].map(([key,label])=>`<label><span>${label}</span>${selectWrap(`<select name="${key}"><option value="">不指定</option>${opts}</select>`)}</label>`).join('')}<fieldset><legend>允许模型读取的字段</legend><p class="biz-muted">默认不授权任何字段。仅勾选当前工作需要的字段；未勾选字段仍可供本机人工查阅。</p>${preview.fields.map(f=>`<label class="dm-check"><input type="checkbox" name="model_field" value="${esc(f)}"><span>${esc(f)}</span></label>`).join('')}</fieldset><label class="dm-check"><input type="checkbox" name="confirmed" required><span>我已核对结构、唯一标识与模型读取字段，同意登记为独立数据源。</span></label><button type="submit" class="primary">确认登记数据源</button></form>`;
 }

 document.addEventListener('change',e=>{if(e.target?.matches?.('.dm-edit select[name=field]')){const form=e.target.closest('form'),row=records.get(form.dataset.record),value=row.values[e.target.value]||'';form.elements.before.value=value;form.elements.after.value=value;}});
 document.addEventListener('submit',async e=>{
  const form=e.target;
  if(!['dm-search','dm-register'].includes(form?.id)&&!form?.classList?.contains?.('dm-edit'))return;
  e.preventDefault();
  try{
   const f=new FormData(form);
   if(form.id==='dm-search'){query=f.get('query');page=1;await mount(form.dataset.db);restoreFocus('#dm-search input[name="query"]');return;}
   if(form.id==='dm-register'){
    if(!preview||!importFile)throw Error('请先检查文件');
    const out=await api('sources',{...importFile,label:f.get('label'),key_field:f.get('key_field'),person_field:f.get('person_field'),year_field:f.get('year_field'),category_field:f.get('category_field'),model_fields:f.getAll('model_field'),expected_sha256:preview.sha256,confirm:!!f.get('confirmed')});
    LocalDataPlatform.state.catalog=await LocalDataPlatform.api('catalog');
    location.hash='source/'+out.id;
    return;
   }
   const meta=state.datasets.find(d=>d.id===form.dataset.db);
   await api('proposals',{database:form.dataset.db,record_id:form.dataset.record,field:f.get('field'),before:f.get('before'),after:f.get('after'),reason:f.get('reason'),version:meta.sha256});
   note('修订已进入待审核队列，当前记录尚未改变。');
  }catch(err){note(err,true);}
 });

 document.addEventListener('click',async e=>{
  const b=e.target?.closest?.('[data-dm]');
  if(!b||b.disabled)return;
  const a=b.dataset.dm;
  b.disabled=true;
  try{
   if(a==='scroll'){const sec=$(b.dataset.target);smoothScroll(sec);restoreFocus(sec?.querySelector?.('h2')||sec);return;}
   if(a==='refresh'){await mount(location.hash.startsWith('#source/')?location.hash.split('/')[1]:null);restoreFocus('[data-dm="refresh"], #main h1');return;}
   if(a==='queue-page'){
    if(b.dataset.kind==='reviewed')reviewedPage=Number(b.dataset.page);
    else pendingPage=Number(b.dataset.page);
    await mount();
    const target=$(b.dataset.kind==='reviewed'?'dm-reviewed':'dm-review');
    if(b.dataset.kind==='reviewed'&&target)target.open=true;
    smoothScroll(target);
    restoreFocus(target?.querySelector?.('h2, summary')||target);
    return;
   }
   if(a==='page'){page=Number(b.dataset.page);await mount(b.dataset.db);restoreFocus('[data-dm="page"], #main h1');return;}
   if(a==='stage-version'){const file=$('dm-version-file').files[0];if(!file||file.size>6*1024*1024)throw Error('请选择 6 MB 以内的 CSV/JSON 新版本');const base64=await new Promise((resolve,reject)=>{const r=new FileReader();r.onload=()=>resolve(r.result.split(',')[1]);r.onerror=()=>reject(Error('读取失败'));r.readAsDataURL(file);});await api('refresh',{database:b.dataset.db,name:file.name,base64,version:state.datasets.find(d=>d.id===b.dataset.db).sha256,allow_deletions:$('dm-allow-deletions').checked});location.hash='data';return;}
   if(a==='inspect'){const file=$('dm-file').files[0];if(!file)throw Error('请选择 CSV 或 JSON 文件');if(file.size>6*1024*1024)throw Error('文件超过 6 MB');importFile={name:file.name,base64:await new Promise((resolve,reject)=>{const r=new FileReader();r.onload=()=>resolve(r.result.split(',')[1]);r.onerror=()=>reject(Error('文件读取失败'));r.readAsDataURL(file);})};preview=await api('preview',importFile);$('dm-import-preview').innerHTML=previewMarkup();return;}
   if(a==='diff'){const d=await api('proposal?id='+encodeURIComponent(b.dataset.id)+'&page='+(b.dataset.page||1));$('dialog-title').textContent='来源更新差异 · 第 '+d.page+' / '+d.pages+' 页';$('dialog-body').innerHTML=d.changes.map(c=>`<article class="dm-record"><h3>${esc(c.id)} · ${!c.before?'新增':!c.after?'拟移除':'修改'}</h3><p>原记录：${esc(JSON.stringify(c.before))}</p><p>新记录：${esc(JSON.stringify(c.after))}</p></article>`).join('')+`<div class="biz-bottom">${d.page>1?`<button type="button" class="secondary" data-dm="diff" data-id="${d.id}" data-page="${d.page-1}">上一批</button>`:''}${d.page<d.pages?`<button type="button" class="secondary" data-dm="diff" data-id="${d.id}" data-page="${d.page+1}">下一批</button>`:''}</div>`;$('dialog-actions').innerHTML='<button type="button" class="secondary" data-local="close">关闭</button>';if(!$('dialog').open)$('dialog').showModal();return;}
   if(a==='approve'||a==='reject'){if(a==='approve'&&!confirm('确认审核此项修订或官网核查？修订仅应用至平台维护层；官网核查仅保存审核记录。原始来源保持只读。'))return;await api('review',{id:b.dataset.id,decision:a==='approve'?'approve':'reject',confirm:true});await mount();note(a==='approve'?'审核已保存；字段修订应用至维护层，官网核查保留原值。':'修订已退回并留存记录。');restoreFocus('#dm-review h2, #main h1');return;}
   if(a==='rollback'){await api('rollback',{id:b.dataset.id,reason:'本机操作人提出回退，请再次审核'});await mount();note('回退已形成新建议，人工确认前不会改变数据。');restoreFocus('#dm-review h2, #main h1');}
  }catch(err){note(err,true);}finally{if(b.isConnected!==false)b.disabled=false;}
 });
 return {mount};
})();
