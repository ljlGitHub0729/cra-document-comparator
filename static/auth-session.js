(()=>{
const original=window.fetch;
window.fetch=async(...args)=>{const response=await original(...args);if(response.status===401)location.replace('/login.html');return response;};
const button=document.getElementById('logout');if(button)button.onclick=async()=>{button.disabled=true;try{const r=await fetch('/api/logout',{method:'POST',headers:{'Content-Type':'application/json'},body:'{}'});if(!r.ok)throw Error('退出失败，请重试');location.replace('/login.html');}catch(e){alert(e.message);button.disabled=false;}};
window.addEventListener('pageshow',e=>{if(e.persisted)location.reload();});
})();
