// Aether's World JS — v2 with Model Advisor & Token Tracker

const state = {
  activeProject: 'Cyber Dojo',
  serverAgents: {},
  models: {},
  skills: [],
  pollTimer: null,
  lastLogCounts: {},
};

document.addEventListener('DOMContentLoaded', () => {
  setupTabs();
  fetchModels();
  fetchAgentStatus();
  fetchTokens();
  loadSoulAndMemories();
  
  // Set up polling
  state.pollTimer = setInterval(() => {
    fetchAgentStatus();
    fetchTokens();
  }, 3000);

  // Bind forms
  document.getElementById('operational-input-form')?.addEventListener('submit', handleOperationalSubmit);
  document.getElementById('brainstorm-inject-form')?.addEventListener('submit', handleBrainstormInject);
  document.getElementById('advisor-form')?.addEventListener('submit', handleAdvisorSubmit);
  
  setupModals();
});

// ── Tabs ─────────────────────────────────────────────────────────────────────
function setupTabs() {
  const tabs = document.querySelectorAll('.tab-btn');
  const panels = document.querySelectorAll('.tab-panel');
  tabs.forEach(tab => {
    tab.addEventListener('click', () => {
      const target = tab.getAttribute('data-tab');
      tabs.forEach(t => {
        t.classList.remove('border-indigo-500', 'text-indigo-400', 'bg-slate-900/60');
        t.classList.add('border-transparent', 'text-slate-400');
      });
      tab.classList.remove('border-transparent', 'text-slate-400');
      tab.classList.add('border-indigo-500', 'text-indigo-400', 'bg-slate-900/60');
      panels.forEach(p => p.classList.toggle('hidden', p.id !== `panel-${target}`));
    });
  });
}

// ── Models & Advisor ────────────────────────────────────────────────────────
function fetchModels() {
  fetch('/api/models').then(r=>r.json()).then(data => {
    state.models = data;
    const select = document.getElementById('modal-agent-model');
    if (!select) return;
    select.innerHTML = '';
    
    // Group by provider
    const providers = {};
    Object.keys(data).forEach(k => {
      if (!data[k].available) return;
      const p = data[k].provider;
      if (!providers[p]) providers[p] = [];
      providers[p].push({id: k, ...data[k]});
    });

    Object.keys(providers).forEach(p => {
      const group = document.createElement('optgroup');
      group.label = p.toUpperCase();
      providers[p].forEach(m => {
        const opt = document.createElement('option');
        opt.value = m.id;
        opt.textContent = `${m.id} (${m.desc.split('—')[0].trim()})`;
        group.appendChild(opt);
      });
      select.appendChild(group);
    });
  }).catch(e => console.error("Failed to load models", e));
}

function handleAdvisorSubmit(e) {
  e.preventDefault();
  const input = document.getElementById('advisor-input');
  const task = input.value.trim();
  if (!task) return;
  
  const container = document.getElementById('advisor-results');
  container.innerHTML = '<div class="text-slate-500 text-xs font-mono text-center mt-10 animate-pulse">Analyzing task requirements...</div>';

  fetch('/api/models/recommend', {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ task, top: 3 })
  }).then(r=>r.json()).then(d => {
    if (d.error) { container.innerHTML = `<div class="text-red-400">${d.error}</div>`; return; }
    
    container.innerHTML = `
      <div class="mb-4 text-[10px] font-mono text-slate-400 border-b border-stone-850 pb-2">
        Detected Required Tags: <span class="text-indigo-400 font-bold">${d.detected_tags.join(', ')}</span>
      </div>
    `;
    
    d.recommendations.forEach((r, idx) => {
      const isTop = idx === 0;
      const card = document.createElement('div');
      card.className = `bg-slate-950 border ${isTop ? 'border-emerald-500/50 glow-emerald' : 'border-stone-850'} rounded p-4 relative`;
      card.innerHTML = `
        ${isTop ? '<span class="absolute -top-2 -right-2 bg-emerald-600 text-white text-[8px] px-2 py-0.5 rounded font-bold uppercase tracking-widest shadow-lg">Recommended</span>' : ''}
        <div class="flex justify-between items-start mb-2">
          <div>
            <h3 class="text-sm font-bold text-slate-200 tech-font">${r.model}</h3>
            <p class="text-[9px] text-slate-500 font-mono">${r.provider.toUpperCase()} • Score: ${r.score}</p>
          </div>
          <div class="text-right">
            <div class="text-[9px] font-mono ${r.cost_in === 0 ? 'text-emerald-400 font-bold' : 'text-slate-400'}">
              ${r.cost_in === 0 ? 'FREE' : `$${r.cost_in} / 1M in`}
            </div>
          </div>
        </div>
        <p class="text-[10px] font-mono text-slate-300 mb-2">${r.desc}</p>
        <div class="text-[8px] font-mono text-slate-500 bg-slate-900 rounded px-2 py-1 inline-block border border-stone-800">
          Match Details: ${r.reason}
        </div>
      `;
      container.appendChild(card);
    });
  });
}

