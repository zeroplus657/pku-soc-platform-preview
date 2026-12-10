'use strict';
/* Same-origin conversational UI. No external SDK, analytics, iframe, or persistent browser storage. */
const InternalAssistant=(()=>{
 const L=()=>typeof LocalDataPlatform!=='undefined'?LocalDataPlatform:null;
 const esc=v=>L().esc(v);
 const friendlyError=err=>L()?.friendlyError?L().friendlyError(err):String(err?.message??err??'工作窗口操作未完成');
 const labels={faculty:'系内教师',works:'学术成果',alumni:'系友资料',experts:'外审专家','user-template':'本任务模板'};
 const svg={
  chevronRight:'<svg class="summary-chevron" viewBox="0 0 16 16" aria-hidden="true"><path d="m6 4 4 4-4 4"/></svg>',
  chevronDown:'<svg class="select-chevron" viewBox="0 0 16 16" aria-hidden="true"><path d="m4 6 4 4 4-4"/></svg>',
  arrowRight:'<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M3 8h10M9 4l4 4-4 4"/></svg>',
  close:'<svg viewBox="0 0 20 20" aria-hidden="true"><path d="M5 5l10 10M15 5L5 15"/></svg>'
 };
 const summaryHtml=t=>`<summary>${svg.chevronRight}<span>${t}</span></summary>`;
 const selectWrap=s=>`<span class="select-wrap">${s}${svg.chevronDown}</span>`;

 let allowedSources=new Set(['faculty','works','alumni']);
 let session=null,connection=null,open=false,expanded=false,timer=null,epoch=0,busy=false,draft='',files=[];
 const $=id=>document.getElementById(id);

 async function api(path,body){
  const r=await fetch('/api/chat/'+path,{method:body?'POST':'GET',headers:body?{'Content-Type':'application/json','X-PKU-Workbench':'1'}:{},body:body?JSON.stringify(body):undefined,credentials:'same-origin',cache:'no-store'});
  const d=await r.json();
  if(!r.ok)throw Error(d.error||'工作窗口读取失败');
  return d;
 }
 function message(text){
  const el=$('ai-notice');
  if(el){
   const shown=text?friendlyError(text):'';
   el.textContent=shown;
   el.hidden=!shown;
  }
 }
 function connected(){return connection?.configured;}
 function setBtnBusy(btn,isBusy,label='正在提交…'){
  if(!btn)return;
  const ds=(btn.dataset??={});
  if(isBusy){
   if(!ds.origLabel)ds.origLabel=btn.textContent||'';
   btn.disabled=true;
   btn.setAttribute?.('aria-busy','true');
   if(btn.textContent!==undefined)btn.textContent=label;
  }else{
   btn.disabled=false;
   btn.removeAttribute?.('aria-busy');
   if(ds.origLabel){btn.textContent=ds.origLabel;delete ds.origLabel;}
  }
 }

 function refs(ids){
  if(!ids?.length)return '';
  return `<details class="ai-sources">${summaryHtml(`核对来源 · ${ids.length} 项`)}${ids.map(id=>{const s=session.sources[id];return s?.values?`<p><strong>${esc(id)}</strong> · ${esc(labels[s.database])} · ${esc(s.sheet)} 第 ${s.row} 行</p><p>${esc(Object.entries(s.values).filter(([,v])=>v!=='').map(([k,v])=>k+'：'+v).join('；'))}</p>`:s?`<p>${esc(id)} · ${s.total} 条原表记录；${esc(s.grain)}</p>`:'<p>用户提供的本次要求</p>';}).join('')}</details>`;
 }
 function turn(m){
  return `<article class="ai-turn ${m.role==='user'?'ai-user':'ai-assistant'}"><header>${m.role==='user'?'我的要求':'工作助手'}${m.role==='user'&&m.status!=='complete'?`<span>${{pending:'待处理',processing:'处理中',error:'未完成',cancelled:'已取消'}[m.status]||''}</span>`:''}</header><div class="ai-prose">${m.role==='user'&&m.content.length>600?esc(m.content.slice(0,240))+'…<details>'+summaryHtml('展开完整要求')+esc(m.content)+'</details>':esc(m.content)}</div>${m.files?.length?`<p class="ai-meta">附件：${m.files.map(esc).join('、')}</p>`:''}${m.role==='assistant'?refs(m.sources):''}${m.material?`<details class="ai-material">${summaryHtml(`材料候选稿 · ${esc(m.material.title)}`)}${m.material.sections.map(s=>`<section><h3>${esc(s.heading)}</h3><p>${esc(s.text)}</p>${refs(s.sources)}</section>`).join('')}${m.material.template_edits.map(e=>`<section><h3>${esc(e.file_id)} · ${esc(e.target)}</h3><p class="ai-meta">原内容：${esc(e.before??'（空白）')}</p><p>${esc(e.after)}</p>${refs(e.sources)}</section>`).join('')}${m.material.missing.length?`<p>待补材料：${m.material.missing.map(esc).join('；')}</p>`:''}</details><button type="button" class="secondary btn-compact" data-ai="apply" data-message="${esc(m.id)}" ${session.state==='running'||m.applied_revision?'disabled':''}>${m.applied_revision?'已送入第 '+m.applied_revision+' 版预览':'送入材料预览'}</button>`:''}</article>`;
 }
 function context(){
  if(session){
   const used=session.used_databases||Object.keys(session.sources||{}).map(k=>session.sources[k].database).filter(Boolean);
   return `<details class="ai-context">${summaryHtml(used.length?'实际已查阅的资料 · '+[...new Set(used)].map(x=>esc(labels[x]||x)).join('、'):'AI将按需求自主查找资料')}<p>${session.templates.length?'模板与附件：'+session.templates.map(t=>esc(t.name)).join('、'):'当前没有附件'}</p><p class="ai-meta">资料选择和检索条件由AI根据本次需求决定；访问权限由系统限定。引用和版本保留在材料依据中。</p><div class="ai-context-actions"><a class="text-link" href="#business/${session.task_id}" data-ai="preview-link">打开关联材料任务</a>${session.archived?'<button type="button" class="text-link" data-ai="restore">恢复此对话</button>':''}<button type="button" class="text-link" data-ai="remove" ${session.state==='running'?'disabled':''}>存档此对话</button></div></details>`;
  }
  return '<div class="ai-context ai-context-intro"><p>提供模板或说明要求即可。工作助手会先核对模板，再检索本机已授权资料，并向你确认缺项。</p></div>';
 }

 function draw(){
  if(!open)return;
  const pane=$('ai-window');
  pane.classList.toggle('ai-expanded',expanded);
  const expBtn=$('ai-expand-btn');
  if(expBtn)expBtn.textContent=expanded?'收起':'展开';
  const running=session?.state==='running',pending=session?.pending,archived=!!session?.archived;
  $('ai-model').textContent=connected()?`${connection.provider==='deepseek'?'DeepSeek 云端':connection.external_allowed?'Codex 云端':connection.local?'本机模型':'内网模型'} · ${connection.model_label||connection.model}${connection.reasoning_effort?'（'+connection.reasoning_effort+'）':''}`:'模型待配置';
  $('ai-context-host').innerHTML=context()+cloudGate();
  $('ai-thread').innerHTML=session?.messages.length?session.messages.map(turn).join(''):`<div class="ai-welcome"><h2>从一项具体事务开始</h2><p>可以提问、提供模板，或要求基于数据库起草材料。后续要求会保留在同一段对话中。</p><p>材料候选稿先在此展示，送入工作台后再核对和确认。</p>${!connected()?'<div class="ai-welcome-setup"><p>模型尚未配置。可以先准备要求与附件，资料不会发送。</p><button type="button" class="secondary" data-ai="settings">立即配置模型</button></div>':''}</div>`;
  $('ai-progress').hidden=!running;
  $('ai-progress').innerHTML=running?`<strong>正在处理本次要求</strong><p>${esc(session.events.at(-1)?.text||'正在等待内部模型返回…')}</p><button type="button" class="text-link" data-ai="cancel">停止本次处理</button><span class="ai-meta">连接结束后丢弃未完成结果。</span>`:'';
  $('ai-message').value=draft;
  $('ai-message').disabled=running||pending||archived;
  $('ai-files').disabled=running||pending||archived;
  $('ai-send').disabled=running||pending||archived;
  $('ai-send').textContent=connected()?'发送':'保存待处理内容';
  $('ai-retry').hidden=!pending||running;
  $('ai-retry').disabled=!connected()||archived;
  $('ai-new').disabled=running;
  $('ai-link').disabled=running;
  $('ai-attachments').innerHTML=files.map(f=>`<span>${esc(f.name)}</span>`).join('');
  if(archived)message('此对话已存档，要求、附件和材料依据仍保留；可恢复后继续。');
  else if(session?.error)message(session.error);
  else message('');
  $('ai-transcript').scrollTop=(session?.messages.length>2||session?.state==='running')?$('ai-transcript').scrollHeight:0;
 }

 async function sessions(){
  const list=await api('sessions');
  $('ai-sessions').innerHTML='<option value="">新对话</option>'+list.map(s=>`<option value="${esc(s.id)}" ${session?.id===s.id?'selected':''}>${s.archived?'[存档] ':''}${esc(s.title)}</option>`).join('');
 }
 async function show(){
  open=true;
  document.body.classList.add('ai-open');
  document.body.classList.toggle('ai-workbench',/^#business\/(?!update)/.test(location.hash));
  $('ai-window').hidden=false;
  const launch=$('ai-launch');
  if(launch){
   launch.setAttribute?.('aria-expanded','true');
   launch.setAttribute?.('aria-hidden','true');
   launch.tabIndex=-1;
   launch.hidden=true;
  }
  try{
   connection=await api('status');
   const catalog=await LocalDataPlatform.api('catalog');
   allowedSources=new Set(catalog.databases.filter(d=>d.available&&(!d.custom||d.model_fields.length)).map(d=>d.id));
   for(const d of catalog.databases)labels[d.id]=LocalDataPlatform.labels?.[d.id]||d.label;
   draw();
   await sessions();
   schedule();
   $('ai-window').focus?.();
  }catch(e){message(e);}
 }
 function hide(){
  open=false;
  document.body.classList.remove('ai-workbench','ai-open');
  clearTimeout(timer);
  epoch++;
  $('ai-window').hidden=true;
  const launch=$('ai-launch');
  if(launch){
   launch.hidden=false;
   launch.tabIndex=0;
   launch.removeAttribute?.('tabindex');
   launch.removeAttribute?.('aria-hidden');
   launch.setAttribute?.('aria-expanded','false');
   launch.focus?.();
  }
 }
 function schedule(){
  clearTimeout(timer);
  if(!open||session?.state!=='running')return;
  const id=session.id,token=++epoch;
  timer=setTimeout(async()=>{
   try{
    const data=await api('sessions/'+id);
    if(token!==epoch||!open)return;
    session=data;
    draw();
    if(typeof BusinessWorkbench!=='undefined')await BusinessWorkbench.syncFromChat?.(session.task_id);
    schedule();
   }catch(e){message(e);}
  },1200);
 }
 async function upload(){
  const out=[];
  if(files.length>6||files.some(f=>f.size>6*1024*1024)||files.reduce((n,f)=>n+f.size,0)>12*1024*1024)throw Error('附件最多 6 份，单份 6 MB，合计 12 MB');
  for(const f of files){
   const base64=await new Promise((resolve,reject)=>{const r=new FileReader();r.onload=()=>resolve(r.result.split(',')[1]);r.onerror=()=>reject(Error('附件读取失败'));r.readAsDataURL(f);});
   out.push({name:f.name,base64});
  }
  return out;
 }
 async function send(retry=false){
  if(busy)return;
  const text=$('ai-message').value.trim()||(files.length?'请先阅读所附模板，结合授权资料协助完成，缺少要求时向我确认。':'');
  if(!retry&&!text&&!files.length){$('ai-message').setAttribute?.('aria-invalid','true');message('请输入本次要求');$('ai-message').focus?.();return;}
  $('ai-message').removeAttribute?.('aria-invalid');
  busy=true;
  setBtnBusy($('ai-send'),true);
  try{
   draft=$('ai-message').value;
   const templates=retry?[]:await upload();
   if(!session)session=await api('sessions',{});
   if(typeof BusinessWorkbench!=='undefined')await BusinessWorkbench.prepareForChat?.(session.task_id);
   session=await api('sessions/'+session.id+'/messages',retry?{retry:true}:{message:text,templates});
   draft='';files=[];$('ai-files').value='';
   setBtnBusy($('ai-send'),false);
   draw();
   if(typeof BusinessWorkbench!=='undefined')await BusinessWorkbench.syncFromChat?.(session.task_id);
   await sessions();
   schedule();
  }catch(e){
   setBtnBusy($('ai-send'),false);
   message(e);
  }finally{
   busy=false;
   $('ai-send').disabled=session?.state==='running'||session?.pending;
  }
 }
 function cloudGate(){
  if(!connection?.external_allowed||!session||session.cloud_allowed)return '';
  const dest=esc(connection.destination||'云端模型');
  return `<section class="ai-cloud-gate"><h3>本任务尚未发送</h3><p>连接：${dest}。确认后，本任务的要求、连续对话、模板文字和AI检索到的授权字段会发送至云端；原始数据库文件不直接上传，但检索结果仍会外发。此确认不代表资料留在本机。</p><p>可检索资料：${session.scope.databases.map(id=>esc(labels[id]||id)).join('、')||'无数据库访问，仅使用虚构要求与模板'}。模板：${session.templates.map(t=>esc(t.name)).join('、')||'无'}。</p><p>模板或资料版本变化后，需要重新确认。不会自动修改正式档案。</p><label><input id="ai-cloud-ack" type="checkbox"><span>我确认本任务上述内容可以发送至 ${dest}</span></label><button type="button" class="primary" data-ai="cloud-consent">确认本任务发送范围</button></section>`;
 }
 function syncProviderPanels(prov){for(const p of ['deepseek','codex','internal']){const el=$('ai-panel-'+p);if(el)el.hidden=(p!==prov);}}

 function settings(){
  const dialog=$('dialog');
  $('dialog-title').textContent='连接设置';
  const prov=['deepseek','codex','internal'].includes(connection?.provider)?connection.provider:'deepseek';
  const dmModels=['deepseek-flash','deepseek-v4-pro','deepseek-chat','deepseek-reasoner'];
  const dm=dmModels.includes(connection?.model)?connection.model:'deepseek-flash';
  const de=['low','high','max'].includes(connection?.reasoning_effort)?connection.reasoning_effort:'high';
  const codexModel=connection?.codex_model||'';
  const intUrl=connection?.internal_base_url||'';
  const intModel=connection?.internal_model||(connection?.provider==='internal'?(connection?.model||''):'');
  const dsSaved=!!connection?.deepseek_key_present,dsEnv=connection?.deepseek_key_source==='env',codexOk=!!connection?.codex_available,intSaved=!!connection?.internal_key_present,intEnv=connection?.internal_key_source==='env';
  $('dialog-body').innerHTML=`<div class="settings-form"><p class="settings-lead">配置平台起草材料所使用的模型连接。密钥以本机私有权限存放，不写入网页或日志。</p><div class="settings-field"><label for="ai-provider">连接方式</label>${selectWrap(`<select id="ai-provider"><option value="deepseek" ${prov==='deepseek'?'selected':''}>DeepSeek 官方 API · 本机密钥</option><option value="codex" ${prov==='codex'?'selected':''}>我的 Codex · 复用本机登录</option><option value="internal" ${prov==='internal'?'selected':''}>本机或内网模型（Ollama / vLLM）</option></select>`)}</div><section id="ai-panel-deepseek" class="settings-panel"${prov==='deepseek'?'':' hidden'}><div class="settings-field"><label for="ai-model-name">DeepSeek 模型</label>${selectWrap(`<select id="ai-model-name"><option value="deepseek-flash" ${dm==='deepseek-flash'?'selected':''}>deepseek-flash · DeepSeek-V4.1-Flash（推荐）</option><option value="deepseek-v4-pro" ${dm==='deepseek-v4-pro'?'selected':''}>deepseek-v4-pro · DeepSeek-V4-Pro</option><option value="deepseek-chat" ${dm==='deepseek-chat'?'selected':''}>deepseek-chat（兼容别名）</option><option value="deepseek-reasoner" ${dm==='deepseek-reasoner'?'selected':''}>deepseek-reasoner（兼容别名）</option></select>`)}</div><div class="settings-field"><label for="ai-effort">推理强度（V4 模型生效）</label>${selectWrap(`<select id="ai-effort"><option value="low" ${de==='low'?'selected':''}>low（快响应）</option><option value="high" ${de==='high'?'selected':''}>high（默认均衡）</option><option value="max" ${de==='max'?'selected':''}>max（深度推理）</option></select>`)}</div><div class="settings-field"><label for="ai-deepseek-key">DeepSeek API Key</label><input type="password" id="ai-deepseek-key" autocomplete="off" placeholder="${dsEnv?'已由环境变量提供（输入新密钥可覆写至本机文件）':dsSaved?'已在本机安全保存，留空不改':'粘贴 API 密钥，保存后仅存本机'}"><div class="settings-key-row"><span id="ai-deepseek-key-meta" class="settings-key-badge ${dsSaved?'is-present':'is-missing'}">${dsEnv?'已由启动环境变量 DEEPSEEK_API_KEY 提供':dsSaved?'已在本机安全保存，留空不改':'尚未配置本机密钥'}</span><label id="ai-deepseek-clear-wrap" class="settings-clear-label"${dsSaved&&!dsEnv?'':' hidden'}><input type="checkbox" id="ai-deepseek-clear-key"><span>清除已存密钥</span></label></div></div></section><section id="ai-panel-codex" class="settings-panel"${prov==='codex'?'':' hidden'}><div class="settings-field"><p id="ai-codex-status" class="settings-key-badge ${codexOk?'is-present':'is-missing'}">${codexOk?'已检测到本机 Codex CLI 登录态，可直接保存启用':'未检测到本机 Codex CLI，请先在终端完成登录后再试'}</p></div><div class="settings-field"><label for="ai-codex-model">指定模型（可选）</label><input type="text" id="ai-codex-model" autocomplete="off" value="${esc(codexModel)}" placeholder="留空使用本机 Codex 默认模型"></div></section><section id="ai-panel-internal" class="settings-panel"${prov==='internal'?'':' hidden'}><div class="settings-field"><label for="ai-internal-url">服务地址（仅限本机回环或内网 IP）</label><input type="text" id="ai-internal-url" autocomplete="off" value="${esc(intUrl)}" placeholder="如 http://127.0.0.1:11434/v1"></div><div class="settings-field"><label for="ai-internal-model">模型名称</label><input type="text" id="ai-internal-model" autocomplete="off" value="${esc(intModel)}" placeholder="如 qwen2.5:14b 或本地已部署模型名"></div><div class="settings-field"><label for="ai-internal-key">访问密钥（可选）</label><input type="password" id="ai-internal-key" autocomplete="off" placeholder="${intEnv?'已由环境变量提供（输入新密钥可覆写）':intSaved?'已在本机安全保存，留空不改':'本地免密服务可留空'}"><div class="settings-key-row"><span id="ai-internal-key-meta" class="settings-key-badge ${intSaved?'is-present':'is-missing'}">${intEnv?'已由启动环境变量 MODEL_API_KEY 提供':intSaved?'已在本机安全保存，留空不改':'未设置访问密钥（免密服务可留空）'}</span><label id="ai-internal-clear-wrap" class="settings-clear-label"${intSaved&&!intEnv?'':' hidden'}><input type="checkbox" id="ai-internal-clear-key"><span>清除已存密钥</span></label></div></div></section><p id="ai-settings-summary" class="settings-summary-box"></p><p id="ai-settings-status" class="settings-status-line" role="status"></p><details class="settings-admin-box">${summaryHtml('系统管理（管理员）')}<p class="settings-admin-note">供平台维护人员审核资料修订建议、核对数据源版本、查看功能状态与底层数据表。</p><nav class="settings-admin-links" aria-label="系统管理入口"><a class="text-link" href="#data" data-ai="admin-nav" data-route="data"><span>数据维护与审核</span>${svg.arrowRight}</a><a class="text-link" href="#updates" data-ai="admin-nav" data-route="updates"><span>数据源与版本</span>${svg.arrowRight}</a><a class="text-link" href="#capabilities" data-ai="admin-nav" data-route="capabilities"><span>功能与连接状态</span>${svg.arrowRight}</a><a class="text-link" href="#catalog" data-ai="admin-nav" data-route="catalog"><span>全部资料目录（底层分表）</span>${svg.arrowRight}</a></nav></details></div>`;
  $('dialog-actions').innerHTML='<button type="button" class="primary" data-ai="save-connection">保存连接</button><button type="button" class="secondary" data-ai="test-connection">用虚构文字测试连接</button><button type="button" class="secondary" data-ai="demo">打开虚构填表示例</button><button type="button" class="secondary" data-local="close">关闭</button>';
  $('ai-provider').value=prov;$('ai-model-name').value=dm;$('ai-effort').value=de;$('ai-deepseek-key').value='';$('ai-deepseek-clear-key').checked=false;$('ai-codex-model').value=codexModel;$('ai-internal-url').value=intUrl;$('ai-internal-model').value=intModel;$('ai-internal-key').value='';$('ai-internal-clear-key').checked=false;
  syncProviderPanels(prov);paintSettingsSummary();dialog.showModal();
 }

 function paintSettingsSummary(){
  const el=$('ai-settings-summary');
  if(el)el.innerHTML=`当前连接：${esc(connection?.destination||'尚未配置')}${(connection?.model_label||connection?.model)?' · '+esc(connection.model_label||connection.model):''}${connection?.reasoning_effort?'（'+esc(connection.reasoning_effort)+'）':''}<br>真实连接测试：${connection?.live_call_verified?'已通过':'待测试'}`;
  const dsSaved=!!connection?.deepseek_key_present,dsEnv=connection?.deepseek_key_source==='env',codexOk=!!connection?.codex_available,intSaved=!!connection?.internal_key_present,intEnv=connection?.internal_key_source==='env';
  const dsKeyInput=$('ai-deepseek-key');if(dsKeyInput)dsKeyInput.placeholder=dsEnv?'已由环境变量提供（输入新密钥可覆写至本机文件）':dsSaved?'已在本机安全保存，留空不改':'粘贴 API 密钥，保存后仅存本机';
  const dsMeta=$('ai-deepseek-key-meta');if(dsMeta){dsMeta.className='settings-key-badge '+(dsSaved?'is-present':'is-missing');dsMeta.textContent=dsEnv?'已由启动环境变量 DEEPSEEK_API_KEY 提供':dsSaved?'已在本机安全保存，留空不改':'尚未配置本机密钥';}
  const dsClearWrap=$('ai-deepseek-clear-wrap');if(dsClearWrap)dsClearWrap.hidden=!(dsSaved&&!dsEnv);
  const codexMeta=$('ai-codex-status');if(codexMeta){codexMeta.className='settings-key-badge '+(codexOk?'is-present':'is-missing');codexMeta.textContent=codexOk?'已检测到本机 Codex CLI 登录态，可直接保存启用':'未检测到本机 Codex CLI，请先在终端完成登录后再试';}
  const intKeyInput=$('ai-internal-key');if(intKeyInput)intKeyInput.placeholder=intEnv?'已由环境变量提供（输入新密钥可覆写）':intSaved?'已在本机安全保存，留空不改':'本地免密服务可留空';
  const intMeta=$('ai-internal-key-meta');if(intMeta){intMeta.className='settings-key-badge '+(intSaved?'is-present':'is-missing');intMeta.textContent=intEnv?'已由启动环境变量 MODEL_API_KEY 提供':intSaved?'已在本机安全保存，留空不改':'未设置访问密钥（免密服务可留空）';}
  const intClearWrap=$('ai-internal-clear-wrap');if(intClearWrap)intClearWrap.hidden=!(intSaved&&!intEnv);
 }

 document.addEventListener('click',async e=>{
  const b=e.target?.closest?.('[data-ai]');
  if(!b||b.disabled)return;
  const a=b.dataset.ai;
  try{
   if(a==='save-connection'){
    const prov=$('ai-provider')?.value||'deepseek';
    let payload;
    if(prov==='deepseek'){
     payload={provider:'deepseek',model:$('ai-model-name')?.value||'deepseek-flash',reasoning_effort:$('ai-effort')?.value||'high'};
     const dsKey=($('ai-deepseek-key')?.value||'').trim();
     if($('ai-deepseek-clear-key')?.checked)payload.clear_key=true;
     else if(dsKey)payload.api_key=dsKey;
    }else if(prov==='codex'){
     const cm=($('ai-codex-model')?.value||'').trim();
     payload={provider:'codex',...(cm?{model:cm}:{})};
    }else{
     payload={provider:'internal',base_url:($('ai-internal-url')?.value||'').trim(),model:($('ai-internal-model')?.value||'').trim()};
     const intKey=($('ai-internal-key')?.value||'').trim();
     if($('ai-internal-clear-key')?.checked)payload.clear_key=true;
     else if(intKey)payload.api_key=intKey;
    }
    setBtnBusy(b,true);
    const statusLine=$('ai-settings-status');
    try{
     connection=await api('connection',payload);
     if($('ai-deepseek-key'))$('ai-deepseek-key').value='';
     if($('ai-internal-key'))$('ai-internal-key').value='';
     if($('ai-deepseek-clear-key'))$('ai-deepseek-clear-key').checked=false;
     if($('ai-internal-clear-key'))$('ai-internal-clear-key').checked=false;
     if(session?.id)session=await api('sessions/'+encodeURIComponent(session.id));
     if(statusLine){
      statusLine.className='settings-status-line';
      statusLine.textContent=connection?.configured?'连接设置已保存。可点击「用虚构文字测试连接」验证连通性。':'连接设置已保存；请补齐所需密钥或服务地址后启用。';
     }
     paintSettingsSummary();
     draw();
     if(typeof BusinessWorkbench!=='undefined')await BusinessWorkbench.refreshConnection?.();
    }catch(err){
     const errMsg=friendlyError(err);
     if(statusLine){statusLine.className='settings-status-line is-error';statusLine.textContent=errMsg;}
     message(errMsg);
    }finally{if(b.isConnected!==false)setBtnBusy(b,false);}
    return;
   }
   if(a==='test-connection'){
    setBtnBusy(b,true,'正在提交…');
    const statusLine=$('ai-settings-status');
    if(statusLine){statusLine.className='settings-status-line';statusLine.textContent='正在用虚构文字测试，不读取任务或数据库…';}
    try{
     const out=await api('connection-test',{});
     connection=out.status;
     if(statusLine){statusLine.className='settings-status-line';statusLine.textContent=out.reply+'；本次真实连接测试已通过，可以打开虚构填表示例。';}
     paintSettingsSummary();
     draw();
     if(typeof BusinessWorkbench!=='undefined')await BusinessWorkbench.refreshConnection?.();
    }catch(err){
     if(statusLine){statusLine.className='settings-status-line is-error';statusLine.textContent=friendlyError(err);}
    }finally{setBtnBusy(b,false);}
    return;
   }
   if(a==='demo'){const out=await api('demo',{});session=out.session;location.hash='business/'+out.task.id;$('dialog').close();await show();draft=out.instruction;draw();return;}
   if(a==='cloud-consent'){if(!$('ai-cloud-ack').checked){$('ai-cloud-ack').setAttribute?.('aria-invalid','true');$('ai-cloud-ack').focus?.();throw Error('请先核对并勾选本任务发送确认');}$('ai-cloud-ack').removeAttribute?.('aria-invalid');await BusinessWorkbench.request('tasks/'+session.task_id+'/cloud-consent',{acknowledge_cloud:true});session=await api('sessions/'+session.id);draw();message('已确认本任务发送范围；请点击发送或处理待发送内容。');return;}
   if(a==='open'){await show();return;}
   if(a==='resume-task'){await resumeTask(b.dataset.task);return;}
   if(a==='retry-task'){await resumeTask(b.dataset.task);await send(true);return;}
   if(a==='open-session'){session=await api('sessions/'+b.dataset.session);draft='';files=[];await show();return;}
   if(a==='close'){hide();return;}
   if(a==='expand'){expanded=!expanded;draw();return;}
   if(a==='settings'){connection=await api('status');settings();return;}
   if(a==='send'){await send();return;}
   if(a==='retry'){await send(true);return;}
   if(a==='refresh'){connection=await api('status');if(session)session=await api('sessions/'+session.id);draw();schedule();return;}
   if(a==='new'){draft=$('ai-message').value;session=null;files=[];$('ai-files').value='';draw();await sessions();return;}
   if(a==='link'){const m=location.hash.match(/^#business\/([^/?]+)/);if(!m||m[1]==='update')throw Error('先打开需要关联的材料任务，再点击关联当前任务');const list=await api('sessions'),old=list.find(s=>s.task_id===decodeURIComponent(m[1]));session=old?await api('sessions/'+old.id):await api('sessions',{task_id:decodeURIComponent(m[1])});draw();await sessions();return;}
   if(a==='restore'){session=await api('sessions/'+session.id+'/restore',{});draw();await sessions();return;}
   if(a==='remove'){if(!confirm('存档此对话？内容与附件将保留，可从历史对话恢复。'))return;await api('sessions/'+session.id+'/remove',{});session=null;draft='';files=[];draw();await sessions();return;}
   if(a==='cancel'){session=await api('sessions/'+session.id+'/cancel',{});draw();schedule();return;}
   if(a==='apply'){setBtnBusy(b,true);session=await api('sessions/'+session.id+'/apply',{message_id:b.dataset.message,revision:session.material_revision});const target='business/'+session.task_id;if(location.hash==='#'+target)await BusinessWorkbench.mount(['business',session.task_id]);else location.hash=target;draw();message('候选稿已送入材料预览，尚未确认导出；正式档案未修改。');return;}
   if(a==='admin-nav'){e.preventDefault?.();$('dialog').close?.();if(b.dataset.route)location.hash=b.dataset.route;return;}
   if(a==='preview-link'){if(!expanded)hide();return;}
  }catch(err){
   message(err);
   if(b.isConnected!==false)setBtnBusy(b,false);
  }
 });

 document.addEventListener('input',e=>{
  if(e.target?.id==='ai-message')draft=e.target.value;
  if(e.target?.id==='ai-deepseek-key'&&e.target.value&&$('ai-deepseek-clear-key'))$('ai-deepseek-clear-key').checked=false;
  if(e.target?.id==='ai-internal-key'&&e.target.value&&$('ai-internal-clear-key'))$('ai-internal-clear-key').checked=false;
 });
 document.addEventListener('change',async e=>{
  if(e.target?.id==='ai-provider'){syncProviderPanels(e.target.value);return;}
  if(e.target?.id==='ai-files'){files=[...e.target.files];$('ai-attachments').innerHTML=files.map(f=>`<span>${esc(f.name)}</span>`).join('');}
  if(e.target?.id==='ai-sessions'){try{draft='';files=[];session=e.target.value?await api('sessions/'+e.target.value):null;draw();schedule();}catch(err){message(err);}}
 });
 document.addEventListener('keydown',e=>{
  if(open&&e.key==='Escape'&&!$('dialog').open){hide();return;}
  if(e.target?.id==='ai-message'&&e.key==='Enter'&&(e.ctrlKey||e.metaKey)&&!e.isComposing){e.preventDefault();send();}
 });

 function boot(){
  const launch=document.createElement('button');
  launch.id='ai-launch';
  launch.className='ai-launch';
  launch.type='button';
  launch.dataset.ai='open';
  launch.setAttribute('aria-controls','ai-window');
  launch.setAttribute('aria-expanded','false');
  launch.textContent='办理助手';
  document.body.append(launch);
  const pane=document.createElement('section');
  pane.id='ai-window';
  pane.className='ai-window';
  pane.hidden=true;
  pane.setAttribute('tabindex','-1');
  pane.setAttribute('role','dialog');
  pane.setAttribute('aria-modal','false');
  pane.setAttribute('aria-labelledby','ai-title');
  pane.innerHTML=`<header class="ai-heading"><div><h2 id="ai-title">办理助手</h2><p id="ai-model">模型待配置</p></div><div class="ai-heading-actions"><button type="button" class="secondary btn-compact" data-ai="settings" aria-label="模型连接设置">连接设置</button><button type="button" id="ai-expand-btn" class="secondary btn-compact" data-ai="expand" aria-label="展开或收起工作窗口">展开</button><button type="button" class="ai-close-btn" data-ai="close" aria-label="关闭工作窗口">${svg.close}</button></div></header><div class="ai-toolbar">${selectWrap('<select id="ai-sessions" aria-label="选择本次服务的对话"><option value="">新对话</option></select>')}<button type="button" id="ai-new" class="secondary btn-compact" data-ai="new">新建对话</button><button type="button" id="ai-link" class="secondary btn-compact" data-ai="link">关联当前任务</button></div><div id="ai-context-host"></div><div id="ai-transcript" class="ai-transcript" aria-label="连续对话"><div id="ai-thread"></div><div id="ai-progress" class="ai-progress" role="status" hidden></div></div><p id="ai-notice" class="ai-notice" role="alert" hidden></p><div class="ai-composer"><label for="ai-message" class="ai-sr">输入要求或补充问题</label><textarea id="ai-message" rows="3" maxlength="18000" placeholder="提出要求、追问或补充材料；⌘ / Ctrl + Enter 发送"></textarea><div id="ai-attachments" class="ai-attachments"></div><div class="ai-compose-tools"><label class="ai-attach"><span>添加模板</span><input id="ai-files" type="file" multiple accept=".docx,.xlsx,.pdf,.txt,.md,.csv,.json"></label><button type="button" class="text-link" data-ai="refresh">刷新连接</button><div class="ai-compose-submit"><button type="button" id="ai-send" class="primary" data-ai="send">保存待处理内容</button><button type="button" id="ai-retry" class="secondary" data-ai="retry" hidden>处理待发送内容</button></div></div><p class="ai-meta">正式档案只读 · 对话与附件保存到本机 · 云端任务另行确认发送范围</p></div>`;
  document.body.append(pane);
 }

 async function resumeTask(task_id){const list=await api('sessions'),found=list.find(s=>s.task_id===task_id&&!s.archived)||list.find(s=>s.task_id===task_id);if(found){session=await api('sessions/'+found.id);await show();}else{const task=await BusinessWorkbench.request('tasks/'+task_id);await startForTask(task_id,task.instruction);}}
 async function startForTask(task_id,instruction,reveal=true){session=await api('sessions',{task_id});session=await api('sessions/'+session.id+'/messages',{message:instruction});draft='';files=[];if(reveal)await show();}
 async function sendForTask(task_id,text,retry=false){const list=await api('sessions'),found=list.find(s=>s.task_id===task_id&&!s.archived);if(found)session=await api('sessions/'+found.id);else session=await api('sessions',{task_id});const pending=session.pending;session=await api('sessions/'+session.id+'/messages',retry&&pending?{retry:true}:{message:text||((await BusinessWorkbench.request('tasks/'+task_id)).instruction)});if(open){draw();schedule();}return session;}
 window.addEventListener('hashchange',()=>document.body.classList.toggle('ai-workbench',open&&/^#business\/(?!update)/.test(location.hash)));
 boot();
 return {api,show,hide,startForTask,resumeTask,sendForTask,showSettings:async()=>{connection=await api('status');settings();}};
})();
