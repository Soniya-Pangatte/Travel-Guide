(async function(){
  try {
    const health = await fetch('/health').then(r=>r.json());
    const el = document.getElementById('content');
    el.innerHTML = `<pre>${JSON.stringify(health, null, 2)}</pre>`;
  } catch (err) {
    console.error(err);
  }
})();