// ── Tokens ──────────────────────────────────────────────────────────────────
function fetchTokens() {
  fetch('/api/tokens').then(r=>r.json()).then(d => {
    const el = (id, val) => { const x = document.getElementById(id); if (x) x.textContent = val; };
    el('stat-calls', d.total.calls);
    el('stat-in', d.total.input.toLocaleString());
    el('stat-out', d.total.output.toLocaleString());
    el('stat-cost', `$${d.total.cost.toFixed(4)}`);
    el('uptime-display', `UPTIME: ${d.uptime_display}`);

    const container = document.getElementById('token-breakdown-container');
    if (!container) return;
    container.innerHTML = '';
    
    Object.keys(d.per_agent).forEach(name => {
      const a = d.per_agent[name];
      const row = document.createElement('div');
      row.className = 'flex justify-between items-center bg-slate-950 border border-stone-850 p-3 rounded mb-2';
      row.innerHTML = `
        <div>
          <div class="text-xs font-bold text-indigo-400">${name}</div>
          <div class="text-[9px] font-mono text-slate-500">${a.calls} API calls</div>
        </div>
        <div class="text-right font-mono text-[10px]">
          <div class="text-slate-300"><span class="text-slate-500">IN:</span> ${a.input.toLocaleString()}</div>
          <div class="text-slate-300"><span class="text-slate-500">OUT:</span> ${a.output.toLocaleString()}</div>
          <div class="text-amber-400/80 font-bold">$${a.cost.toFixed(4)}</div>
        </div>
      `;
      container.appendChild(row);
    });
  }).catch(()=>{});
}

// ── Soul & Memories ───────────────────────────────────────────────────────────
function loadSoulAndMemories() {
  fetch('/api/read-file?file=SOUL.md').then(r=>r.json()).then(d => {
    if(d.content && document.getElementById('soul-editor')) document.getElementById('soul-editor').value = d.content;
  }).catch(()=>{});

  fetch('/api/read-file?file=memories.md').then(r=>r.json()).then(d => {
    if(d.content && document.getElementById('memories-editor')) document.getElementById('memories-editor').value = d.content;
  }).catch(()=>{});
  
  document.getElementById('btn-save-soul')?.addEventListener('click', () => {
    const content = document.getElementById('soul-editor').value;
    const btn = document.getElementById('btn-save-soul');
    btn.textContent = 'Saving...';
    fetch('/api/save-file', {method:'POST', headers:{'Content-Type':'application/json'}, body:JSON.stringify({file:'SOUL.md', content})})
      .then(() => setTimeout(()=>btn.textContent = 'Save SOUL.md', 1000));
  });

  document.getElementById('btn-save-memories')?.addEventListener('click', () => {
    const content = document.getElementById('memories-editor').value;
    const btn = document.getElementById('btn-save-memories');
    btn.textContent = 'Saving...';
    fetch('/api/save-file', {method:'POST', headers:{'Content-Type':'application/json'}, body:JSON.stringify({file:'memories.md', content})})
      .then(() => setTimeout(()=>btn.textContent = 'Save', 1000));
  });
}

// ── Agent Status & UI ───────────────────────────────────────────────────────
function css(name) { return name.replace(/[^a-zA-Z0-9]/g, ''); }

