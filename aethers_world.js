// Aether's World — Operational Control Bridge Logic
// Connects to the Python backend (server.py) for real LLM-powered agents

// ── State ────────────────────────────────────────────────────────────────────
const state = {
  activeProject: 'Cyber Dojo',
  agentColors: {
    'Arch-Hermes':   { text: 'text-indigo-400',  bg: 'bg-indigo-500', glow: 'glow-indigo',  console: 'text-indigo-300' },
    'Dev-Qwen':      { text: 'text-emerald-400', bg: 'bg-emerald-500', glow: 'glow-emerald', console: 'text-emerald-300' },
    'Linter-Llama':  { text: 'text-amber-400',   bg: 'bg-amber-500', glow: 'glow-amber',   console: 'text-amber-300' },
  },
  defaultColor:      { text: 'text-purple-400',  bg: 'bg-purple-500', glow: 'glow-indigo',  console: 'text-purple-300' },
  serverAgents: {},  // Populated from /api/agent/status
  skills: [
    { id: 'openclaw-migration', name: 'OpenClaw Migration Utility', desc: 'Imports legacy soul presets, memory databases from OpenClaw.', usages: 42, level: 3 },
    { id: 'git-commit-helper', name: 'Procedural Commit Handler', desc: 'Constructs semantic git commit instructions conforming to standards.', usages: 128, level: 5 },
    { id: 'code-security-audit', name: 'Intrusion Signatures Audit', desc: 'Performs dry runs targeting RCE and parameters injection.', usages: 14, level: 1 }
  ],
  rawConfigText: '',
  rawSoulText: '',
  pollTimer: null,
  lastLogCounts: {},   // Track per-agent log count to detect new entries
};

// ── Bootstrap ────────────────────────────────────────────────────────────────
document.addEventListener('DOMContentLoaded', () => {
  setupTabs();
  loadSOUL();
  loadConfig();
  loadMemories();
  renderSkills();

  document.getElementById('operational-input-form').addEventListener('submit', handleOperationalSubmit);
  document.getElementById('brainstorm-inject-form').addEventListener('submit', handleBrainstormInject);
  document.getElementById('btn-save-soul').addEventListener('click', saveSOUL);
  document.getElementById('btn-save-memories').addEventListener('click', saveMemories);
  document.getElementById('btn-save-config').addEventListener('click', saveConfig);
  document.getElementById('btn-optimize-skills').addEventListener('click', optimizeSkills);
  document.getElementById('project-scope-select').addEventListener('change', handleProjectScopeChange);

  setupModals();

  // Initial fetch + start polling every 3s
  fetchAgentStatus();
  state.pollTimer = setInterval(fetchAgentStatus, 3000);
});

// ── Tab Routing ──────────────────────────────────────────────────────────────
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
      if (target === 'brainstorm') {
        const c = document.getElementById('brainstorm-chat-container');
        c.scrollTop = c.scrollHeight;
      }
    });
  });
}

