// Aether's World - Operational Control Bridge Logic
// Built using modular, vanilla Javascript and native Web APIs

// Global State
const state = {
  activeProject: 'Cyber Dojo',
  agents: {
    'Arch-Hermes': {
      id: 'arch',
      name: 'Arch-Hermes',
      role: 'Lead AI Architect',
      model: 'Hermes-3-70B',
      progress: 12,
      logs: [
        'Bootstrapping project architecture...',
        'Target scope: Cyber Dojo sandbox simulator.',
        'Analyzing MITRE ATT&CK matrices for CGI execution footprint.'
      ],
      stepIndex: 0,
      tasks: [
        'Mapping CGI-bin CVE vectors for scenario layout',
        'Designing node connection paths for 2D visualizer',
        'Formulating linter verification logic benchmarks',
        'Documenting PDO prepared query mitigations'
      ]
    },
    'Dev-Qwen': {
      id: 'dev',
      name: 'Dev-Qwen',
      role: 'Local Lead Coder',
      model: 'Qwen-2.5-Coder',
      progress: 35,
      logs: [
        'Initiating code workspace bindings...',
        'Injecting HTML/JS visual layouts.',
        'Writing style overrides in dashboard.css.'
      ],
      stepIndex: 0,
      tasks: [
        'Coding interactive network node click handlers',
        'Polishing t-shirt SVG mockup drawing logic',
        'Implementing SQL query union extraction dataset',
        'Adding local served port 8080 listeners'
      ]
    },
    'Linter-Llama': {
      id: 'linter',
      name: 'Linter-Llama',
      role: 'QA & Environment Audit',
      model: 'Llama-3.3-70B',
      progress: 20,
      logs: [
        'Verifying .gitignore settings...',
        'Auditing config.yaml variables pool.',
        'Probing local virtualenv package imports.'
      ],
      stepIndex: 0,
      tasks: [
        'Validating secret tokens exclusion rules',
        'Auditing JSON parsing error boundaries',
        'Probing Nginx gateway port configurations',
        'Running dry linter checks over index.html'
      ]
    }
  }
};

// Load saved agent models from localStorage on bootstrap
Object.keys(state.agents).forEach(k => {
  const savedModel = localStorage.getItem(`${k}-model`);
  if (savedModel) {
    state.agents[k].model = savedModel;
  }
});

document.addEventListener('DOMContentLoaded', () => {
  // Setup CLI Form Handler
  document.getElementById('operational-input-form').addEventListener('submit', handleOperationalSubmit);
  
  // Set initial project labels
  updateProjectUI();

  // Setup model selectors and update dropdown defaults from state
  Object.keys(state.agents).forEach(k => {
    const agent = state.agents[k];
    const selectEl = document.getElementById(`select-${agent.id}-model`);
    if (selectEl) {
      selectEl.value = agent.model;
      selectEl.addEventListener('change', (e) => handleModelChange(k, e.target.value));
    }
  });

  // Run Developer simulator loops
  setInterval(simulateDevelopersTick, 1500);
});

// Update Project label on header/sidebar
function updateProjectUI() {
  document.getElementById('active-project-label').textContent = state.activeProject;
  document.getElementById('sidebar-project-name').textContent = state.activeProject;
}

// Action: Handle dropdown model change
function handleModelChange(agentName, modelValue) {
  const agent = state.agents[agentName];
  if (agent) {
    agent.model = modelValue;
    localStorage.setItem(`${agentName}-model`, modelValue);
    printToBridgeLog(`[SYSTEM] ${agentName} core configuration updated to: <span class="text-white font-bold">${modelValue}</span>.`, "text-indigo-400");
    appendTimelineLog(`[SYSTEM] ${agentName} reconfigured to ${modelValue}`, "text-indigo-400");
  }
}