function fetchAgentStatus() {
  fetch('/api/agent/status').then(r=>r.json()).then(data => {
    const prevKeys = Object.keys(state.serverAgents).sort().join(',');
    const newKeys = Object.keys(data).sort().join(',');
    
    state.serverAgents = data;
    
    const countEl = document.getElementById('sidebar-active-agents-count');
    if(countEl) countEl.textContent = `${Object.keys(data).length} Active`;

    if (prevKeys !== newKeys) renderAgents();

    Object.keys(data).forEach(name => {
      const a = data[name];
      const prevCount = state.lastLogCounts[name] || 0;
      const newLogs = a.logs.slice(prevCount);
      state.lastLogCounts[name] = a.logs.length;

      const cid = css(name);
      const consoleEl = document.getElementById(`console-${cid}`);
      if (consoleEl && newLogs.length > 0) {
        newLogs.forEach(log => {
          const line = document.createElement('div');
          line.textContent = log;
          if (log.includes('[USER]')) line.className = 'text-white/70';
          else if (log.includes('[SYSTEM]')) line.className = 'text-slate-500';
          else if (log.includes('🍌')) line.className = 'text-amber-400 font-bold';
          consoleEl.appendChild(line);
        });
        consoleEl.scrollTop = consoleEl.scrollHeight;
      }

      // Render any new images
      const imgContainer = document.getElementById(`images-${cid}`);
      if (imgContainer && a.generated_images && a.generated_images.length > 0) {
        const existingCount = imgContainer.children.length;
        if (a.generated_images.length > existingCount) {
          imgContainer.innerHTML = '';
          a.generated_images.forEach(imgPath => {
            imgContainer.innerHTML += `<a href="${imgPath}" target="_blank"><img src="${imgPath}" class="w-16 h-16 object-cover rounded border border-amber-500/30 hover:border-amber-400 transition cursor-pointer"></a>`;
          });
        }
      }

      const badge = document.getElementById(`status-${cid}`);
      if (badge) {
        const sMap = {
          'idle': { t: 'IDLE', c: 'bg-slate-700 text-slate-300' },
          'working': { t: '🤔 THINKING', c: 'bg-indigo-600 text-white animate-pulse' },
          'auto': { t: '🔄 AUTO', c: 'bg-emerald-600 text-white animate-pulse' },
          'stopped': { t: '⏹ STOPPED', c: 'bg-red-900 text-red-300' }
        };
        const s = sMap[a.status] || sMap['idle'];
        badge.textContent = s.t;
        badge.className = `text-[8px] font-mono px-2 py-0.5 rounded ${s.c}`;
      }
    });
  }).catch(()=>{});
}

