(function(){
 const B=window.NativeBridge; if(!B)return;
 const st=document.createElement('style');
 st.textContent='#sidebar,.sidebar,#sbOverlay{display:none!important}';
 document.head.appendChild(st);
 document.addEventListener('click',e=>{
  if(e.target.closest('#menuBtn,.menu-btn,#sbBtn')){e.stopImmediatePropagation();B.openDrawer();}
 },true);
 window.sendToSpes=async t=>{if(t&&t.trim())B.send(t.trim());};
})();
window.spesRender=function(msgs,stream,run){
 const sc=document.getElementById('chatScroll')||chatScroll;
 const w=document.getElementById('welcome');
 sc.querySelectorAll('.msg-row').forEach(e=>e.remove());
 if(w)w.style.display=(msgs.length||run)?'none':'';
 msgs.forEach(m=>addBubble(m.role,m.text));
 if(run){stream?addBubble('spes',stream):addTyping();}
};