// Tick Simulation: Developer agents coding, linting, committing
function simulateDevelopersTick() {
  let totalProgress = 0;
  const agentNames = Object.keys(state.agents);

  agentNames.forEach(name => {
    const agent = state.agents[name];
    
    // Increment progress
    const inc = Math.floor(Math.random() * 6) + 2;
    agent.progress = Math.min(agent.progress + inc, 100);
    
    // Update individual progress bar & text in DOM
    const textEl = document.getElementById(`${agent.id}-progress-text`);
    const barEl = document.getElementById(`${agent.id}-progress-bar`);
    if (textEl) textEl.textContent = `${agent.progress}%`;
    if (barEl) barEl.style.width = `${agent.progress}%`;

    totalProgress += agent.progress;

    // Periodically add log lines to agent console
    if (Math.random() > 0.4 && agent.progress < 100) {
      const activeTask = agent.tasks[agent.stepIndex % agent.tasks.length];
      const logLine = `[${name}] ${activeTask}... (progress: ${agent.progress}%)`;
      agent.logs.push(logLine);
      
      appendAgentConsoleLog(agent.id, logLine);
      
      // Rotate tasks
      if (Math.random() > 0.7) {
        agent.stepIndex++;
      }
    }

    // Check for developer commit completion
    if (agent.progress >= 100) {
      agent.progress = 0; // reset for next dev cycle
      
      const commitHash = Math.random().toString(16).substring(2, 9);
      const commitMessage = `[COMMIT] ${name}: Finished module stage - ${agent.tasks[agent.stepIndex % agent.tasks.length]} (hash: ${commitHash})`;
      
      // Write to project timeline
      appendTimelineLog(commitMessage, "text-emerald-400 font-bold");
      
      // Reset agent log console
      const consoleEl = document.getElementById(`${agent.id}-console`);
      if (consoleEl) {
        consoleEl.innerHTML = `<div>[${name}] Starting new feature branch task.</div><div class="cursor-blink"></div>`;
      }
    }
  });

  // Update overall dev project progress metric (average)
  const averageProgress = Math.floor(totalProgress / agentNames.length);
  document.getElementById('dev-project-progress').textContent = `${averageProgress}%`;
}

// Append log to individual agent console
function appendAgentConsoleLog(agentId, text) {
  const consoleDiv = document.getElementById(`${agentId}-console`);
  if (!consoleDiv) return;

  const line = document.createElement('div');
  line.textContent = text;

  const cursor = consoleDiv.querySelector('.cursor-blink');
  if (cursor) {
    consoleDiv.insertBefore(line, cursor);
  } else {
    consoleDiv.appendChild(line);
  }

  consoleDiv.scrollTop = consoleDiv.scrollHeight;
}

// Append log to project timeline
function appendTimelineLog(text, colorClass = "text-slate-300") {
  const timelineDiv = document.getElementById('project-timeline');
  if (!timelineDiv) return;

  const item = document.createElement('div');
  item.className = colorClass;
  item.textContent = `[${new Date().toLocaleTimeString()}] ${text}`;
  
  timelineDiv.appendChild(item);
  timelineDiv.scrollTop = timelineDiv.scrollHeight;
}

// --- CLI OPERATIONAL BRIDGE PARSER ---

function printToBridgeLog(text, colorClass = "text-emerald-500") {
  const logDiv = document.getElementById('operational-terminal-log');
  if (!logDiv) return;

  const line = document.createElement('div');
  line.className = colorClass;
  line.innerHTML = `[${new Date().toLocaleTimeString()}] ${text}`;
  logDiv.appendChild(line);

  logDiv.scrollTop = logDiv.scrollHeight;
}

function handleOperationalSubmit(e) {
  e.preventDefault();

  const inputBox = document.getElementById('operational-input-box');
  const command = inputBox.value.trim();
  if (!command) return;

  // Print entry
  printToBridgeLog(`&gt; ${command}`, "text-white");
  inputBox.value = '';

  parseBridgeCommand(command);
}