function renderAgents() {
  const container = document.getElementById('developer-agents-grid');
  if (!container) return;
  container.innerHTML = '';
  
  const agents = state.serverAgents;
  Object.keys(agents).forEach(name => {
    const a = agents[name];
    const cid = css(name);
    
    // Model options string
    let modelOpts = '';
    if (Object.keys(state.models).length > 0) {
      const grouped = {};
      Object.keys(state.models).forEach(k => {
        if(!state.models[k].available) return;
        const p = state.models[k].provider;
        if(!grouped[p]) grouped[p] = [];
        grouped[p].push(k);
      });
      Object.keys(grouped).forEach(p => {
        modelOpts += `<optgroup label="${p.toUpperCase()}">`;
        grouped[p].forEach(m => {
          modelOpts += `<option value="${m}" ${a.model === m ? 'selected' : ''}>${m}</option>`;
        });
        modelOpts += `</optgroup>`;
      });
    } else {
      modelOpts = `<option value="${a.model}">${a.model}</option>`;
    }

    const card = document.createElement('div');
    card.className = `bg-slate-900 border border-stone-800 p-3 rounded-lg flex flex-col transition-all hover-scale relative ${a.creative ? 'glow-amber' : 'glow-indigo'}`;
    card.style.minHeight = '420px';

    card.innerHTML = `
      ${a.creative ? '<span class="absolute -top-2 -right-2 text-[10px] bg-amber-500 text-stone-900 px-2 py-0.5 rounded font-bold shadow-lg">🍌 CREATIVE</span>' : ''}
      <div class="flex justify-between items-start mb-2 pb-1 border-b border-stone-850">
        <div>
          <h3 class="font-bold text-indigo-400 tech-font text-sm">${a.name}</h3>
          <p class="text-[9px] text-slate-500 font-mono">${a.role}</p>
        </div>
        <div class="flex flex-col items-end space-y-1">
          <select class="bg-slate-950 border border-stone-850 rounded text-[8px] font-mono text-indigo-300 p-0.5 max-w-[120px] focus:outline-none" onchange="updateAgentModel('${name}', this.value)">
            ${modelOpts}
          </select>
          <span id="status-${cid}" class="text-[8px] font-mono px-2 py-0.5 rounded bg-slate-700 text-slate-300">IDLE</span>
        </div>
      </div>

      <div class="mb-2 text-[9px] font-mono">
        <input type="text" id="task-${cid}" class="w-full bg-slate-950 border border-stone-850 rounded px-1.5 py-1 text-slate-300 focus:outline-none focus:border-indigo-500" value="${esc(a.task)}" onchange="updateAgentTask('${name}', this.value)">
      </div>

      <div class="flex space-x-1 mb-2">
        <button onclick="toggleAutoWork('${name}')" class="flex-1 ${a.auto_work ? 'bg-red-900/50 text-red-300' : 'bg-emerald-950 text-emerald-400'} border border-stone-800 text-[8px] font-mono py-1 rounded font-bold uppercase tracking-wider">${a.auto_work ? '⏹ Stop' : '▶ Auto'}</button>
        <button onclick="stopAgent('${name}')" class="bg-red-950/40 text-red-400 border border-red-900/20 text-[8px] font-mono py-1 px-2 rounded">STOP</button>
        <button onclick="kickAgent('${name}')" class="bg-slate-950 text-slate-500 border border-stone-850 text-[8px] font-mono py-1 px-2 rounded">KICK</button>
      </div>

      <!-- Image Gallery for Creative Mode -->
      <div id="images-${cid}" class="flex space-x-1 overflow-x-auto mb-1 scrollbar-thin"></div>

      <div class="flex-grow bg-slate-950 border border-stone-850 rounded p-2 relative terminal-window mb-2" style="min-height:120px; max-height:160px;">
        <div id="console-${cid}" class="overflow-y-auto text-[9px] font-mono text-indigo-300 space-y-0.5 pr-1 h-full select-text"></div>
      </div>

      <form onsubmit="sendPrompt(event, '${name}')" class="flex items-center bg-slate-950 border border-stone-800 rounded">
        <input type="text" id="prompt-${cid}" class="flex-grow bg-transparent text-indigo-300 font-mono text-[10px] p-1.5 focus:outline-none" placeholder="Prompt..." autocomplete="off">
        <button type="submit" id="sendbtn-${cid}" class="bg-indigo-600 hover:bg-indigo-500 text-white font-mono text-[8px] font-bold px-2 py-1.5 uppercase">Send</button>
      </form>
    `;
    container.appendChild(card);
    state.lastLogCounts[name] = a.logs.length;
  });
}

