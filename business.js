'use strict';
/* Task documents, never a chat transcript. Cloud processing requires explicit task consent. */
const BusinessWorkbench=(()=>{
 const L=()=>typeof LocalDataPlatform!=='undefined'?LocalDataPlatform:null;
 const esc=v=>L().esc(v);
 const friendlyError=err=>L()?.friendlyError?L().friendlyError(err):String(err?.message??err??'任务操作失败');
 const smoothScroll=(el,block='nearest')=>L()?.smoothScroll?L().smoothScroll(el,block):el?.scrollIntoView?.({behavior:'auto',block});
 const restoreFocus=(target,fallback)=>L()?.restoreFocus?L().restoreFocus(target,fallback):null;

 const names={faculty:'系内教师',works:'学术成果',alumni:'系友资料',experts:'外审专家'};
 const presets={
  general:'根据本次办理要求检索本系相关档案与科研成果资料，整理形成结构清晰的初稿，明确列出数据库尚未提供的待核事项。',
  report:'根据本次资料范围起草一份报告。先核对材料依据，明确列出数据库未提供的内容。',
  assessment:'根据评估要求整理学科评估材料。附有模板时逐项保留要求；没有模板时先整理内容提纲并确认口径。标明依据与待补内容，不推测缺失数据。',
  forms:'按所附空白表格或通知模板整理填报内容，保留原格式、公式及签字审批栏；缺少依据的项目列为待补，不虚构数据。',
  summary:'汇总指定年度的科研成果，区分论文、著作、项目、获奖及社会任职。按原表条目计数，说明口径；不自动跨教师去重。',
  update:'检查本次范围内的资料，提出需要人工核查的补充或更新建议，列出原记录依据；不得修改正式档案。'
 };
 const svg={
  chevronRight:'<svg class="summary-chevron" viewBox="0 0 16 16" aria-hidden="true"><path d="m6 4 4 4-4 4"/></svg>',
  arrowRight:'<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M3 8h10M9 4l4 4-4 4"/></svg>',
  alert:'<svg viewBox="0 0 16 16" aria-hidden="true"><circle cx="8" cy="8" r="6.5"/><path d="M8 5v3.5M8 11h.01"/></svg>',
  check:'<svg viewBox="0 0 16 16" aria-hidden="true"><path d="m3.5 8.5 3 3 6-6.5"/></svg>'
 };
 const summaryHtml=t=>`<summary>${svg.chevronRight}<span>${t}</span></summary>`;

 let current=null,status=null,poll=null,epoch=0,busy=false,dirty=false,previewURL=null,entryWorkflow='general',lastDownloadURL='',pendingHeaderReceipt='';

 async function request(path='',body){
  const ctrl=typeof AbortController==='function'?new AbortController():null;
  const timer=ctrl?setTimeout(()=>ctrl.abort(),20000):null;
  try{
   const r=await fetch('/api/business/'+path,{method:body?'POST':'GET',headers:body?{'Content-Type':'application/json','X-PKU-Workbench':'1'}:{},body:body?JSON.stringify(body):undefined,cache:'no-store',credentials:'same-origin',...(ctrl?{signal:ctrl.signal}:{})});
   const d=await r.json();
   if(!r.ok)throw Error(d.error||'任务操作失败');
   return d;
  }finally{
   if(timer)clearTimeout(timer);
  }
 }

 function statusBadgeHtml(stateKey,labelText,extraAttr=''){
  const iconHtml=stateKey==='error'?svg.alert:'';
  return `<span class="biz-status-badge" data-state="${esc(stateKey)}"${extraAttr}>${iconHtml}<span>${esc(labelText)}</span></span>`;
 }

 function note(message,error=false,kind=''){
  const text=message?friendlyError(message):'';
  const el=document.getElementById('biz-message');
  if(el){
   const variant=error?'callout-error error':kind==='success'?'callout-success success':kind==='warn'?'callout-warn warn':'callout-info';
   const iconHtml=!text?'':(error||kind==='warn')?svg.alert:kind==='success'?svg.check:'';
   el.textContent=text;
   if(text&&iconHtml)el.innerHTML=`${iconHtml}<span>${esc(text)}</span>`;
   else if(!text)el.innerHTML='';
   el.className=`biz-message callout ${variant}`;
   el.setAttribute?.('role',error?'alert':'status');
   el.hidden=!text;
   if(text)smoothScroll(el,'nearest');
  }
  const modalErr=document.getElementById('biz-word-modal-error');
  const dlg=document.getElementById('dialog');
  if(modalErr&&dlg?.open){
   modalErr.textContent=error?text:'';
   if(error&&text)modalErr.innerHTML=`${svg.alert}<span>${esc(text)}</span>`;
   else modalErr.innerHTML='';
   modalErr.hidden=!(error&&text);
  }
 }

 function setFieldError(fieldId,errId,msg){
  const text=friendlyError(msg);
  const field=document.getElementById(fieldId),errEl=document.getElementById(errId);
  if(field){
   field.setAttribute?.('aria-invalid','true');
   if(errId)field.setAttribute?.('aria-describedby',errId);
   field.focus?.();
   smoothScroll(field,'center');
  }
  if(errEl){
   errEl.textContent=text;
   errEl.innerHTML=`${svg.alert}<span>${esc(text)}</span>`;
   errEl.hidden=false;
  }else{
   note(text,true);
  }
 }

 function clearFieldError(fieldId,errId){
  const field=document.getElementById(fieldId),errEl=errId?document.getElementById(errId):null;
  if(field){
   field.removeAttribute?.('aria-invalid');
   field.removeAttribute?.('aria-describedby');
  }
  if(errEl){
   errEl.textContent='';
   errEl.innerHTML='';
   errEl.hidden=true;
  }
 }

 function setInlineReceipt(receiptId,msg,isError=false){
  const el=document.getElementById(receiptId);
  if(!el)return;
  if(!msg){
   el.textContent='';
   el.innerHTML='';
   el.className='biz-inline-receipt';
   el.setAttribute?.('role','status');
   return;
  }
  const text=isError?friendlyError(msg):String(msg);
  el.className='biz-inline-receipt'+(isError?' is-error':'');
  el.setAttribute?.('role',isError?'alert':'status');
  el.textContent=text;
  el.innerHTML=`${isError?svg.alert:svg.check}<span>${esc(text)}</span>`;
 }

 function clearAreaReceipts(...ids){
  for(const id of ids)setInlineReceipt(id,'');
 }

 function setButtonBusy(btn,isBusy,busyLabel='正在提交…'){
  if(!btn)return;
  const ds=(btn.dataset??={});
  if(isBusy){
   if(!ds.origLabel)ds.origLabel=btn.textContent||'';
   btn.disabled=true;
   btn.setAttribute?.('aria-busy','true');
   if(btn.textContent!==undefined)btn.textContent=busyLabel;
  }else{
   btn.disabled=false;
   btn.removeAttribute?.('aria-busy');
   if(ds.origLabel){
    btn.textContent=ds.origLabel;
    delete ds.origLabel;
   }
  }
 }

 const workflowMeta={
  general:{title:'新建材料任务',tab:'business',subtitle:'说明需要办理的文稿或填表工作，系统结合系内资料生成可编辑候选稿。'},
  summary:{title:'成果汇总',tab:'summary',subtitle:'无需模型等待，按起止年份直接导出近五年成果清单与年度科研统计表。'},
  forms:{title:'模板填报',tab:'forms',subtitle:'上传院系通知或空白表格模板（Word / Excel），核对后按原格式回填导出。'},
  report:{title:'报告写作',tab:'report',subtitle:'结合系内教师、系友与科研成果资料起草文字报告，缺项单列待核。'},
  tasks:{title:'任务记录',tab:'tasks',subtitle:'在办草稿与历史材料自动保存在本机，可随时继续核对、下载或归档。'},
  capabilities:{title:'功能与连接状态',tab:'capabilities',subtitle:'按当前数据挂载与模型连接实时显示可用模块，未接入项不显示为已完成。'},
  assessment:{title:'学科评估',tab:'assessment',subtitle:'按评估指标或模板整理学科评估材料，逐项标明依据与待补内容。'},
  update:{title:'资料核对',tab:'update',subtitle:'检查资料范围并提出需人工核实的更新建议，不直接改写正式档案。'}
 };

 const navTabs=[
  ['business','#business','新建材料任务'],
  ['summary','#summary','成果汇总'],
  ['forms','#forms','模板填报'],
  ['report','#report','报告写作'],
  ['tasks','#tasks','任务记录'],
  ['capabilities','#capabilities','功能与连接状态']
 ];

 function breadcrumbHtml(items){
  return `<nav class="breadcrumb" aria-label="面包屑">${items.map(([lbl,href],idx)=>idx<items.length-1&&href?`<a href="${href}">${esc(lbl)}</a><span aria-hidden="true">/</span>`:`<span aria-current="page">${esc(lbl)}</span>`).join('')}</nav>`;
 }

 function subnavHtml(activeTab){
  const extra=activeTab==='assessment'?[['assessment','#assessment','学科评估']]:activeTab==='update'?[['update','#business/update','资料核对']]:[];
  const items=[...navTabs,...extra];
  return `<nav class="biz-title-links" aria-label="业务子导航">${items.map(([id,href,label])=>`<a href="${href}"${activeTab===id?' aria-current="page"':''}>${esc(label)}</a>`).join('')}</nav>`;
 }

 function shell(body,{titleText,subtitleText,activeTab='',crumbs=null,rightHtml=''}){
  const trail=crumbs||[['首页','#home'],[titleText]];
  return `<div class="page-width inner-page biz-page biz-simple">${breadcrumbHtml(trail)}<header class="page-masthead biz-title"><div><h1>${esc(titleText)}</h1>${subtitleText?`<p class="page-subtitle">${subtitleText}</p>`:''}</div>${rightHtml}</header>${subnavHtml(activeTab)}<p id="biz-message" class="biz-message callout callout-info" role="status" hidden></p>${body}</div>`;
 }

 function recentRailMarkup(){
  return `<aside class="biz-composer-rail"><section id="biz-task-list" class="biz-recent" hidden><h2>最近任务</h2></section><details class="biz-entry-note">${summaryHtml('附件与导出说明')}<p>系统根据任务要求自动匹配系内相关资料，无需手动指定数据库。附件单份不超过 6 MB、合计不超过 12 MB；原文件不会被改动。</p></details></aside>`;
 }

 function composer(preset){
  entryWorkflow=Object.hasOwn(workflowMeta,preset)?preset:'general';
  const meta=workflowMeta[entryWorkflow];
  if(entryWorkflow==='summary'){
   const body=`<section id="biz-standard-forms" class="biz-std-section"><div class="state-block" role="status"><h2 class="state-block-title">正在读取标准制表数据…</h2><p class="state-block-desc">正在加载近五年成果清单与年度科研统计预览。</p></div></section>`;
   return shell(body,{titleText:meta.title,subtitleText:esc(meta.subtitle),activeTab:'summary'});
  }
  const isForms=entryWorkflow==='forms',isAssessment=entryWorkflow==='assessment',isReport=entryWorkflow==='report';
  const templated=isForms||isAssessment;
  const fileGroup=`<div class="biz-file-box${isForms?' biz-file-box-required':''}"><label class="biz-label" for="biz-files">${isForms?'上传待填模板文件（必选 · Word / Excel）':'附件（可选）'}</label><input id="biz-files" type="file" multiple accept=".docx,.xlsx,.pdf,.txt,.md,.csv,.json"${isForms?' aria-required="true"':''}><p class="biz-muted">${isForms?'请先选择待填的 .docx 或 .xlsx 空白表格模板（最多 6 份，单份不超过 6 MB）；未选择模板文件不能在此创建填报任务。':'支持 Word（.docx）与 Excel（.xlsx）原格式回填，PDF 供参考，最多 6 份附件。'}</p><div id="biz-file-list" class="biz-file-list"></div><p id="biz-files-error" class="field-error" role="alert" hidden></p></div>`;
  const exampleHint=presets[entryWorkflow]?`<div class="biz-example-bar"><span class="biz-muted">参考口径：${esc(presets[entryWorkflow])}</span><button type="button" class="secondary btn-compact" data-biz="preset" data-preset="${esc(entryWorkflow)}">填入示例口径</button></div>`:'';
  const instructionGroup=`<div class="biz-field-group"><label class="biz-label" for="biz-instruction">${isForms?'填报口径与补充要求（可选）':isReport?'报告主题、范围与字数要求':'任务要求'}</label><textarea id="biz-instruction" name="instruction" rows="5" maxlength="18000" placeholder="${isForms?'例如：按所附表格回填本系近三年社会服务概况，无确定依据的栏目留空并列清单。':'例如：整理某教师近五年的研究成果，写成一份约 800 字的报告；缺少的资料单独说明。'}"></textarea>${exampleHint}<p id="biz-instruction-error" class="field-error" role="alert" hidden></p></div>`;
  const introTitle=isForms?'先上传表格或通知模板，再按原格式回填':isReport?'说明报告主题与资料口径':isAssessment?'说明学科评估要求，可附指标模板':'直接说明需要完成的工作';
  const introDesc=isForms?'上传 Word 或 Excel 空白表格后，系统自动保留原表格结构、公式与签字审批栏回填；无模板起草请改用「新建材料任务」或「报告写作」。':'不需要先上传模板。系统按要求查找系内资料，形成候选稿后可在线修改并随时导出 Word。';
  const kicker=isForms?'模板回填专用入口':isReport?'文字报告起草':'自定义材料办理';
  const formInner=isForms?`${fileGroup}${instructionGroup}`:`${instructionGroup}${isReport?`<details class="biz-requirement">${summaryHtml('附加参考通知或提纲文件（可选）')}${fileGroup}</details>`:fileGroup}`;
  const formCard=`<div class="biz-composer-grid biz-composer-stack"><section class="biz-composer-card"><header class="biz-intro"><p class="biz-card-kicker">${kicker}</p><h2>${introTitle}</h2><p>${introDesc}</p></header><form id="biz-create" data-workflow="${entryWorkflow}" class="biz-simple-form" novalidate>${formInner}<div class="biz-bottom"><button class="primary" type="submit">${templated?'开始填写':'开始办理'}</button><span id="biz-create-receipt" class="biz-inline-receipt" role="status"></span><span>生成草稿后可随时下载 Word 初稿审阅。</span></div></form></section>${recentRailMarkup()}</div>`;
  return shell(formCard,{titleText:meta.title,subtitleText:esc(meta.subtitle),activeTab:meta.tab});
 }

 function sourceRefs(ids){
  return `<details class="biz-references">${summaryHtml(`核对依据 · ${ids.length} 项`)}${ids.map(id=>{const s=current.sources[id];if(!s)return '<p>用户提供的办理要求</p>';return s.values?`<p><strong>${esc(id)}</strong> · ${esc(names[s.database])} · ${esc(s.sheet)} 第 ${s.row} 行</p><p>${esc(Object.entries(s.values).filter(([,v])=>v!=='').map(([k,v])=>k+'：'+v).join('；'))}</p>`:`<p>${esc(id)} · 原表 ${s.total} 条；${esc(s.grain)}</p><p>${esc(JSON.stringify(s.groups||{}))}</p>`;}).join('')}</details>`;
 }

 function resultMarkup(){
  const r=current.result;
  const headerReceiptHtml=pendingHeaderReceipt?`<span id="biz-doc-header-receipt" class="biz-inline-receipt" role="status">${svg.check}<span>${esc(pendingHeaderReceipt)}</span></span>`:'<span id="biz-doc-header-receipt" class="biz-inline-receipt" role="status"></span>';
  if(!r)return `<section id="biz-empty-document-card" class="biz-empty-document"><div class="biz-doc-header"><div><span class="biz-doc-kicker">材料预览</span><h2 tabindex="-1">${current.state==='error'?'本次处理未完成':current.state==='running'?'正在整理材料与核对资料':current.conversation_state==='waiting_consent'?'请确认本任务发送范围':'等待开始处理'}</h2></div>${headerReceiptHtml}</div><p>${status.configured?'候选材料将在这里显示。需要补充要求时，使用页面下方的修改栏。':'要求已保存。配置模型连接后即可继续生成材料。'}</p>${!status.configured?'<div class="biz-empty-actions"><button type="button" class="primary" data-biz="model">配置模型连接</button></div>':''}<p class="biz-muted">当前要求及附件已经保存。</p></section>`;
  return `<section id="biz-document-card" class="biz-document"><input type="hidden" id="biz-result-title" value="${esc(r.title)}" maxlength="200"><header class="biz-doc-header"><div tabindex="-1" data-doc-focus="1"><span class="biz-doc-kicker">候选材料稿件 · 第 ${current.revision} 版</span></div>${headerReceiptHtml}</header>${!r.template_edits.length?`<div class="biz-material-copy">${r.sections.map(s=>`<section>${s.heading?`<h3>${esc(s.heading)}</h3>`:''}<p>${esc(s.text)}</p></section>`).join('')}</div>`:''}<details class="biz-manual">${summaryHtml('逐项核对与手工修改')}${r.sections.map((s,i)=>`<section class="biz-result-section"><input aria-label="第 ${i+1} 节标题" data-section-heading="${i}" value="${esc(s.heading)}" maxlength="300"><textarea aria-label="第 ${i+1} 节正文" data-section-text="${i}" rows="${Math.min(24,Math.max(5,s.text.split('\n').length+2))}" maxlength="40000">${esc(s.text)}</textarea>${sourceRefs(s.sources||[])}</section>`).join('')}${r.template_edits.length?`<section class="biz-form-section"><h2>模板填写内容</h2>${r.template_edits.map((e,i)=>`<article class="biz-edit"><h3>${esc(e.label||e.target)}</h3><p class="biz-muted">原内容</p><p class="biz-before">${esc(e.before)||'（空白）'}</p><label><span>填写内容</span><textarea id="biz-tedit-${i}" data-template-edit="${i}" data-value-type="${typeof e.after}" rows="3">${esc(e.after)}</textarea></label><p id="biz-tedit-error-${i}" class="field-error" role="alert" hidden></p><p>${esc(e.reason)}</p>${sourceRefs(e.sources||[])}</article>`).join('')}</section>`:''}</details>${['missing','questions'].map(k=>r[k].length?`<section class="biz-form-section biz-open-items"><h2>${k==='missing'?'材料缺口':'需要确认'}</h2><ul>${r[k].map(x=>`<li>${esc(x)}</li>`).join('')}</ul></section>`:'').join('')}${r.data_suggestions.length?`<section class="biz-form-section biz-suggestions"><h2>资料更新建议 · 未入库</h2>${r.data_suggestions.map(x=>`<article><p>${esc(x.text)}</p>${sourceRefs(x.sources||[])}</article>`).join('')}</section>`:''}<div class="biz-doc-actions"><div class="biz-bottom"><button type="button" class="primary" data-biz="approve">确认当前材料版本</button><button type="button" class="secondary" data-biz="save">保存草稿修改</button><button type="button" class="secondary biz-word-btn" data-biz="word-modal">下载 Word</button><span id="biz-doc-receipt" class="biz-inline-receipt" role="status"></span></div><p class="biz-muted">${current.approved?'当前版本已确认，可直接下载正式 Word 文档或已填写模板。':'点击「下载 Word」可随时导出初稿审阅；确认当前材料版本后，开放正式稿与已填原格式模板下载。'}</p></div></section>`;
 }

 function getActiveTitle(){
  if(!current)return '';
  return current.result?.title||current.templates?.[0]?.name||'材料任务详情';
 }

 function workspace(){
  const running=current.state==='running',done=!!current.result,progress=current.progress||{},needsConsent=status.external_allowed&&!current.cloud_allowed;
  const count=current.result?.template_edits.length||0;
  const badgeState=current.approved?'approved':current.state==='approved'?'review':current.state;
  const taskTitle=getActiveTitle()||'材料任务详情';
  const subText=`${esc(progress.detail||taskState(current))}${done?' · 第 '+current.revision+' 版 · '+(current.templates.length?count+' 处填写':current.result.sections.length+' 节内容'):''}`;
  const stepsHtml=`<nav class="biz-steps" aria-label="办理步骤"><span class="biz-step complete"><span class="biz-step-num">1</span><span>${current.templates.length?'提交材料':'提交要求'}</span></span><span class="biz-step-line is-complete" aria-hidden="true"></span><span class="biz-step ${current.approved?'complete':'active'}"${!current.approved?' aria-current="step"':''}><span class="biz-step-num">2</span><span>生成与核对</span></span><span class="biz-step-line${current.approved?' is-complete':''}" aria-hidden="true"></span><span class="biz-step${current.approved?' active':''}"${current.approved?' aria-current="step"':''}><span class="biz-step-num">3</span><span>确认下载</span></span></nav>`;
  const body=`${stepsHtml}<details class="biz-requirement">${summaryHtml('本次要求与附件')}<p>${esc(current.instruction)}</p>${current.templates.map(t=>`<p>${esc(t.name)} <button type="button" class="text-link" data-biz="template" data-file="${esc(t.id)}">查看原模板</button></p>`).join('')}</details>${current.outdated?`<div class="callout callout-warn">${svg.alert}<span>资料已更新，原任务保留旧依据。请从任务记录复用模板新建任务。</span></div>`:''}${current.error?`<div class="callout callout-error" role="alert">${svg.alert}<span>${esc(current.error)}</span></div>`:''}${needsConsent?`<section class="biz-consent-panel"><h2>确认本次资料使用范围</h2><p>当前连接为 ${esc(status.destination)}。本任务的要求、模板文字及授权资料检索结果会发送至该模型；原工作簿不直接上传。确认仅适用于本任务。</p><p>可检索资料：${current.scope.databases.map(x=>esc(names[x]||x)).join('、')||'无数据库访问'}。</p><label><input id="biz-cloud-ack" type="checkbox"><span>允许本任务上述内容发送至 ${esc(status.destination)}</span></label><p id="biz-consent-error" class="field-error" role="alert" hidden></p><div class="biz-bottom"><button type="button" class="primary" data-biz="consent">确认并开始处理</button><span id="biz-consent-receipt" class="biz-inline-receipt" role="status"></span></div></section>`:''}${done?`<section class="biz-output-preview"><div class="biz-bottom">${current.templates.filter(t=>t.kind==='docx'&&current.result.template_edits.some(e=>e.file_id===t.id)).map(t=>`<button type="button" class="secondary" data-biz="preview-output" data-file="${esc(t.id)}">预览填写后的 Word</button>`).join('')}<span id="biz-preview-receipt" class="biz-inline-receipt" role="status"></span><span>${current.result.output_checks?.length?'文件结构与填写位置已检查':'内容依据见逐项内容'}；分页请在预览中核对。</span></div><div id="biz-preview-host"></div></section>`:''}${resultMarkup()}<section class="biz-revision"><h2>${done?'补充或修改':'补充要求'}</h2><div class="biz-field-group"><label class="biz-label" for="biz-followup">本次修改要求</label><textarea id="biz-followup" rows="3" maxlength="18000" placeholder="例如：简介缩至 200 字，其余填写保持不变。" ${running?'disabled':''}></textarea><p id="biz-followup-error" class="field-error" role="alert" hidden></p></div><div class="biz-bottom">${current.state==='error'||current.state==='cancelled'||current.conversation_state==='waiting_model'?'<button type="button" class="primary" data-biz="retry-inline">继续未完成的填写</button>':''}<button type="button" class="secondary" data-biz="followup" ${running?'disabled':''}>${done?'提交修改':'提交要求'}</button>${running?'<button type="button" class="text-link" data-biz="cancel">停止处理</button>':''}<button type="button" class="text-link" data-ai="resume-task" data-task="${current.id}">展开完整对话</button><span id="biz-followup-receipt" class="biz-inline-receipt" role="status"></span></div></section>${current.approved?`<section id="biz-downloads-card" class="biz-downloads"><h2 tabindex="-1">下载已确认材料</h2><div class="biz-export">${current.templates.filter(t=>current.result.template_edits.some(e=>e.file_id===t.id)).map(t=>`<a href="/api/business/tasks/${current.id}/export?kind=template&file_id=${t.id}" download>下载已填写模板：${esc(t.name)}</a>`).join('')}<a href="/api/business/tasks/${current.id}/export?kind=docx" download>下载报告 Word</a><a href="/api/business/tasks/${current.id}/export?kind=evidence" download>下载核对依据</a></div></section>`:''}<details class="biz-task-record">${summaryHtml('办理记录与存档')}<p class="biz-muted">办理阶段、对话及附件自动保存，可关闭页面后继续。</p><ol class="biz-events">${current.events.slice(-12).map(e=>`<li><time>${esc(e.time)}</time>${esc(e.text)}</li>`).join('')}</ol><div class="biz-record-actions"><button type="button" class="text-link" data-biz="remove" ${running?'disabled':''}>存档此任务</button><button type="button" class="text-link" data-biz="refresh-status">刷新状态</button></div></details>`;
  return shell(body,{titleText:taskTitle,subtitleText:subText,activeTab:'',crumbs:[['首页','#home'],['任务记录','#tasks'],[taskTitle]],rightHtml:statusBadgeHtml(badgeState,taskState(current))});
 }

 function paint(){
  dirty=false;
  document.getElementById('main').innerHTML=workspace();
  const tTitle=getActiveTitle();
  if(tTitle&&typeof document!=='undefined')document.title=`${tTitle} · 社会学系综合事务平台`;
  if(current.state==='running')document.querySelectorAll('.biz-document input,.biz-document textarea,.biz-document button').forEach(e=>{e.disabled=true;});
 }

 function taskState(t){return t.state==='approved'&&!t.approved?'待核对':({prepared:'已准备',running:'处理中',review:'待核对',approved:'已确认',error:'未完成',cancelled:'已取消'}[t.state]||t.state);}

 async function taskCenter(filter='all'){
  const data=await request('architecture');
  const allTasks=Array.isArray(data?.tasks)?data.tasks:[];
  const list=allTasks.filter(t=>filter==='archive'?t.archived:!t.archived&&(filter==='all'||(filter==='review'?t.state==='review'||t.state==='approved'&&!t.approved:t.state===filter)));
  const filtersHtml=`<div class="biz-task-filters" role="group" aria-label="任务状态筛选">${[['all','全部'],['prepared','已准备'],['running','处理中'],['review','待核对'],['approved','已确认'],['error','未完成'],['archive','历史存档']].map(([id,label])=>`<button type="button" class="biz-task-filter-btn${filter===id?' is-active':''}" aria-pressed="${filter===id}" data-biz="filter-tasks" data-state="${id}">${label}</button>`).join('')}</div>`;
  const emptyTitle=filter==='archive'?'当前没有历史存档任务':'当前没有这一状态的任务';
  const emptyDesc=filter==='archive'?'在办任务归档后将保存在此处，可随时恢复办理或复用要求。':'可先提出办理要求或上传空白模板，创建新的材料任务。';
  const emptyHtml=`<div class="state-block" role="status"><h2 class="state-block-title">${emptyTitle}</h2><p class="state-block-desc">${emptyDesc}</p><div class="state-block-actions">${filter!=='all'?'<button type="button" class="secondary" data-biz="filter-tasks" data-state="all">查看全部任务</button>':''}<a class="primary" href="#business">新建材料任务</a></div></div>`;
  const listHtml=list.length?`<div class="biz-task-list">${list.map(t=>{const st=t.archived?'archived':t.state==='approved'&&!t.approved?'review':t.state;return `<article class="biz-task-entry"><div class="biz-task-main"><div class="biz-task-top">${statusBadgeHtml(st,(t.archived?'已存档 · ':'')+taskState(t))}<span class="biz-task-meta">${t.templates} 份附件 · 第 ${t.revision} 版${t.chat_id?' · 已保存办理记录':''}</span></div><h3><a href="#business/${t.id}">${esc(t.instruction)}</a></h3></div><div class="biz-task-ops"><a class="primary btn-compact biz-task-open" href="#business/${t.id}"><span>${t.state==='review'?'核对材料':'打开任务'}</span>${svg.arrowRight}</a><div class="biz-task-secondary"><button type="button" class="secondary btn-compact" data-biz="clone" data-task="${t.id}">复用要求与附件</button>${t.chat_id?`<button type="button" class="secondary btn-compact" data-ai="open-session" data-session="${t.chat_id}">继续对话</button>`:''}<button type="button" class="secondary btn-compact" data-biz="${t.archived?'restore':'archive'}" data-task="${t.id}">${t.archived?'恢复办理':'存档'}</button></div></div></article>`;}).join('')}</div>`:emptyHtml;
  return shell(`<section class="biz-center">${filtersHtml}${listHtml}</section>`,{titleText:workflowMeta.tasks.title,subtitleText:esc(workflowMeta.tasks.subtitle),activeTab:'tasks'});
 }

 async function capabilityPage(){
  const data=await request('architecture'),states={ready:'可使用',prepare_only:'可准备任务 · 模型待配置',missing_data:'缺少数据源',manual_only:'手动更新'},need={experts:'独立专家库',socdb:'只读整合数据库',courses:'课程清单',availability:'教师可用时段',rooms:'教室清单',scheduler:'定时任务执行器'};
  const body=`<section class="biz-center"><div class="biz-capability-grid biz-capability-stack">${data.modules.map(m=>`<article class="biz-capability"><header><h3><a class="card-stretch-link" href="${esc(m.route)}">${esc(m.label)}</a></h3><span class="biz-status-badge" data-cap-state="${esc(m.state)}">${states[m.state]}</span></header><p>${esc(m.behavior)}</p>${m.missing.length?`<p class="biz-muted">待接入：${m.missing.map(x=>esc(need[x]||x)).join('、')}</p>`:''}</article>`).join('')}</div><div class="biz-cap-bottom biz-cap-stack"><section class="biz-cap-panel"><h2>材料处理流程</h2><ol class="biz-flow-list">${data.flow.map(x=>`<li>${esc(x)}</li>`).join('')}</ol></section><section class="biz-cap-panel"><h2>模型与数据边界</h2><p class="biz-cap-model">${data.model.configured?esc(data.model.destination)+' · '+esc(data.model.model_label||data.model.model)+(data.model.reasoning_effort?'（'+esc(data.model.reasoning_effort)+'）':''):esc(data.model.connection_message)}</p><p>正式工作簿只读。任务、附件与审核记录持久保存在本机；本地源文件按周期检查。</p><p>选择 DeepSeek 官方 API 或 Codex 后，任务文字经受控接口发送至云端，逐任务确认发送范围。</p><button type="button" class="secondary" data-biz="model">打开模型连接设置</button></section></div></section>`;
  return shell(body,{titleText:workflowMeta.capabilities.title,subtitleText:'功能模块与实际状态按当前数据连接与模型配置实时计算。',activeTab:'capabilities'});
 }

 async function fetchTask(id){
  let t=await request('tasks/'+encodeURIComponent(id));
  if(t.auto_preview_allowed===true&&t.candidate_message_id&&!t.outdated&&!t.archived){
   await InternalAssistant.api('sessions/'+t.chat_id+'/apply',{message_id:t.candidate_message_id,revision:t.revision,preview_only:true});
   t=await request('tasks/'+encodeURIComponent(id));
  }
  return t;
 }
 async function syncFromChat(id,receiptResolver=null){
  if(!current||current.id!==id||!location.hash.startsWith('#business/'))return;
  if(dirty)return;
  const prevRev=current.revision||0;
  current=await fetchTask(id);
  if(typeof receiptResolver==='function')pendingHeaderReceipt=receiptResolver(current,prevRev)||'';
  else if(typeof receiptResolver==='string')pendingHeaderReceipt=receiptResolver;
  paint();
  const dlg=document.getElementById('dialog');
  if(dlg?.open&&(document.querySelector?.('.biz-word-modal')||document.getElementById('dialog-body')?.innerHTML?.includes('biz-word-modal')))wordModal();
  clearTimeout(poll);
  schedule(epoch);
 }
 async function prepareForChat(id){if(current?.id===id&&dirty&&current.result){await save(false);dirty=false;}}

 document.addEventListener('input',e=>{
  if(e.target?.closest?.('.biz-document'))dirty=true;
  const id=e.target?.id;
  if(id==='biz-instruction')clearFieldError('biz-instruction','biz-instruction-error');
  else if(id==='biz-followup')clearFieldError('biz-followup','biz-followup-error');
  else if(id==='std-tl-start'||id==='std-tl-end'){clearFieldError('std-tl-start','std-tl-start-err');clearFieldError('std-tl-end','std-tl-end-err');}
  else if(id==='std-tl-person')clearFieldError('std-tl-person','std-tl-person-err');
  else if(id==='std-as-start'||id==='std-as-end'){clearFieldError('std-as-start','std-as-start-err');clearFieldError('std-as-end','std-as-end-err');}
  else if(e.target?.dataset?.templateEdit!==undefined)clearFieldError(id,`biz-tedit-error-${e.target.dataset.templateEdit}`);
 });

 function renderStandardForms(std){
  const host=document.getElementById('biz-standard-forms');
  if(!host)return;
  if(!std?.available||!Array.isArray(std.forms)||!std.forms.length){
   host.hidden=false;
   host.innerHTML=`<div class="state-block" role="status"><h2 class="state-block-title">标准确定性制表尚未就绪</h2><p class="state-block-desc">当前未检测到整合数据库，暂无法直接导出标准汇总表；可前往新建材料任务按工作簿汇总。</p><div class="state-block-actions"><a class="primary" href="#business">新建材料任务</a></div></div>`;
   return;
  }
  host.hidden=false;
  const fmt=n=>Number(n||0).toLocaleString('en-US');
  const otherText=obj=>{const entries=Object.entries(obj||{});return entries.length?`另含单列类别：${entries.map(([k,v])=>`${esc(k)} ${fmt(v)} 条`).join('、')}（不计入五类合计）`:'';};
  const tForm=std.forms.find(f=>f.id==='teacher_list'),aForm=std.forms.find(f=>f.id==='annual_stats');
  const tTotals=aForm?.preview?.totals||{};
  const tOther=otherText(tForm?.preview?.other_categories),aOther=otherText(aForm?.preview?.other_categories);
  host.innerHTML=`<header class="biz-std-head"><div><p class="biz-card-kicker">常用标准报表 · 即点即导</p><h2>标准确定性制表（一键导出 Excel / Word）</h2><p class="biz-muted">直接汇总已核整合资料库记录，自动附完整成果明细表与核对单。</p></div></header><div class="biz-std-grid biz-std-stack">${tForm?`<article class="biz-std-card"><header class="biz-std-card-head"><h3>${esc(tForm.label)}</h3><span class="biz-std-range">${tForm.default_start}–${tForm.default_end} 默认预览</span></header><p class="biz-muted">${esc(tForm.grain)}</p><div class="biz-std-metrics"><div><strong>${fmt(tForm.preview.people_count)}</strong> <span>位教师</span></div><div><strong>${fmt(tForm.preview.selected_count)}</strong> <span>条记录</span></div><div><strong>${fmt(tForm.preview.unique_work_count)}</strong> <span>项去重作品</span></div></div><p class="biz-std-footnote">未注明时间排除 ${fmt(tForm.preview.excluded_missing_time_count)} 条${tOther?' · '+tOther:''}</p><div class="biz-std-controls"><div class="biz-std-field"><label for="std-tl-start">起始年</label><input id="std-tl-start" type="number" min="1900" max="2200" value="${tForm.default_start}"><p id="std-tl-start-err" class="field-error" role="alert" hidden></p></div><div class="biz-std-field"><label for="std-tl-end">结束年</label><input id="std-tl-end" type="number" min="1900" max="2200" value="${tForm.default_end}"><p id="std-tl-end-err" class="field-error" role="alert" hidden></p></div><div class="biz-std-field biz-std-person"><label for="std-tl-person">指定教师（留空为全系）</label><input id="std-tl-person" type="text" maxlength="300" placeholder="输入教师姓名"><p id="std-tl-person-err" class="field-error" role="alert" hidden></p></div></div><div class="biz-bottom"><button class="primary" type="button" data-biz="std-export" data-form="teacher_list" data-format="xlsx">导出 Excel</button><button class="secondary" type="button" data-biz="std-export" data-form="teacher_list" data-format="docx">导出 Word</button><span id="std-tl-receipt" class="biz-inline-receipt" role="status"></span></div></article>`:''}${aForm?`<article class="biz-std-card"><header class="biz-std-card-head"><h3>${esc(aForm.label)}</h3><span class="biz-std-range">${aForm.default_start}–${aForm.default_end} 默认预览</span></header><p class="biz-muted">${esc(aForm.grain)}</p><div class="biz-std-chips"><div><span>论文</span><strong>${fmt(tTotals['论文条目数'])} <em>条</em> / ${fmt(tTotals['论文作品数'])} <em>作品</em></strong></div><div><span>著作</span><strong>${fmt(tTotals['著作条目数'])} <em>条</em> / ${fmt(tTotals['著作作品数'])} <em>作品</em></strong></div><div><span>科研项目</span><strong>${fmt(tTotals['科研项目条目数'])} <em>条</em> / ${fmt(tTotals['科研项目作品数'])} <em>作品</em></strong></div><div><span>获奖</span><strong>${fmt(tTotals['获奖条目数'])} <em>条</em> / ${fmt(tTotals['获奖作品数'])} <em>作品</em></strong></div><div><span>社会任职</span><strong>${fmt(tTotals['社会任职条目数'])} <em>条</em></strong></div></div>${aOther?`<p class="biz-std-footnote">${aOther}</p>`:''}<div class="biz-std-controls"><div class="biz-std-field"><label for="std-as-start">起始年</label><input id="std-as-start" type="number" min="1900" max="2200" value="${aForm.default_start}"><p id="std-as-start-err" class="field-error" role="alert" hidden></p></div><div class="biz-std-field"><label for="std-as-end">结束年</label><input id="std-as-end" type="number" min="1900" max="2200" value="${aForm.default_end}"><p id="std-as-end-err" class="field-error" role="alert" hidden></p></div></div><div class="biz-bottom"><button class="primary" type="button" data-biz="std-export" data-form="annual_stats" data-format="xlsx">导出 Excel</button><span id="std-as-receipt" class="biz-inline-receipt" role="status"></span></div></article>`:''}</div>${std.source_file?`<details class="biz-task-record">${summaryHtml('查看制表数据源标识')}<p class="biz-muted">整合库文件：<code>${esc(std.source_file)}</code></p></details>`:''}`;
 }

 async function mount(parts,preset){
  clearTimeout(poll);
  const token=++epoch;
  pendingHeaderReceipt='';
  const id=parts[1];
  if(preset==='tasks'||preset==='capabilities'){
   current=null;
   entryWorkflow=preset;
   const filter=new URLSearchParams(location.hash.split('?')[1]||'').get('state')||'all';
   const html=preset==='tasks'?await taskCenter(filter):await capabilityPage();
   if(token!==epoch)return;
   document.getElementById('main').innerHTML=html;
   return;
  }
  status=await request('status');
  if(!LocalDataPlatform.state?.catalog){
   LocalDataPlatform.state.catalog=await LocalDataPlatform.api('catalog');
  }
  for(const d of (LocalDataPlatform.state?.catalog?.databases||[]))names[d.id]=LocalDataPlatform.labels?.[d.id]||d.label;
  if(token!==epoch)return;
  if(id&&id!=='update'){
   current=await fetchTask(id);
   if(token!==epoch)return;
   paint();
   schedule(token);
  }else{
   current=null;
   const targetPreset=id==='update'?'update':preset;
   document.getElementById('main').innerHTML=composer(targetPreset);
   if(targetPreset==='summary'){
    try{
     const std=await request('standard-forms/summary');
     if(token===epoch)renderStandardForms(std);
    }catch(_){
     if(token===epoch)renderStandardForms({available:false});
    }
    return;
   }
   const tasks=await request('tasks');
   if(token!==epoch)return;
   const tl=document.getElementById('biz-task-list');
   if(tl){
    tl.hidden=false;
    const activeTasks=(Array.isArray(tasks)?tasks:[]).filter(t=>!t.archived).slice(0,4);
    tl.innerHTML='<h2>最近任务</h2>'+(activeTasks.length?`<ul class="biz-recent-list">${activeTasks.map(t=>{const st=t.state==='approved'&&!t.approved?'review':t.state;return `<li><a href="#business/${t.id}"><span class="biz-recent-title">${esc(t.instruction.slice(0,42))}${t.instruction.length>42?'…':''}</span>${statusBadgeHtml(st,taskState(t))}</a></li>`;}).join('')}</ul><a class="biz-recent-more" href="#tasks"><span>查看全部任务记录</span>${svg.arrowRight}</a>`:'<p class="biz-muted">尚无材料任务。提交要求后将自动保留在此处。</p>');
   }
  }
 }

 function schedule(token){
  if(current?.state!=='running')return;
  poll=setTimeout(async()=>{
   if(token!==epoch||!location.hash.startsWith('#business/'))return;
   try{
    const t=await fetchTask(current.id);
    if(token!==epoch)return;
    current=t;
    if(!dirty)paint();
    schedule(token);
   }catch(e){note(friendlyError(e),true);}
  },1800);
 }

 function collect(){
  const result=structuredClone(current.result);
  const titleEl=document.getElementById('biz-result-title');
  if(titleEl&&titleEl.value)result.title=titleEl.value;
  document.querySelectorAll('[data-section-heading]').forEach(e=>{result.sections[+e.dataset.sectionHeading].heading=e.value;});
  document.querySelectorAll('[data-section-text]').forEach(e=>{result.sections[+e.dataset.sectionText].text=e.value;});
  document.querySelectorAll('[data-template-edit]').forEach(e=>{
   const idx=+e.dataset.templateEdit;
   const value=e.dataset.valueType==='number'?Number(e.value):e.value;
   if(e.dataset.valueType==='number'&&(!e.value.trim()||!Number.isFinite(value))){
    setFieldError(`biz-tedit-${idx}`,`biz-tedit-error-${idx}`,'数值填写内容应为有效数字');
    const err=Error('数值填写内容应为有效数字');
    err.fieldHandled=true;
    throw err;
   }
   result.template_edits[idx].after=value;
  });
  return result;
 }

 async function save(approve=false){current=await request('tasks/'+current.id+'/review',{revision:current.revision,result:collect(),approve});}
 function dialog(title,html){document.getElementById('dialog-title').textContent=title;document.getElementById('dialog-body').innerHTML=html;document.getElementById('dialog-actions').innerHTML='<button type="button" class="secondary" data-local="close">关闭</button>';document.getElementById('dialog').showModal();}

 async function triggerDownload(url,fallbackName='材料稿件.docx'){
  lastDownloadURL=url;
  if(typeof fetch==='function'&&typeof URL!=='undefined'&&typeof URL.createObjectURL==='function'){
   const r=await fetch(url,{cache:'no-store',credentials:'same-origin'});
   if(!r.ok){let err='文档下载失败';try{err=(await r.json()).error||err;}catch(_){}throw Error(err);}
   const blob=await r.blob();
   const cd=r.headers?.get?.('Content-Disposition')||'';
   const m=cd.match(/filename\*=UTF-8''([^;]+)/i);
   const fname=m?decodeURIComponent(m[1]):fallbackName;
   const blobUrl=URL.createObjectURL(blob);
   const a=document.createElement('a');
   a.href=blobUrl;a.download=fname;
   document.body?.append?.(a);
   a.click?.();
   a.remove?.();
   setTimeout(()=>URL.revokeObjectURL(blobUrl),1000);
   return fname;
  }
  if(typeof document.createElement==='function'){
   const a=document.createElement('a');
   a.href=url;a.download='';
   document.body?.append?.(a);
   a.click?.();
   a.remove?.();
  }
  return fallbackName;
 }

 function currentDraftSnapshot(){
  const r=current.result;
  const titleEl=document.getElementById('biz-result-title');
  const docTitle=(titleEl&&titleEl.value)||r.title||current.templates[0]?.name||'材料稿件';
  const headingEls=[...document.querySelectorAll('[data-section-heading]')];
  const textEls=[...document.querySelectorAll('[data-section-text]')];
  const sections=(r.sections||[]).map((s,i)=>({
   heading:headingEls[i]?headingEls[i].value:(s.heading||''),
   text:textEls[i]?textEls[i].value:(s.text||'')
  }));
  const charCount=sections.reduce((n,s)=>n+String((s.heading||'')+(s.text||'')).replace(/\s+/g,'').length,0);
  return {docTitle,sectionCount:sections.length,charCount};
 }

 function wordModal(){
  if(!current?.result)return;
  const r=current.result,{docTitle,sectionCount,charCount}=currentDraftSnapshot();
  const fmt=n=>Number(n||0).toLocaleString('en-US');
  const openCount=(r.missing?.length||0)+(r.questions?.length||0);
  const filledTemplates=current.templates.filter(t=>r.template_edits?.some(e=>e.file_id===t.id));
  const isConfirmed=Boolean(current.approved&&!dirty);
  const statusLabel=isConfirmed?'已确认版本':'审阅初稿';
  const statsParts=[`第 ${current.revision} 版 · ${statusLabel}`,...(sectionCount?[`${fmt(sectionCount)} 个章节`,`正文字数 ${fmt(charCount)} 字`]:(r.template_edits?.length?['模板填写核对稿']:[`${fmt(sectionCount)} 个章节`,`正文字数 ${fmt(charCount)} 字`]))];
  if(r.template_edits?.length)statsParts.push(`${fmt(r.template_edits.length)} 处表格回填`);
  const actionsHtml=isConfirmed
   ?`<div class="biz-word-actions"><button type="button" class="primary" data-biz="download-word-final">下载正式 Word（.docx）</button>${filledTemplates.map(t=>`<a class="secondary biz-modal-dl-link" href="/api/business/tasks/${encodeURIComponent(current.id)}/export?kind=template&file_id=${encodeURIComponent(t.id)}" download>下载已填写模板：${esc(t.name)}</a>`).join('')}<a class="secondary biz-modal-dl-link" href="/api/business/tasks/${encodeURIComponent(current.id)}/export?kind=evidence" download>下载核对依据</a></div>`
   :`<div class="biz-word-actions"><button type="button" class="primary" data-biz="download-word-draft">下载 Word 初稿（.docx）</button><button type="button" class="secondary" data-biz="approve-and-download-word">确认版本并下载正式 Word</button></div>${filledTemplates.length?'<p class="biz-word-hint">注：已回填的原格式模板文件将在点击确认版本后开放下载。</p>':''}`;
  dialog('下载 Word 文档',`<div class="biz-word-modal"><div class="biz-word-summary"><div class="biz-word-head"><h3>${esc(docTitle)}</h3>${statusBadgeHtml(isConfirmed?'approved':'review',statusLabel)}</div><p class="biz-word-stats">${statsParts.map(esc).join(' · ')}</p></div><label class="biz-word-option"><input type="checkbox" id="biz-word-include-open"><span>在文末附“材料缺口与待确认事项”${openCount?`（当前共 ${fmt(openCount)} 项）`:''}</span></label><p id="biz-word-modal-error" class="biz-message callout callout-error error" role="alert" hidden></p>${actionsHtml}</div>`);
 }

 async function preview(file,page=1){
  const t=await request('tasks/'+current.id+'/template?file_id='+encodeURIComponent(file)+'&page='+page);
  dialog('模板内容 · '+t.name,`<p>第 ${t.page} / ${t.pages} 页，共 ${t.total} 个位置。这里只检查原模板，没有填写或修改。</p>${t.items.map(i=>`<article class="biz-template-position"><strong>${esc(i.target)}${i.editable?'':' · 只读'}</strong><p>${esc(i.before)||'（空白）'}</p></article>`).join('')}<div class="biz-bottom">${page>1?`<button type="button" class="secondary" data-biz="template" data-file="${file}" data-page="${page-1}">上一页</button>`:''}${page<t.pages?`<button type="button" class="secondary" data-biz="template" data-file="${file}" data-page="${page+1}">下一页</button>`:''}</div>`);
 }

 document.addEventListener('change',e=>{
  if(e.target?.id==='biz-files'){
   clearFieldError('biz-files','biz-files-error');
   clearFieldError('biz-instruction','biz-instruction-error');
   setInlineReceipt('biz-create-receipt','');
   const listEl=document.getElementById('biz-file-list');
   if(listEl)listEl.innerHTML=Array.from(e.target.files||[]).map(f=>`<p>${esc(f.name)} <span>${Math.ceil(f.size/1024)} KB</span></p>`).join('');
  }else if(e.target?.id==='biz-cloud-ack'){
   clearFieldError('biz-cloud-ack','biz-consent-error');
   setInlineReceipt('biz-consent-receipt','');
  }
 });

 document.addEventListener('submit',async e=>{
  if(e.target?.id!=='biz-create')return;
  e.preventDefault();
  if(busy)return;
  clearFieldError('biz-instruction','biz-instruction-error');
  clearFieldError('biz-files','biz-files-error');
  setInlineReceipt('biz-create-receipt','');
  note('');
  const workflow=e.target.dataset.workflow||'general';
  const f=new FormData(e.target),files=[...(document.getElementById('biz-files')?.files||[])];
  const rawInstruction=String(f.get('instruction')||'').trim();
  if(workflow==='forms'&&!files.length){
   setFieldError('biz-files','biz-files-error','请先上传待填报的 Word 或 Excel 模板文件');
   return;
  }
  if(!rawInstruction&&!files.length){
   setFieldError('biz-instruction','biz-instruction-error','请填写任务要求，或上传待处理的模板文件');
   return;
  }
  if(files.length>6||files.some(x=>x.size>6*1024*1024)||files.reduce((n,x)=>n+x.size,0)>12*1024*1024){
   setFieldError('biz-files','biz-files-error','附件超过限制（最多 6 份，单份不超过 6 MB，合计不超过 12 MB）');
   return;
  }
  busy=true;
  const b=e.target.querySelector('[type=submit]');
  setButtonBusy(b,true);
  try{
   const templates=[];
   for(const file of files){
    const base64=await new Promise((resolve,reject)=>{const reader=new FileReader();reader.onload=()=>resolve(reader.result.split(',')[1]);reader.onerror=()=>reject(Error('文件读取失败'));reader.readAsDataURL(file);});
    templates.push({name:file.name,base64});
   }
   const effectiveInstruction=rawInstruction||(workflow==='forms'?presets.forms:'请阅读所附模板，检索已授权资料并协助完成；缺少工作要求时先向我确认。');
   const task=await request('tasks',{instruction:effectiveInstruction,templates,workflow});
   location.hash='business/'+task.id;
   if(typeof InternalAssistant!=='undefined')await InternalAssistant.startForTask(task.id,task.instruction,false);
   await mount(['business',task.id]);
   restoreFocus('#main h1');
  }catch(err){
   setInlineReceipt('biz-create-receipt',friendlyError(err),true);
   setButtonBusy(b,false);
   restoreFocus(b);
  }finally{busy=false;}
 });

 function receiptIdForAction(action,btn){
  if(action==='followup'||action==='retry-inline')return 'biz-followup-receipt';
  if(action==='save'||action==='approve')return 'biz-doc-receipt';
  if(action==='consent')return 'biz-consent-receipt';
  if(action==='preview-output')return 'biz-preview-receipt';
  if(action==='std-export')return (btn?.dataset?.form==='annual_stats'?'std-as':'std-tl')+'-receipt';
  return '';
 }

 document.addEventListener('click',async e=>{
  const b=e.target?.closest?.('[data-biz]');
  if(!b||b.disabled)return;
  const action=b.dataset.biz;
  if(action==='preset'){
   const ta=document.getElementById('biz-instruction');
   if(ta){
    ta.value=presets[b.dataset.preset]||'';
    clearFieldError('biz-instruction','biz-instruction-error');
    ta.focus?.();
   }
   return;
  }
  if(action==='model'){await InternalAssistant.showSettings();return;}
  if(action==='word-modal'){wordModal();return;}
  if(busy)return;

  if(action==='filter-tasks'){
   const st=b.dataset.state||'all';
   const nextHash=st==='all'?'tasks':'tasks?state='+encodeURIComponent(st);
   const prevHash=location.hash;
   location.hash=nextHash;
   if(prevHash==='#'+nextHash||prevHash===nextHash||!(typeof window!=='undefined'&&'onhashchange' in window)){
    await mount(['business'],'tasks');
   }
   restoreFocus(`.biz-task-filters button[data-state="${st}"]`);
   return;
  }

  const targetReceiptId=receiptIdForAction(action,b);
  if(targetReceiptId)setInlineReceipt(targetReceiptId,'');
  if(['followup','retry-inline','save','approve','consent'].includes(action)){
   pendingHeaderReceipt='';
   setInlineReceipt('biz-doc-header-receipt','');
   note('');
  }

  if(action==='consent'){
   clearFieldError('biz-cloud-ack','biz-consent-error');
   if(!document.getElementById('biz-cloud-ack')?.checked){
    setFieldError('biz-cloud-ack','biz-consent-error','请先勾选确认本次资料发送范围');
    return;
   }
  }
  if(action==='followup'){
   clearFieldError('biz-followup','biz-followup-error');
   const text=(document.getElementById('biz-followup')?.value||'').trim();
   if(!text){
    setFieldError('biz-followup','biz-followup-error','请填写修改要求后再提交');
    return;
   }
  }
  if(action==='std-export'){
   const f=b.dataset.form,pre=f==='annual_stats'?'std-as':'std-tl',maxSpan=f==='annual_stats'?100:50;
   clearFieldError(pre+'-start',pre+'-start-err');
   clearFieldError(pre+'-end',pre+'-end-err');
   if(f==='teacher_list')clearFieldError('std-tl-person','std-tl-person-err');
   setInlineReceipt(pre+'-receipt','');
   const sRaw=document.getElementById(pre+'-start')?.value?.trim()||'',eRaw=document.getElementById(pre+'-end')?.value?.trim()||'';
   if(!/^\d{4}$/.test(sRaw)){
    setFieldError(pre+'-start',pre+'-start-err','起始年份须为四位整数（1900—2200）');
    return;
   }
   if(!/^\d{4}$/.test(eRaw)){
    setFieldError(pre+'-end',pre+'-end-err','结束年份须为四位整数（1900—2200）');
    return;
   }
   const s=Number(sRaw),endYear=Number(eRaw);
   if(s<1900||s>2200){
    setFieldError(pre+'-start',pre+'-start-err','起始年份须在 1900—2200 之间');
    return;
   }
   if(endYear<1900||endYear>2200){
    setFieldError(pre+'-end',pre+'-end-err','结束年份须在 1900—2200 之间');
    return;
   }
   if(s>endYear||endYear-s>maxSpan){
    setFieldError(pre+'-start',pre+'-start-err',`起止年份无效（须满足 起始年≤结束年 且跨度不超过 ${maxSpan} 年）`);
    return;
   }
  }

  busy=true;
  setButtonBusy(b,true);
  try{
   if(action==='download-word-draft'){
    const includeOpen=!!document.getElementById('biz-word-include-open')?.checked;
    if(dirty){await save(false);paint();}
    const url=`/api/business/tasks/${encodeURIComponent(current.id)}/export?kind=docx&draft=1${includeOpen?'&include_open=1':''}`;
    await triggerDownload(url,(current.result?.title||'材料稿件')+'-初稿.docx');
    document.getElementById('dialog')?.close?.();
    setInlineReceipt('biz-doc-receipt','已开始下载 Word 初稿（附 -初稿.docx）');
    restoreFocus('[data-biz="word-modal"]');
    return;
   }
   if(action==='approve-and-download-word'){
    const includeOpen=!!document.getElementById('biz-word-include-open')?.checked;
    await save(true);paint();
    const url=`/api/business/tasks/${encodeURIComponent(current.id)}/export?kind=docx${includeOpen?'&include_open=1':''}`;
    await triggerDownload(url,(current.result?.title||'材料稿件')+'.docx');
    document.getElementById('dialog')?.close?.();
    setInlineReceipt('biz-doc-receipt','已确认当前版本并开始下载正式 Word 文档');
    const dlCard=document.getElementById('biz-downloads-card');
    smoothScroll(dlCard,'start');
    restoreFocus('#biz-downloads-card h2, [data-biz="word-modal"]');
    return;
   }
   if(action==='download-word-final'){
    const includeOpen=!!document.getElementById('biz-word-include-open')?.checked;
    if(dirty){await save(true);paint();}
    const url=`/api/business/tasks/${encodeURIComponent(current.id)}/export?kind=docx${includeOpen?'&include_open=1':''}`;
    await triggerDownload(url,(current.result?.title||'材料稿件')+'.docx');
    document.getElementById('dialog')?.close?.();
    setInlineReceipt('biz-doc-receipt','已开始下载正式 Word 文档');
    restoreFocus('[data-biz="word-modal"]');
    return;
   }
   if(action==='std-export'){
    const f=b.dataset.form,fmt=b.dataset.format||'xlsx',pre=f==='annual_stats'?'std-as':'std-tl';
    const s=Number(document.getElementById(pre+'-start').value.trim()),endYear=Number(document.getElementById(pre+'-end').value.trim());
    const q=new URLSearchParams({form:f,format:fmt,start:String(s),end:String(endYear)});
    const person=document.getElementById('std-tl-person')?.value?.trim()||'';
    if(f==='teacher_list')clearFieldError('std-tl-person','std-tl-person-err');
    if(f==='teacher_list'&&person)q.set('person',person.slice(0,300));
    const r=await fetch('/api/business/standard-forms/export?'+q.toString(),{cache:'no-store'});
    if(!r.ok){
     let err='导出失败';try{err=(await r.json()).error||err;}catch(_){}
     if(f==='teacher_list'&&person){setFieldError('std-tl-person','std-tl-person-err',friendlyError(err));return;}
     throw Error(err);
    }
    const blob=await r.blob();
    const cd=r.headers?.get?.('Content-Disposition')||'';
    const m=cd.match(/filename\*=UTF-8''([^;]+)/i);
    const fname=m?decodeURIComponent(m[1]):((f==='annual_stats'?'年度科研成果统计表':'教师近五年成果清单')+'.'+fmt);
    const url=URL.createObjectURL(blob);
    const a=document.createElement('a');a.href=url;a.download=fname;
    document.body?.append?.(a);a.click?.();a.remove?.();
    setTimeout(()=>URL.revokeObjectURL(url),1000);
    setInlineReceipt(pre+'-receipt','已导出：'+fname);
    restoreFocus(b);
    return;
   }
   if(action==='preview-output'){
    if(dirty){await save(false);paint();}
    const r=await fetch('/api/business/tasks/'+current.id+'/preview?file_id='+encodeURIComponent(b.dataset.file),{cache:'no-store'});
    if(!r.ok){const d=await r.json();throw Error(d.error||'预览未完成');}
    if(previewURL)URL.revokeObjectURL(previewURL);
    previewURL=URL.createObjectURL(await r.blob());
    const host=document.getElementById('biz-preview-host');
    if(host){
     host.innerHTML='<p class="biz-muted">候选稿预览 · 尚未正式提交</p><iframe title="填写后的Word预览" src="'+previewURL+'"></iframe>';
     smoothScroll(host);
    }
    setInlineReceipt('biz-preview-receipt','本机预览已生成');
    restoreFocus(b);
    return;
   }
   if(action==='consent'){
    await request('tasks/'+current.id+'/cloud-consent',{acknowledge_cloud:true});
    await InternalAssistant.sendForTask(current.id,'',true);
    await syncFromChat(current.id,(nextTask,prev)=>nextTask?.result&&nextTask.revision>prev?`已生成第 ${nextTask.revision} 版候选稿`:'已确认发送范围并提交处理');
    setInlineReceipt('biz-doc-header-receipt',pendingHeaderReceipt,false);
    const docCard=document.getElementById('biz-document-card')||document.getElementById('biz-empty-document-card');
    smoothScroll(docCard,'start');
    restoreFocus('#biz-document-card [data-doc-focus], #biz-empty-document-card h2, #main h1');
    return;
   }
   if(action==='followup'||action==='retry-inline'){
    const text=(document.getElementById('biz-followup')?.value||'').trim();
    await prepareForChat(current.id);
    await InternalAssistant.sendForTask(current.id,text,action==='retry-inline');
    await syncFromChat(current.id,(nextTask,prev)=>nextTask?.result?(nextTask.revision>prev?`已更新至第 ${nextTask.revision} 版`:(action==='retry-inline'?'已继续处理并更新状态':'已提交修改要求')):'已提交要求');
    setInlineReceipt('biz-doc-header-receipt',pendingHeaderReceipt,false);
    setInlineReceipt('biz-followup-receipt','');
    const docCard=document.getElementById('biz-document-card')||document.getElementById('biz-empty-document-card');
    smoothScroll(docCard,'start');
    restoreFocus('#biz-document-card [data-doc-focus], #biz-empty-document-card h2, #main h1');
    return;
   }
   if(action==='template'){await preview(b.dataset.file,Number(b.dataset.page||1));return;}
   if(action==='refresh-status'){status=await request('status');paint();restoreFocus('[data-biz="refresh-status"], #main h1');return;}
   if(action==='save'||action==='approve'){
    await save(action==='approve');
    paint();
    setInlineReceipt('biz-doc-receipt',action==='approve'?'已确认当前版本，可下载正式材料与已填模板':'草稿修改已保存');
    if(action==='approve'){
     smoothScroll(document.getElementById('biz-downloads-card'),'start');
     restoreFocus('#biz-downloads-card h2, [data-biz="approve"]');
    }else{
     restoreFocus('[data-biz="save"]');
    }
    return;
   }
   if(action==='cancel'){current=await request('tasks/'+current.id+'/cancel',{});paint();schedule(epoch);restoreFocus('[data-biz="retry-inline"], #biz-followup');return;}
   if(['archive','restore','clone','remove'].includes(action)){
    const tid=b.dataset.task||current.id,out=await request('tasks/'+tid+'/'+(action==='remove'?'archive':action),{});
    if(action==='clone'){
     location.hash='business/'+out.id;
    }else{
     const nextHash=action==='archive'||action==='remove'?'tasks?state=archive':'tasks';
     const prevHash=location.hash;
     location.hash=nextHash;
     if(prevHash==='#'+nextHash||prevHash===nextHash||!(typeof window!=='undefined'&&'onhashchange' in window)){
      await mount(['business'],'tasks');
     }
     restoreFocus('#main h1');
    }
   }
  }catch(err){
   if(!err?.fieldHandled){
    const msg=friendlyError(err);
    const dlgOpen=Boolean(document.getElementById('dialog')?.open);
    if(!dlgOpen&&targetReceiptId&&document.getElementById(targetReceiptId)){
     setInlineReceipt(targetReceiptId,msg,true);
     smoothScroll(document.getElementById(targetReceiptId),'nearest');
    }else{
     note(msg,true);
    }
    restoreFocus(b);
   }
  }finally{
   busy=false;
   if(b.isConnected!==false)setButtonBusy(b,false);
  }
 });

 async function refreshConnection(){
  status=await request('status');
  if(current){
   const fresh=await request('tasks/'+encodeURIComponent(current.id));
   if(!dirty){current=fresh;paint();}
   else{
    current.cloud_allowed=fresh.cloud_allowed;
    if(status.external_allowed&&!current.cloud_allowed)note('模型连接已切换；请先保存草稿修改，再重新确认本任务的云端发送范围。',false,'warn');
   }
  }else if(location.hash.startsWith('#capabilities'))await mount(['business'],'capabilities');
  return status;
 }

 window.addEventListener('hashchange',()=>{clearTimeout(poll);});
 function leave(){clearTimeout(poll);epoch++;current=null;dirty=false;pendingHeaderReceipt='';if(previewURL){URL.revokeObjectURL(previewURL);previewURL=null;}}
 return {mount,request,leave,syncFromChat,prepareForChat,refreshConnection,getActiveTitle,getLastDownload:()=>lastDownloadURL};
})();