// ── Backend File APIs ────────────────────────────────────────────────────────
function loadSOUL() {
  fetch('/api/read-file?file=SOUL.md').then(r => r.json()).then(d => {
    if (d.content) { state.rawSoulText = d.content; document.getElementById('soul-editor').value = d.content; }
  }).catch(() => {});
}
function saveSOUL() {
  const c = document.getElementById('soul-editor').value;
  fetch('/api/save-file', { method:'POST', headers:{'Content-Type':'application/json'}, body: JSON.stringify({file:'SOUL.md', content:c}) })
    .then(r=>r.json()).then(d => {
      if (d.status==='success') { state.rawSoulText=c; bridgeLog('[SYSTEM] SOUL.md saved.','text-emerald-400 font-bold'); }
      else bridgeLog(`[ERROR] ${d.error}`,'text-red-400');
    });
}
function loadConfig() {
  fetch('/api/read-file?file=config.yaml').then(r=>r.json()).then(d => {
    if (d.content) { state.rawConfigText = d.content; parseConfig(d.content); }
  }).catch(()=>{});
}
function saveConfig() {
  if (!state.rawConfigText) return bridgeLog('[ERROR] No config template loaded.','text-red-400');
  const p = {
    model: document.getElementById('config-default-model').value,
    provider: document.getElementById('config-provider').value,
    turns: document.getElementById('config-max-turns').value,
    timeout: document.getElementById('config-gateway-timeout').value,
    retries: document.getElementById('config-max-retries').value,
    backend: document.getElementById('config-terminal-backend').value,
    shell: document.getElementById('config-persistent-shell').value,
    guidance: document.getElementById('config-task-guidance').checked,
    probe: document.getElementById('config-env-probe').checked,
    reasoning: document.getElementById('config-show-reasoning').checked,
    ckpt: document.getElementById('config-checkpoints').checked,
  };
  let y = state.rawConfigText;
  y = y.replace(/(\bdefault:\s*)[^\s#\n]+/i, `$1${p.model}`);
  y = y.replace(/(\bprovider:\s*)[^\s#\n]+/i, `$1${p.provider}`);
  y = y.replace(/(\bmax_turns:\s*)\d+/i, `$1${p.turns}`);
  y = y.replace(/(\bgateway_timeout:\s*)\d+/i, `$1${p.timeout}`);
  y = y.replace(/(\bapi_max_retries:\s*)\d+/i, `$1${p.retries}`);
  y = y.replace(/(\btask_completion_guidance:\s*)[^\s#\n]+/i, `$1${p.guidance}`);
  y = y.replace(/(\benvironment_probe:\s*)[^\s#\n]+/i, `$1${p.probe}`);
  y = y.replace(/(\bshow_reasoning:\s*)[^\s#\n]+/i, `$1${p.reasoning}`);

  fetch('/api/save-file', { method:'POST', headers:{'Content-Type':'application/json'}, body: JSON.stringify({file:'config.yaml', content:y}) })
    .then(r=>r.json()).then(d => {
      if (d.status==='success') { state.rawConfigText=y; bridgeLog('[SYSTEM] config.yaml saved.','text-emerald-400 font-bold'); }
    });
}
function parseConfig(y) {
  const g = (rx, def) => { const m = y.match(rx); return m ? m[1].trim().replace(/['"]/g,'') : def; };
  document.getElementById('config-default-model').value = g(/\bdefault:\s*([^\s#\n]+)/, 'gemini-3.1-flash-lite');
  document.getElementById('config-provider').value = g(/\bprovider:\s*([^\s#\n]+)/, 'gemini');
  document.getElementById('config-max-turns').value = g(/\bmax_turns:\s*(\d+)/, '90');
  document.getElementById('config-gateway-timeout').value = g(/\bgateway_timeout:\s*(\d+)/, '1800');
  document.getElementById('config-max-retries').value = g(/\bapi_max_retries:\s*(\d+)/, '3');
  document.getElementById('config-task-guidance').checked = g(/\btask_completion_guidance:\s*([^\s]+)/,'true')==='true';
  document.getElementById('config-env-probe').checked = g(/\benvironment_probe:\s*([^\s]+)/,'true')==='true';
  document.getElementById('config-show-reasoning').checked = g(/\bshow_reasoning:\s*([^\s]+)/,'false')==='true';
  document.getElementById('config-checkpoints').checked = g(/checkpoints:\s*\n\s*enabled:\s*([^\s]+)/,'false')==='true';
}
function loadMemories() {
  fetch('/api/read-file?file=memories.md').then(r=>r.json()).then(d => {
    document.getElementById('memories-editor').value = d.content || localStorage.getItem('hermes_memories') || '# User Profile\n- OS: Linux\n- Level: Intermediate\n- Target: Cyber Dojo';
  }).catch(()=>{ document.getElementById('memories-editor').value = localStorage.getItem('hermes_memories') || ''; });
}
function saveMemories() {
  const c = document.getElementById('memories-editor').value;
  localStorage.setItem('hermes_memories', c);
  fetch('/api/save-file', { method:'POST', headers:{'Content-Type':'application/json'}, body: JSON.stringify({file:'memories.md', content:c}) })
    .then(r=>r.json()).then(d => { bridgeLog(d.status==='success' ? '[SYSTEM] Memories saved.' : `[WARN] ${d.error||'File not writable'}`, d.status==='success'?'text-emerald-400':'text-amber-400'); });
}

// ── Agent Status Polling ─────────────────────────────────────────────────────
function fetchAgentStatus() {
  fetch('/api/agent/status').then(r=>r.json()).then(data => {
    const prev = state.serverAgents;
    state.serverAgents = data;

    const keys = Object.keys(data);
    document.getElementById('sidebar-active-agents-count').textContent = `${keys.length} Active`;

    // Check if agent list changed
    const prevKeys = Object.keys(prev).sort().join(',');
    const newKeys = keys.sort().join(',');
    if (prevKeys !== newKeys) {
      renderAgents();
    }

    // Update each agent's console with new logs + status
    keys.forEach(name => {
      const agent = data[name];
      const prevCount = state.lastLogCounts[name] || 0;
      const newLogs = agent.logs.slice(prevCount);
      state.lastLogCounts[name] = agent.logs.length;

      // Update console
      const consoleEl = document.getElementById(`console-${css(name)}`);
      if (consoleEl && newLogs.length > 0) {
        newLogs.forEach(log => {
          const line = document.createElement('div');
          line.textContent = log;
          // Highlight agent responses vs system messages
          if (log.includes('[USER]')) line.className = 'text-white/70';
          else if (log.includes('[SYSTEM]')) line.className = 'text-slate-500';
          consoleEl.appendChild(line);
        });
        consoleEl.scrollTop = consoleEl.scrollHeight;
      }

      // Update status badge
      const badge = document.getElementById(`status-${css(name)}`);
      if (badge) {
        const statusMap = {
          'idle':    { text: 'IDLE',    cls: 'bg-slate-700 text-slate-300' },
          'working': { text: '🤔 THINKING...', cls: 'bg-indigo-600 text-white animate-pulse' },
          'auto':    { text: '🔄 AUTO-WORK', cls: 'bg-emerald-600 text-white animate-pulse' },
          'stopped': { text: '⏹ STOPPED', cls: 'bg-red-900 text-red-300' },
        };
        const s = statusMap[agent.status] || statusMap['idle'];
        badge.textContent = s.text;
        badge.className = `text-[8px] font-mono px-2 py-0.5 rounded ${s.cls}`;
      }

      // Update token counter
      const tok = document.getElementById(`tokens-${css(name)}`);
      if (tok) tok.textContent = `~${agent.token_count} tokens`;
    });
  }).catch(()=>{});
}

function css(name) { return name.replace(/[^a-zA-Z0-9]/g, ''); }

// ── Agent Card Rendering ─────────────────────────────────────────────────────
function renderAgents() {
  const container = document.getElementById('developer-agents-grid');
  if (!container) return;
  container.innerHTML = '';
  const agents = state.serverAgents;

  Object.keys(agents).forEach(name => {
    const a = agents[name];
    const colors = state.agentColors[name] || state.defaultColor;
    const cid = css(name);

    const card = document.createElement('div');
    card.className = `bg-slate-900 border border-stone-800 p-3 rounded-lg flex flex-col ${colors.glow} transition-all hover-scale`;
    card.style.minHeight = '420px';

    card.innerHTML = `
      <!-- Header -->
      <div class="flex justify-between items-start mb-2 pb-1 border-b border-stone-850">
        <div>
          <h3 class="font-bold ${colors.text} tech-font text-sm">${a.name}</h3>
          <p class="text-[9px] text-slate-500 font-mono">${a.role}</p>
        </div>
        <div class="flex flex-col items-end space-y-1">
          <select class="agent-model-select bg-slate-950 border border-stone-850 rounded text-[8px] font-mono ${colors.text} p-0.5 focus:outline-none cursor-pointer"
                  onchange="updateAgentModel('${name}', this.value)">
            <option value="Hermes-3-70B" ${a.model==='Hermes-3-70B'?'selected':''}>Hermes-3-70B</option>
            <option value="Qwen-2.5-Coder" ${a.model==='Qwen-2.5-Coder'?'selected':''}>Qwen-2.5-Coder</option>
            <option value="Llama-3.3-70B" ${a.model==='Llama-3.3-70B'?'selected':''}>Llama-3.3-70B</option>
            <option value="Gemini-3-Flash" ${a.model==='Gemini-3-Flash'?'selected':''}>Gemini-3-Flash</option>
            <option value="Gemini-3-Pro" ${a.model==='Gemini-3-Pro'?'selected':''}>Gemini-3-Pro</option>
          </select>
          <span id="status-${cid}" class="text-[8px] font-mono px-2 py-0.5 rounded bg-slate-700 text-slate-300">IDLE</span>
        </div>
      </div>

      <!-- Task directive -->
      <div class="mb-2 text-[9px] font-mono">
        <span class="text-slate-500 uppercase block mb-0.5">Active Directive:</span>
        <input type="text" id="task-${cid}" class="w-full bg-slate-950 border border-stone-850 rounded px-1.5 py-1 text-slate-300 focus:outline-none focus:border-indigo-500 text-[9px]"
               value="${esc(a.task)}"
               onchange="updateAgentTask('${name}', this.value)">
      </div>

      <!-- Control buttons -->
      <div class="flex space-x-1 mb-2">
        <button onclick="toggleAutoWork('${name}')" id="autobtn-${cid}"
                class="flex-1 ${a.auto_work ? 'bg-red-900 text-red-300 border-red-800/50' : 'bg-emerald-950 text-emerald-400 border-emerald-800/50'} border text-[8px] font-mono py-1.5 rounded font-bold uppercase tracking-wider transition">
          ${a.auto_work ? '⏹ Stop Auto' : '▶ Auto-Work'}
        </button>
        <button onclick="stopAgent('${name}')"
                class="bg-red-950/40 text-red-400 border border-red-900/20 text-[8px] font-mono py-1.5 px-2 rounded uppercase tracking-wider transition hover:bg-red-900/60">
          Stop
        </button>
        <button onclick="kickAgent('${name}')"
                class="bg-slate-950 text-slate-500 border border-stone-850 text-[8px] font-mono py-1.5 px-2 rounded uppercase tracking-wider transition hover:bg-red-950 hover:text-red-400">
          Kick
        </button>
      </div>

      <!-- Console output -->
      <div class="flex-grow bg-slate-950 border border-stone-850 rounded p-2 relative terminal-window mb-2" style="min-height:140px; max-height:180px;">
        <div id="console-${cid}" class="overflow-y-auto text-[9px] font-mono ${colors.console} space-y-0.5 pr-1 select-text scrollbar-thin h-full">
          ${a.logs.map(l => `<div>${esc(l)}</div>`).join('')}
        </div>
      </div>

      <!-- Prompt input -->
      <form onsubmit="sendPrompt(event, '${name}')" class="flex items-center bg-slate-950 border border-stone-800 rounded overflow-hidden">
        <input type="text" id="prompt-${cid}"
               class="flex-grow bg-transparent ${colors.console} font-mono text-[10px] p-1.5 focus:outline-none placeholder-slate-600"
               placeholder="Prompt ${a.name}..." autocomplete="off">
        <button type="submit" id="sendbtn-${cid}"
                class="bg-indigo-600 hover:bg-indigo-500 text-white font-mono text-[8px] font-bold px-2.5 py-1.5 transition uppercase">
          Send
        </button>
      </form>

      <!-- Token counter -->
      <div class="flex justify-between text-[7px] font-mono text-slate-600 mt-1 px-0.5">
        <span id="tokens-${cid}">~${a.token_count || 0} tokens</span>
        <span>CONV: ${a.conversation_length || 0} msgs</span>
      </div>
    `;
    container.appendChild(card);

    // Set initial log count
    state.lastLogCounts[name] = a.logs.length;
  });
}

function esc(s) { return String(s).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;'); }

// ── Agent Actions ────────────────────────────────────────────────────────────
function sendPrompt(e, agentName) {
  e.preventDefault();
  const cid = css(agentName);
  const input = document.getElementById(`prompt-${cid}`);
  const btn = document.getElementById(`sendbtn-${cid}`);
  const msg = input.value.trim();
  if (!msg) return;

  input.value = '';
  btn.disabled = true;
  btn.textContent = '...';

  // Show user message immediately in console
  const consoleEl = document.getElementById(`console-${cid}`);
  if (consoleEl) {
    const line = document.createElement('div');
    line.className = 'text-white/70';
    line.textContent = `[${new Date().toLocaleTimeString()}] [YOU] ${msg}`;
    consoleEl.appendChild(line);
    consoleEl.scrollTop = consoleEl.scrollHeight;
  }

  bridgeLog(`> Prompting ${agentName}: "${msg.slice(0,60)}${msg.length>60?'...':''}"`, 'text-white');

  fetch('/api/agent/prompt', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ agent: agentName, message: msg })
  })
    .then(r => r.json())
    .then(data => {
      btn.disabled = false;
      btn.textContent = 'SEND';
      if (data.error) {
        bridgeLog(`[ERROR] ${data.error}`, 'text-red-400');
      } else {
        bridgeLog(`[${agentName}] Response received (${data.token_count} tokens total).`, 'text-emerald-400');
        appendTimelineLog(`[RESPONSE] ${agentName} answered prompt.`, 'text-slate-400');
        // Also add to brainstorm deck
        appendBrainstormMessage(agentName, data.response.slice(0, 600));
      }
    })
    .catch(err => {
      btn.disabled = false;
      btn.textContent = 'SEND';
      bridgeLog(`[ERROR] Prompt failed: ${err}`, 'text-red-400');
    });
}

function stopAgent(name) {
  fetch('/api/agent/stop', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ agent: name })
  }).then(r => r.json()).then(d => {
    bridgeLog(`[SYSTEM] Agent '${name}' stopped.`, 'text-red-400');
    appendTimelineLog(`[SYSTEM] ${name} halted by operator.`, 'text-red-400');
    fetchAgentStatus();
  });
}

function toggleAutoWork(name) {
  const agent = state.serverAgents[name];
  const enabling = !agent?.auto_work;

  fetch('/api/agent/auto', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ agent: name, enabled: enabling })
  }).then(r => r.json()).then(d => {
    if (enabling) {
      bridgeLog(`[SYSTEM] Auto-work ENABLED for '${name}'. Agent is now working autonomously on the Dojo.`, 'text-emerald-400 font-bold');
      appendTimelineLog(`[AUTO] ${name} entered autonomous mode.`, 'text-emerald-400');
      appendBrainstormMessage('System Notification', `🔄 <strong>${name}</strong> is now working autonomously on its assigned task.`);
    } else {
      bridgeLog(`[SYSTEM] Auto-work DISABLED for '${name}'.`, 'text-amber-400');
    }
    // Force re-render to update button state
    setTimeout(() => { fetchAgentStatus(); renderAgents(); }, 500);
  });
}

function kickAgent(name) {
  if (Object.keys(state.serverAgents).length <= 1) {
    return bridgeLog('[ERROR] Cannot kick the last agent.', 'text-red-400');
  }
  if (!confirm(`Terminate and remove agent thread '${name}'?`)) return;

  fetch('/api/agent/remove', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ agent: name })
  }).then(r => r.json()).then(d => {
    bridgeLog(`[SYSTEM] Agent '${name}' kicked from bridge.`, 'text-red-400');
    appendTimelineLog(`[SYSTEM] ${name} evicted.`, 'text-red-400');
    appendBrainstormMessage('System Notification', `⚠️ <strong>${name}</strong> was kicked from the session.`);
    delete state.lastLogCounts[name];
    fetchAgentStatus();
    setTimeout(renderAgents, 300);
  });
}

function updateAgentModel(name, model) {
  fetch('/api/agent/update', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ agent: name, model: model })
  }).then(() => {
    bridgeLog(`[SYSTEM] ${name} model changed to ${model}.`, 'text-indigo-400');
  });
}

function updateAgentTask(name, task) {
  fetch('/api/agent/update', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ agent: name, task: task })
  }).then(() => {
    bridgeLog(`[SYSTEM] ${name} task updated: "${task.slice(0,60)}"`, 'text-indigo-400');
    appendTimelineLog(`[TASK] ${name} redirected to: ${task}`, 'text-slate-400');
  });
}

// ── Modals ────────────────────────────────────────────────────────────────────
function setupModals() {
  const addModal = document.getElementById('add-agent-modal');
  document.getElementById('btn-open-add-agent').addEventListener('click', () => { addModal.classList.remove('hidden'); document.getElementById('modal-agent-name').focus(); });
  const closeAdd = () => addModal.classList.add('hidden');
  document.getElementById('btn-close-add-agent').addEventListener('click', closeAdd);
  document.getElementById('btn-cancel-add-agent').addEventListener('click', closeAdd);
  document.getElementById('add-agent-form').addEventListener('submit', (e) => {
    e.preventDefault();
    const name = document.getElementById('modal-agent-name').value.trim();
    const role = document.getElementById('modal-agent-role').value.trim();
    const model = document.getElementById('modal-agent-model').value;
    const task = document.getElementById('modal-agent-task').value.trim();
    if (!name) return;

    fetch('/api/agent/register', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name, role, model, task })
    }).then(r => r.json()).then(d => {
      if (d.status === 'registered') {
        closeAdd();
        document.getElementById('add-agent-form').reset();
        bridgeLog(`[SYSTEM] Deployed '${name}' (${role}) under ${model}.`, 'text-indigo-400 font-bold');
        appendTimelineLog(`[SYSTEM] Spawned subagent: ${name}`, 'text-indigo-400');
        appendBrainstormMessage('System Notification', `🚀 <strong>${name}</strong> (${role}) deployed under <code>${model}</code>.`);
        fetchAgentStatus();
        setTimeout(renderAgents, 300);
      } else {
        alert(d.error || 'Agent already exists.');
      }
    });
  });

  // Skills modal
  const skillModal = document.getElementById('create-skill-modal');
  document.getElementById('btn-open-create-skill').addEventListener('click', () => { skillModal.classList.remove('hidden'); });
  const closeSkill = () => skillModal.classList.add('hidden');
  document.getElementById('btn-close-create-skill').addEventListener('click', closeSkill);
  document.getElementById('btn-cancel-create-skill').addEventListener('click', closeSkill);
  document.getElementById('create-skill-form').addEventListener('submit', (e) => {
    e.preventDefault();
    const id = document.getElementById('modal-skill-id').value.trim();
    const name = document.getElementById('modal-skill-name').value.trim();
    const desc = document.getElementById('modal-skill-desc').value.trim();
    const content = `# ${name}\nSkill ID: ${id}\nDescription: ${desc}\n\n## Execution Trajectory\nGenerated via Aether's World Skill Hub.`;
    fetch('/api/save-file', { method:'POST', headers:{'Content-Type':'application/json'}, body: JSON.stringify({file:`skills/${id}.md`, content}) })
      .then(r=>r.json()).then(d => {
        if (d.status==='success') {
          state.skills.push({id, name, desc, usages:0, level:1});
          renderSkills();
          closeSkill();
          document.getElementById('create-skill-form').reset();
          bridgeLog(`[SKILL] '${name}' registered under skills/${id}.md`, 'text-emerald-400 font-bold');
        }
      });
  });
}