function esc(s) { return String(s).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;'); }

// ── Agent Actions ────────────────────────────────────────────────────────────
function sendPrompt(e, name) {
  e.preventDefault();
  const cid = css(name);
  const input = document.getElementById(`prompt-${cid}`);
  const msg = input.value.trim();
  if (!msg) return;
  input.value = '';
  
  const c = document.getElementById(`console-${cid}`);
  if (c) {
    c.innerHTML += `<div class="text-white/70">[YOU] ${msg}</div>`;
    c.scrollTop = c.scrollHeight;
  }

  fetch('/api/agent/prompt', { method:'POST', headers:{'Content-Type':'application/json'}, body: JSON.stringify({agent:name, message:msg}) })
    .then(r=>r.json()).then(d => {
      if(d.error) bridgeLog(`[ERROR] ${d.error}`, 'text-red-400');
    });
}

function stopAgent(name) {
  fetch('/api/agent/stop', { method:'POST', headers:{'Content-Type':'application/json'}, body: JSON.stringify({agent:name}) });
}

function toggleAutoWork(name) {
  const a = state.serverAgents[name];
  fetch('/api/agent/auto', { method:'POST', headers:{'Content-Type':'application/json'}, body: JSON.stringify({agent:name, enabled:!a?.auto_work}) })
    .then(() => setTimeout(() => { fetchAgentStatus(); renderAgents(); }, 200));
}

function kickAgent(name) {
  if(confirm(`Kick ${name}?`)) fetch('/api/agent/remove', { method:'POST', headers:{'Content-Type':'application/json'}, body: JSON.stringify({agent:name}) }).then(fetchAgentStatus);
}

function updateAgentModel(name, model) {
  fetch('/api/agent/update', { method:'POST', headers:{'Content-Type':'application/json'}, body: JSON.stringify({agent:name, model}) });
}
function updateAgentTask(name, task) {
  fetch('/api/agent/update', { method:'POST', headers:{'Content-Type':'application/json'}, body: JSON.stringify({agent:name, task}) });
}

// ── Modals & CLI ─────────────────────────────────────────────────────────────
function setupModals() {
  const m = document.getElementById('add-agent-modal');
  document.getElementById('btn-open-add-agent')?.addEventListener('click', () => m.classList.remove('hidden'));
  const close = () => m.classList.add('hidden');
  document.getElementById('btn-close-add-agent')?.addEventListener('click', close);
  document.getElementById('btn-cancel-add-agent')?.addEventListener('click', close);
  
  document.getElementById('add-agent-form')?.addEventListener('submit', e => {
    e.preventDefault();
    fetch('/api/agent/register', {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        name: document.getElementById('modal-agent-name').value.trim(),
        role: document.getElementById('modal-agent-role').value.trim(),
        model: document.getElementById('modal-agent-model').value,
        task: document.getElementById('modal-agent-task').value.trim(),
        creative: document.getElementById('modal-agent-creative').checked
      })
    }).then(r=>r.json()).then(d => {
      if (d.error) alert(d.error);
      else { close(); fetchAgentStatus(); setTimeout(renderAgents, 200); }
    });
  });
}

function bridgeLog(text, cls='text-emerald-500') {
  const log = document.getElementById('operational-terminal-log');
  if(!log) return;
  log.innerHTML += `<div class="${cls}">[${new Date().toLocaleTimeString()}] ${text}</div>`;
  log.scrollTop = log.scrollHeight;
}

function handleOperationalSubmit(e) {
  e.preventDefault();
  const input = document.getElementById('operational-input-box');
  const cmd = input.value.trim();
  if(!cmd) return;
  input.value = '';
  bridgeLog(`> ${cmd}`, 'text-white');
  
  if(cmd.startsWith('/help')) {
    bridgeLog("Commands: /target <agent> <msg> | /auto <agent> | /stopall", "text-slate-400");
  } else if (cmd.startsWith('/target ')) {
    const parts = cmd.substring(8).split(' ');
    const agent = parts[0], msg = parts.slice(1).join(' ');
    const match = Object.keys(state.serverAgents).find(k => k.toLowerCase().includes(agent.toLowerCase()));
    if(match) fetch('/api/agent/prompt', { method:'POST', headers:{'Content-Type':'application/json'}, body: JSON.stringify({agent:match, message:msg}) });
    else bridgeLog(`Agent not found`, 'text-red-400');
  } else if (cmd === '/stopall') {
    Object.keys(state.serverAgents).forEach(stopAgent);
  } else {
    // Broadcast
    Object.keys(state.serverAgents).forEach(name => {
      fetch('/api/agent/prompt', { method:'POST', headers:{'Content-Type':'application/json'}, body: JSON.stringify({agent:name, message:cmd}) });
    });
  }
}

function handleBrainstormInject(e) {
  e.preventDefault();
  const i = document.getElementById('brainstorm-inject-input');
  if(i.value) { bridgeLog(`Broadcast: ${i.value}`); i.value=''; }
}
