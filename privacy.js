'use strict';
/* Editor opt-out hints only; extensions can ignore them. This is not an extension firewall. */
(()=>{
 const attrs={'data-gramm':'false','data-gramm_editor':'false','data-enable-grammarly':'false','data-ms-editor':'false'};
 function protect(root){if(root.nodeType!==1)return;for(const [k,v]of Object.entries(attrs))root.setAttribute(k,v);for(const e of root.querySelectorAll('textarea,input,[contenteditable]'))for(const [k,v]of Object.entries(attrs))e.setAttribute(k,v);}
 protect(document.body);new MutationObserver(items=>{for(const item of items)for(const node of item.addedNodes)protect(node);}).observe(document.body,{childList:true,subtree:true});
})();
