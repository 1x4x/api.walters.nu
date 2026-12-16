const get = id => document.getElementById(id);
const editor = get('editor'), form = document.querySelector('form');
let current;
function edit(item) {
  current = item;
  form.querySelector('h2').textContent = item ? 'Edit deploy' : 'New deploy';
  form.elements.service.value = item?.name ?? '';
  form.elements.status.value = item?.status ?? 'undeployed';
  editor.showModal();
}
get('add').onclick = () => edit(null);
form.querySelector('.quiet').onclick = () => editor.close();
function showDocs() {
  if (location.hash === '#docs') get('docs').showModal();
  else get('docs').close();
}
window.onhashchange = showDocs;
get('docs').onclose = () => history.replaceState(null, '', '/');
get('docs').querySelector('button').onclick = () => get('docs').close();
showDocs();

async function request(path='', method='GET', body) {
  const response = await fetch('/deploy'+path, {
    method, headers:{'Content-Type':'application/json'}, body:JSON.stringify(body)
  });
  if (!response.ok) throw Error('Request failed ('+response.status+'). Refresh and retry.');
  if (response.status !== 204) return response.json();
}
form.onsubmit = async event => {
  event.preventDefault();
  const name = form.elements.service.value.trim();
  if (!name) return alert('Enter a name.');
  event.submitter.disabled = true;
  try {
    await request(current ? '/'+current.id : '', current ? 'PUT':'POST',
      {name, status:form.elements.status.value});
    editor.close();
    await load();
  } catch(e) { alert(e.message); }
  finally { event.submitter.disabled = false; }
};
function row(item) {
  const div = document.createElement('div');
  div.className = 'row';
  div.innerHTML = '<strong></strong><code></code><em></em><footer><button class="quiet">Edit</button><button class="quiet" aria-label="Delete" title="Delete">✕</button></footer>';
  const [name,id,status,actions] = div.children;
  name.textContent = item.name;
  id.textContent = item.id;
  status.textContent = '● '+item.status;
  if (item.status === 'undeployed') status.className = 'off';
  actions.firstChild.onclick = () => edit(item);
  actions.lastChild.onclick = async () => {
    if (!confirm('Delete '+item.name+'?')) return;
    try { await request('/'+item.id,'DELETE'); await load(); }
    catch(e) { alert(e.message); }
  };
  return div;
}
async function load() {
  try {
    const items = await request();
    const count = items.filter(i => i.status === 'deployed').length;
    get('counts').textContent = count+' deployed   ·   '+(items.length-count)+' undeployed';
    get('list').replaceChildren(...items.map(row));
    if (!items.length) get('list').innerHTML = '<p class="empty">No deployments yet. Use New deploy to add your first record.</p>';
    get('error').textContent = '';
  } catch(e) { get('error').textContent = e.message; get('counts').textContent = 'Status unavailable'; }
}
load();