// ── Skills Hub ───────────────────────────────────────────────────────────────
function renderSkills() {
  const c = document.getElementById('skills-list-container');
  if (!c) return;
  c.innerHTML = '';
  state.skills.forEach(s => {
    const card = document.createElement('div');
    card.className = "bg-slate-950 border border-stone-850 p-4 rounded-lg flex flex-col justify-between h-[155px] shadow hover:border-amber-500/40 transition";
    card.innerHTML = `
      <div>
        <div class="flex justify-between items-center mb-1 border-b border-stone-900 pb-1">
          <span class="text-[10px] font-bold text-amber-400 tracking-wider font-mono">${s.id}</span>
          <span class="bg-amber-500/10 text-amber-300 border border-amber-500/20 text-[8px] px-1.5 py-0.5 rounded">LVL ${s.level}</span>
        </div>
        <h4 class="text-xs font-bold text-slate-200">${s.name}</h4>
        <p class="text-[10px] text-slate-400 mt-1 line-clamp-2">${s.desc}</p>
      </div>
      <div class="flex justify-between items-center text-[8px] font-mono text-slate-500 pt-2 border-t border-stone-900">
        <span>usages: <strong>${s.usages}</strong></span>
        <span class="text-slate-600">COMPILED</span>
      </div>
    `;
    c.appendChild(card);
  });
}
function optimizeSkills() {
  bridgeLog('[SYSTEM] Optimizing skill compilation indexes...', 'text-amber-400');
  setTimeout(() => {
    state.skills.forEach(s => { s.usages += Math.floor(Math.random()*5)+1; if (s.usages > s.level*20) s.level++; });
    renderSkills();
    bridgeLog('[SYSTEM] Skills optimized.', 'text-emerald-400 font-bold');
  }, 1000);
}