function parseBridgeCommand(rawCmd) {
  const lower = rawCmd.toLowerCase();

  // 1. Help Guide
  if (lower === '/help') {
    printToBridgeLog("Operational Bridge Commands:", "text-slate-400");
    printToBridgeLog("  <span class='text-white'>/project &lt;name&gt;</span> - Set active project context", "text-slate-400");
    printToBridgeLog("  <span class='text-white'>/target &lt;agent_name&gt; &lt;directive&gt;</span> - Instruct a specific agent", "text-slate-400");
    printToBridgeLog("  <span class='text-white'>/commit &lt;msg&gt;</span> - Inject simulated git commit line to project log", "text-slate-400");
    printToBridgeLog("  <span class='text-white'>/github</span> - Display copy-paste guide to push local repo to GitHub", "text-slate-400");
    printToBridgeLog("  <span class='text-white'>/status</span> - Print diagnostic status of bridge connections", "text-slate-400");
    printToBridgeLog("  <span class='text-white'>/help</span> - Display this guide", "text-slate-400");
    return;
  }

  // 2. Project Assignment
  if (lower.startsWith('/project ')) {
    const projName = rawCmd.substring(9);
    state.activeProject = projName;
    updateProjectUI();
    
    printToBridgeLog(`Project scope changed. Staging directory: ~/.hermes/ for project: ${projName}`, "text-indigo-400");
    appendTimelineLog(`[SYSTEM] Project workspace context changed to: ${projName}`, "text-indigo-400");
    return;
  }

  // 3. Target Agent Directive
  if (lower.startsWith('/target ')) {
    const args = rawCmd.substring(8).split(' ');
    if (args.length < 2) {
      printToBridgeLog("Usage: /target &lt;agent_name&gt; &lt;directive&gt;", "text-red-400");
      return;
    }
    
    // Find agent matching name prefix
    const targetName = args[0].toLowerCase();
    const directive = args.slice(1).join(' ');
    
    const matchingKey = Object.keys(state.agents).find(k => k.toLowerCase().includes(targetName));
    if (!matchingKey) {
      printToBridgeLog(`Developer agent matching '${args[0]}' not found on active bridge threads.`, "text-red-400");
      return;
    }

    const agent = state.agents[matchingKey];
    const logLine = `[USER DIRECTIVE] Received task: "${directive}". Prioritizing...`;
    
    agent.logs.push(logLine);
    appendAgentConsoleLog(agent.id, `\n*** DIRECTIVE RECEIPT ***\n${logLine}\n`);
    
    printToBridgeLog(`Instruction routed to developer '${agent.name}' successfully.`, "text-emerald-400");
    return;
  }

  // 4. Commit Simulation
  if (lower.startsWith('/commit ')) {
    const msg = rawCmd.substring(8);
    appendTimelineLog(`[COMMIT] User Bridge: ${msg}`, "text-slate-300");
    printToBridgeLog(`Commit simulated in log registry.`, "text-emerald-400");
    return;
  }

  // 5. Status
  if (lower === '/status') {
    printToBridgeLog("Bridge Connection: ESTABLISHED", "text-slate-400");
    printToBridgeLog("Active Scopes: 1 project target, 3 coding agents", "text-slate-400");
    printToBridgeLog(`Selected Project: ${state.activeProject}`, "text-slate-400");
    return;
  }

  // 6. GitHub helper
  if (lower === '/github') {
    printToBridgeLog("--- GitHub Repository Linkage Guide ---", "text-indigo-400");
    printToBridgeLog("Step 1: Create a repository on your GitHub account at: <a href='https://github.com/new' target='_blank' class='text-white underline'>https://github.com/new</a>", "text-slate-400");
    printToBridgeLog("Step 2: Add origin remote inside Aether's bridge terminal:", "text-slate-400");
    printToBridgeLog("<code class='text-white select-all bg-slate-950 p-1 block mt-1 border border-stone-850 rounded'>git remote add origin https://github.com/YOUR_USERNAME/YOUR_REPOSITORY.git</code>", "text-slate-400");
    printToBridgeLog("Step 3: Rename default branch and push files to GitHub:", "text-slate-400");
    printToBridgeLog("<code class='text-white select-all bg-slate-950 p-1 block mt-1 border border-stone-850 rounded'>git branch -M main && git push -u origin main</code>", "text-slate-400");
    printToBridgeLog("Staged files are protected by local <code>.gitignore</code> parameters.", "text-indigo-400");
    return;
  }

  // Default: Broadcast to all developer agents
  printToBridgeLog(`Broadcasting task directive to all developer agents...`, "text-slate-400");
  
  Object.keys(state.agents).forEach(k => {
    const agent = state.agents[k];
    appendAgentConsoleLog(agent.id, `\n[BROADCAST] ${rawCmd}\n[${agent.name}] Acknowledged. Appending to task weights.`);
  });
  
  printToBridgeLog(`Broadcast completed. All developer threads are adapting.`, "text-emerald-400");
}
