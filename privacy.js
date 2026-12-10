'use strict';
/* Editor opt-out hints and standalone boot-failure fallback (runs even if local-data.js fails to load). */
(()=>{
 const attrs={'data-gramm':'false','data-gramm_editor':'false','data-enable-grammarly':'false','data-ms-editor':'false'};
 function protect(root){if(!root||root.nodeType!==1)return;for(const [k,v]of Object.entries(attrs))root.setAttribute(k,v);for(const e of root.querySelectorAll('textarea,input,[contenteditable]'))for(const [k,v]of Object.entries(attrs))e.setAttribute(k,v);}
 if(typeof document!=='undefined'&&document.body){
  protect(document.body);
  if(typeof MutationObserver==='function')new MutationObserver(items=>{for(const item of items)for(const node of item.addedNodes)protect(node);}).observe(document.body,{childList:true,subtree:true});
 }
 function ensureBooted(){
  if(typeof LocalDataPlatform!=='undefined')return;
  const host=document.getElementById?.('main');
  if(!host)return;
  host.innerHTML='<div class="page-width inner-page"><header class="page-masthead"><div class="page-masthead-main"><h1>事务平台未能完成载入</h1><p class="page-subtitle">脚本、样式表或本机服务连接中断</p></div></header><div class="state-block" role="alert"><h2 class="state-block-title">页面未能正常载入</h2><p class="state-block-desc">核心脚本未能完整加载，请检查本机服务状态后重新载入页面。</p><div class="state-block-actions"><button type="button" class="primary" data-local="reload">重新载入</button></div></div></div>';
  document.addEventListener?.('click',e=>{if(e.target?.closest?.('[data-local="reload"]'))location.reload?.();});
 }
 if(typeof window!=='undefined'&&typeof window.addEventListener==='function'){
  window.addEventListener('DOMContentLoaded',ensureBooted);
  window.addEventListener('load',ensureBooted);
 }
 if(typeof document!=='undefined'&&document.readyState&&document.readyState!=='loading')ensureBooted();
})();