// ── Project Scope ────────────────────────────────────────────────────────────
function handleProjectScopeChange(e) {
  state.activeProject = e.target.value;
  document.getElementById('active-project-label').textContent = e.target.value;
  document.getElementById('sidebar-project-name').textContent = e.target.value;
  bridgeLog(`Project scope changed to: ${e.target.value}`, 'text-indigo-400');
  appendTimelineLog(`[SYSTEM] Project context → ${e.target.value}`, 'text-indigo-400');
}

// ── Brainstorm Deck ──────────────────────────────────────────────────────────
function appendBrainstormMessage(sender, text) {
  const c = document.getElementById('brainstorm-chat-container');
  if (!c) return;
  const time = new Date().toLocaleTimeString([], {hour:'2-digit',minute:'2-digit',second:'2-digit'});
  const colorMap = { 'Arch-Hermes':'text-indigo-400','Dev-Qwen':'text-emerald-400','Linter-Llama':'text-amber-400','User-Operator':'text-white font-bold','System Notification':'text-slate-500' };
  const color = colorMap[sender] || 'text-purple-400';
  const msg = document.createElement('div');
  msg.className = 'text-xs font-mono leading-relaxed p-1.5';
  msg.innerHTML = `<span class="text-[9px] ${color} font-bold uppercase tracking-wider mb-0.5 block">${sender} • ${time}</span>
    <div class="text-slate-200 bg-slate-900/40 p-2 rounded border border-stone-850/50 whitespace-pre-wrap">${text}</div>`;
  c.appendChild(msg);
  c.scrollTop = c.scrollHeight;
}

function handleBrainstormInject(e) {
  e.preventDefault();
  const input = document.getElementById('brainstorm-inject-input');
  const prompt = input.value.trim();
  if (!prompt) return;
  appendBrainstormMessage('User-Operator', prompt);
  input.value = '';
  // Broadcast to first active agent
  const agents = Object.keys(state.serverAgents);
  if (agents.length > 0) {
    fetch('/api/agent/prompt', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ agent: agents[0], message: `[Brainstorm Discussion] The operator said: "${prompt}". Respond as part of a team discussion.` })
    }).then(r => r.json()).then(d => {
      if (d.response) appendBrainstormMessage(agents[0], d.response.slice(0, 800));
    });
  }
}

// ── CLI Bridge ───────────────────────────────────────────────────────────────
function bridgeLog(text, cls='text-emerald-500') {
  const log = document.getElementById('operational-terminal-log');
  if (!log) return;
  const line = document.createElement('div');
  line.className = cls;
  line.innerHTML = `[${new Date().toLocaleTimeString()}] ${text}`;
  log.appendChild(line);
  log.scrollTop = log.scrollHeight;
}

function appendTimelineLog(text, cls='text-slate-300') {
  const tl = document.getElementById('project-timeline');
  if (!tl) return;
  const item = document.createElement('div');
  item.className = cls;
  item.textContent = `[${new Date().toLocaleTimeString()}] ${text}`;
  tl.appendChild(item);
  tl.scrollTop = tl.scrollHeight;
}

function handleOperationalSubmit(e) {
  e.preventDefault();
  const input = document.getElementById('operational-input-box');
  const cmd = input.value.trim();
  if (!cmd) return;
  bridgeLog(`&gt; ${cmd}`, 'text-white');
  input.value = '';
  parseBridgeCommand(cmd);
}

function parseBridgeCommand(raw) {
  const lower = raw.toLowerCase();
  if (lower === '/help') {
    bridgeLog("Commands:", "text-slate-400");
    bridgeLog("  <span class='text-white'>/project &lt;name&gt;</span> - Set project context", "text-slate-400");
    bridgeLog("  <span class='text-white'>/target &lt;agent&gt; &lt;directive&gt;</span> - Instruct agent", "text-slate-400");
    bridgeLog("  <span class='text-white'>/auto &lt;agent&gt;</span> - Toggle auto-work", "text-slate-400");
    bridgeLog("  <span class='text-white'>/stop &lt;agent&gt;</span> - Stop an agent", "text-slate-400");
    bridgeLog("  <span class='text-white'>/stopall</span> - Stop all agents", "text-slate-400");
    bridgeLog("  <span class='text-white'>/status</span> - Print bridge diagnostics", "text-slate-400");
    bridgeLog("  <span class='text-white'>/github</span> - GitHub push guide", "text-slate-400");
    return;
  }
  if (lower.startsWith('/project ')) {
    state.activeProject = raw.substring(9);
    document.getElementById('active-project-label').textContent = state.activeProject;
    document.getElementById('sidebar-project-name').textContent = state.activeProject;
    bridgeLog(`Project → ${state.activeProject}`, 'text-indigo-400');
    return;
  }
  if (lower.startsWith('/target ')) {
    const parts = raw.substring(8).split(' ');
    if (parts.length < 2) return bridgeLog("Usage: /target <agent> <message>", "text-red-400");
    const targetName = parts[0];
    const msg = parts.slice(1).join(' ');
    const match = Object.keys(state.serverAgents).find(k => k.toLowerCase().includes(targetName.toLowerCase()));
    if (!match) return bridgeLog(`Agent '${targetName}' not found.`, 'text-red-400');
    fetch('/api/agent/prompt', { method:'POST', headers:{'Content-Type':'application/json'}, body: JSON.stringify({agent:match, message:msg}) })
      .then(r=>r.json()).then(d => {
        if (d.response) { bridgeLog(`[${match}] ${d.response.slice(0,200)}...`, 'text-emerald-400'); appendBrainstormMessage(match, d.response.slice(0,600)); }
        else bridgeLog(`[ERROR] ${d.error}`, 'text-red-400');
      });
    return;
  }
  if (lower.startsWith('/auto ')) {
    const n = raw.substring(6).trim();
    const match = Object.keys(state.serverAgents).find(k => k.toLowerCase().includes(n.toLowerCase()));
    if (match) toggleAutoWork(match);
    else bridgeLog(`Agent '${n}' not found.`, 'text-red-400');
    return;
  }
  if (lower.startsWith('/stop ')) {
    const n = raw.substring(6).trim();
    const match = Object.keys(state.serverAgents).find(k => k.toLowerCase().includes(n.toLowerCase()));
    if (match) stopAgent(match);
    else bridgeLog(`Agent '${n}' not found.`, 'text-red-400');
    return;
  }
  if (lower === '/stopall') {
    Object.keys(state.serverAgents).forEach(name => stopAgent(name));
    bridgeLog('[SYSTEM] All agents halted.', 'text-red-400 font-bold');
    return;
  }
  if (lower === '/status') {
    const agents = Object.keys(state.serverAgents);
    bridgeLog(`Bridge: ACTIVE | Agents: ${agents.length} | Project: ${state.activeProject}`, 'text-slate-400');
    agents.forEach(n => {
      const a = state.serverAgents[n];
      bridgeLog(`  ${n} [${a.status}] model=${a.model} tokens=${a.token_count}`, 'text-slate-400');
    });
    return;
  }
  if (lower === '/github') {
    bridgeLog("--- GitHub Push Guide ---", "text-indigo-400");
    bridgeLog("git remote add origin https://github.com/USER/REPO.git", "text-white");
    bridgeLog("git branch -M main && git push -u origin main", "text-white");
    return;
  }
  // Default: broadcast as prompt to all agents
  bridgeLog(`Broadcasting to all agents...`, 'text-slate-400');
  Object.keys(state.serverAgents).forEach(name => {
    fetch('/api/agent/prompt', { method:'POST', headers:{'Content-Type':'application/json'}, body: JSON.stringify({agent:name, message:raw}) })
      .then(r=>r.json()).then(d => {
        if (d.response) appendBrainstormMessage(name, d.response.slice(0,400));
      });
  });
}
