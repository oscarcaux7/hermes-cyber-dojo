// Hermes Cyber Dojo Simulation Logic
// Built using modular, vanilla Javascript and native Web APIs

// Configuration Scenarios database
const SCENARIO_DATABASE = {
  unauth_rce: {
    name: "Unauthenticated RCE (Web App)",
    targetIp: "10.10.10.80",
    stages: [
      {
        phase: "reconnaissance",
        title: "Reconnaissance Phase",
        redLog: "[RED AGENT] Performing Nmap port scan on target 10.10.10.80...\n[RED AGENT] Found HTTP server active on port 80 (Apache/2.4.41).\n[RED AGENT] Index directory contains obsolete CGI script: '/cgi-bin/status.sh'.",
        blueLog: "[BLUE AGENT] Detected incoming connection requests from 10.10.14.3.\n[BLUE AGENT] Access log: GET / HTTP/1.1 (Nmap scan signature block triggered).",
        explanation: {
          sender: "Hermes Guide",
          typeClass: "chat-bubble-hermes-explainer",
          text: "🔍 **How Attackers Think**: A Red Team agent starts by exploring the attack surface (Reconnaissance). Just like looking for open windows on a house, Nmap checks which ports are open. In this scenario, we found an outdated CGI script (`status.sh`) active on port 80."
        }
      },
      {
        phase: "exploitation",
        title: "Exploitation Attempt",
        redLog: "[RED AGENT] Initiating payload delivery to CGI-bin script...\n[RED AGENT] Injecting bash environment variables (Shellshock RCE pattern).\n[RED AGENT] Payload: () { :;}; echo; /bin/bash -c 'id'",
        blueLog: "[BLUE AGENT] WARNING: IDS Alert triggered: signature matched Shellshock vulnerability attempt on CGI-bin status.sh.\n[BLUE AGENT] Remote host 10.10.14.3 attempted bash execution.",
        explanation: {
          sender: "Red Team Explains",
          typeClass: "chat-bubble-red-explainer",
          text: "💥 **The Exploit Step**: The CGI script handles incoming headers using an outdated version of Bash. By injecting specific shell characters `() { :;};`, we trick the system into running our own shell commands immediately. This is known as **Shellshock** (CVE-2014-6271)."
        }
      },
      {
        phase: "breached",
        title: "Target Breached & Shell Spawned",
        redLog: "[RED AGENT] Exploit payload returned code 200.\n[RED AGENT] Target uid=33(www-data) gid=33(www-data) groups=33(www-data).\n[RED AGENT] Reverse shell active. Pipe opened on local socket port 4444.\n[RED AGENT] Accessing secure environment variables pool.",
        blueLog: "[BLUE AGENT] CRITICAL: Unauthorized shell spawned by process /var/www/cgi-bin/status.sh.\n[BLUE AGENT] Outgoing socket connection detected: 10.10.10.80:59281 -> 10.10.14.3:4444.",
        explanation: {
          sender: "Blue Team Explains",
          typeClass: "chat-bubble-blue-explainer",
          text: "🚨 **Breached State**: The attack succeeded. A reverse shell (outbound terminal socket) has been established to the attacker's IP. The attacker is now running system commands under the web server's credentials (`www-data`). We need to containment-isolate the node immediately."
        }
      },
      {
        phase: "detected",
        title: "Defensive Diagnostics & Quarantine",
        redLog: "[RED AGENT] Attempting credential harvesting from local files...\n[RED AGENT] Access denied on /etc/shadow.\n[RED AGENT] Connection lost! Socket closed unexpectedly.",
        blueLog: "[BLUE AGENT] Isolating network interface eth0 on target container 10.10.10.80...\n[BLUE AGENT] Blocking outbound traffic to port 4444.\n[BLUE AGENT] Terminating process pid=4810 (bash reverse shell).",
        explanation: {
          sender: "Hermes Guide",
          typeClass: "chat-bubble-hermes-explainer",
          text: "🛡️ **Triage & Quarantine**: When a breach occurs, time is critical. The Blue agent runs diagnostics, finds the suspicious process PID, kills the shell socket, and isolates the target machine inside a separate network bridge (Quarantine)."
        }
      },
      {
        phase: "patched",
        title: "System Patched & Remediated",
        redLog: "[RED AGENT] Retrying Shellshock payload delivery...\n[RED AGENT] Injection blocked. Target server returned error 403 (Forbidden).\n[RED AGENT] Scan complete. Target node secured.",
        blueLog: "[BLUE AGENT] Upgrading bash shell dependencies: apt-get install --only-upgrade bash...\n[BLUE AGENT] Upgrading CGI permissions profile. Restricting access controls.\n[BLUE AGENT] Threat level: NORMAL. Linter dry-runs successful.",
        explanation: {
          sender: "Blue Team Explains",
          typeClass: "chat-bubble-blue-explainer",
          text: "✅ **Remediation Completed**: To fix Shellshock permanently, we upgraded the vulnerable `bash` binary package to a secure release. Retrying the exploit now yields a failed request because the server no longer compiles arbitrary header tokens."
        }
      }
    ]
  },
  sql_injection: {
    name: "SQL Injection Data Leak",
    targetIp: "10.10.10.95",
    stages: [
      {
        phase: "reconnaissance",
        title: "Database Mapping",
        redLog: "[RED AGENT] Accessing web app login interface: http://10.10.10.80/login.php\n[RED AGENT] Testing login input field for special quote sequences...\n[RED AGENT] Injecting username query: admin' OR '1'='1",
        blueLog: "[BLUE AGENT] Query log: SELECT * FROM users WHERE user = 'admin' OR '1'='1' AND pass = ''\n[BLUE AGENT] Detected potential database parameter manipulation.",
        explanation: {
          sender: "Hermes Guide",
          typeClass: "chat-bubble-hermes-explainer",
          text: "🔍 **Finding SQL Injection**: In SQL queries, single quotes `'` define strings. By inputting a quote, the Red agent breaks out of the intended format and injects a boolean clause (`OR '1'='1`) which is always true, bypassing authentication."
        }
      },
      {
        phase: "exploitation",
        title: "Database Union Extraction",
        redLog: "[RED AGENT] Attempting database schemas extraction via UNION SELECT...\n[RED AGENT] Payload: ' UNION SELECT null, username, password FROM users -- \n[RED AGENT] Found schema table names and fields.",
        blueLog: "[BLUE AGENT] WARNING: Multiple SQL parsing exceptions triggered by request IP 10.10.14.3.\n[BLUE AGENT] Web server error log: Column mismatch count error generated in SQL statement.",
        explanation: {
          sender: "Red Team Explains",
          typeClass: "chat-bubble-red-explainer",
          text: "💥 **Data Leaking**: We use the SQL `UNION` operator to join the original search queries with a new SELECT statement targeting the sensitive `users` table. This allows displaying usernames and password hashes directly on the user page."
        }
      },
      {
        phase: "breached",
        title: "Sensitive Database Breached",
        redLog: "[RED AGENT] Extracting administrator password hashes...\n[RED AGENT] Found: admin:$2y$10$8hF... (Bcrypt hashed password)\n[RED AGENT] Dumping users registry list. Task successfully executed.",
        blueLog: "[BLUE AGENT] ALERT: Query returned unusually large result set (100 rows fetched on login page).\n[BLUE AGENT] Logging database access from unauthenticated session ID.",
        explanation: {
          sender: "Blue Team Explains",
          typeClass: "chat-bubble-blue-explainer",
          text: "🚨 **Database Compromised**: Hashed credential records have been dumped. If left unchecked, the attacker can crack the bcrypt hashes offline to discover plain-text administrator passwords. We must immediately lock access keys."
        }
      },
      {
        phase: "detected",
        title: "Access Control Containment",
        redLog: "[RED AGENT] Attempting secondary SQL read dump...\n[RED AGENT] Request failed. Connection closed.",
        blueLog: "[BLUE AGENT] Applying strict rate limits to login page queries...\n[BLUE AGENT] Disabling database user account 'guest_web' write privileges.\n[BLUE AGENT] Rotating administrator password keys.",
        explanation: {
          sender: "Hermes Guide",
          typeClass: "chat-bubble-hermes-explainer",
          text: "🛡️ **Access Lockdown**: The Blue agent detects the query anomalies, revokes default user credentials, locks out the web app database account to prevent further extraction, and rotates account keys."
        }
      },
      {
        phase: "patched",
        title: "SQL Query Parameterized",
        redLog: "[RED AGENT] Retrying UNION SQL Injection...\n[RED AGENT] Query treated as string literal pass. login failed.\n[RED AGENT] Threat vector nullified.",
        blueLog: "[BLUE AGENT] Patching PHP source: replacing raw queries with Prepared Statements (PDO bindings).\n[BLUE AGENT] SQL code verified. Threat level: NORMAL.",
        explanation: {
          sender: "Blue Team Explains",
          typeClass: "chat-bubble-blue-explainer",
          text: "✅ **Remediation Completed**: We replaced dynamic SQL concatenations with **Prepared Statements** (PDO parameterized queries). Because the SQL compiler separates command instructions from string parameters, inputting `'` now has no effect on statement logic."
        }
      }
    ]
  }
};

// State Engine variables
let activeScenario = 'unauth_rce';
let currentStageIndex = -1; // -1 means initial reset state

document.addEventListener('DOMContentLoaded', () => {
  // Listeners
  document.getElementById('scenario-selector').addEventListener('change', handleScenarioChange);
  document.getElementById('btn-exploit').addEventListener('click', runExploitStep);
  document.getElementById('btn-detect').addEventListener('click', runDetectStep);
  document.getElementById('btn-patch').addEventListener('click', runPatchStep);
  document.getElementById('btn-reset').addEventListener('click', resetEnvironment);

  // Initialize
  resetEnvironment();
  animateAgents();
});

// Live Agents Animation Loop
function animateAgents() {
  const red = document.getElementById('moving-red-agent');
  const blue = document.getElementById('moving-blue-agent');
  
  if (red) {
    // Red attacker moves outside castle (left side, X: 5% to 45%, Y: 10% to 80%)
    setInterval(() => {
      const rx = 5 + Math.random() * 40;
      const ry = 10 + Math.random() * 70;
      red.style.left = `${rx}%`;
      red.style.top = `${ry}%`;
      
      const redSkills = ['Port Scanner', 'SQL Injection', 'Brute Force', 'Payload Delivery', 'Recon', 'Exploit'];
      const skillSpan = red.querySelector('span');
      if(skillSpan) skillSpan.textContent = `Skill: ${redSkills[Math.floor(Math.random() * redSkills.length)]}`;
    }, 2000);
  }

  if (blue) {
    // Blue defender moves inside castle (right side, X: 70% to 90%, Y: 20% to 60%)
    setInterval(() => {
      const bx = 70 + Math.random() * 20;
      const by = 20 + Math.random() * 40;
      blue.style.left = `${bx}%`;
      blue.style.top = `${by}%`;

      const blueSkills = ['Packet Filter', 'Log Analysis', 'IDS Monitor', 'Patching', 'Audit', 'Firewall Check'];
      const skillSpan = blue.querySelector('span');
      if(skillSpan) skillSpan.textContent = `Skill: ${blueSkills[Math.floor(Math.random() * blueSkills.length)]}`;
    }, 2500);
  }
}

// Reset simulation deck to clean blueprint state
function resetEnvironment() {
  currentStageIndex = -1;
  const db = SCENARIO_DATABASE[activeScenario];

  // Reset visual node glows
  resetNodeVisuals();
  
  // Set default IPs
  document.getElementById('target-ip-label').textContent = `IP: ${db.targetIp}`;

  // Clear Terminal logs
  const redConsole = document.getElementById('red-console');
  const blueConsole = document.getElementById('blue-console');
  redConsole.innerHTML = `<div>[RED AGENT] Core initialized. Target host: ${db.targetIp}</div><div>[RED AGENT] Awaiting your manual exploit command...</div><div class="cursor-blink"></div>`;
  blueConsole.innerHTML = `<div>[BLUE AGENT] Auditing process tree...</div><div>[BLUE AGENT] Host systems active. Monitoring port footprints...</div><div class="cursor-blink"></div>`;

  // Clear Guide timeline & print initial greeting
  const explainerContainer = document.getElementById('explainer-dialog-container');
  explainerContainer.innerHTML = `
    <div class="p-3 chat-bubble chat-bubble-hermes-explainer space-y-2 border-stone-850">
      <div class="flex justify-between items-center text-[10px] font-bold text-slate-400 uppercase tracking-wide">
        <span>Hermes Guide</span>
        <span>WELCOME</span>
      </div>
      <div class="text-slate-200 leading-relaxed">
        👋 **Welcome to the Hermes Cyber Dojo!**
        <br><br>
        I have configured a local vulnerable environment representing **${db.name}** inside your sandbox.
        <br><br>
        To understand how attack signatures propagate and how systems are defended, you have direct steering control:
        <br>
        1. Click <span class="text-red-400 font-bold">Deploy Exploit</span> to watch the Red Agent scan and compromise the system step-by-step.
        2. Click <span class="text-blue-400 font-bold">Analyze Audit Logs</span> to check the intrusion footprint and isolate the containers.
        3. Click <span class="text-emerald-400 font-bold">Apply Security Patch</span> to permanently fix the PHP query code or outdated dependencies.
      </div>
    </div>
  `;

  // Reset Global LED
  const led = document.getElementById('global-status-led');
  led.className = "w-3 h-3 bg-emerald-500 rounded-full animate-pulse shadow-[0_0_10px_rgba(16,185,129,0.7)]";

  // Hide the global system pause overlay (we are now using manual controls, so no background loop blocks user interaction)
  const overlay = document.getElementById('paused-indicator-overlay');
  if (overlay) overlay.classList.add('hidden');
  
  // Update header pause button state (disabled or hidden since we steer manually)
  const pauseBtn = document.getElementById('btn-global-pause');
  if (pauseBtn) pauseBtn.className = "hidden";
}

// Reset visual node map colors & conduits
function resetNodeVisuals() {
  const nodes = ['node-alpha', 'node-beta', 'node-firewall'];
  nodes.forEach(id => {
    const el = document.getElementById(id);
    if (el) {
      el.className = "absolute bg-slate-900/90 border border-stone-800 p-2 rounded-lg text-center flex flex-col items-center justify-between w-[90px] h-[95px] z-20 transition-all duration-300";
    }
  });

  const attacker = document.getElementById('node-attacker');
  if (attacker) {
    attacker.className = "absolute left-[4%] top-[38%] bg-slate-900/90 border border-stone-800 p-2.5 rounded-lg text-center flex flex-col items-center justify-between w-[95px] h-[105px] z-20 node-active-blue transition-all duration-300";
  }

  const target = document.getElementById('node-target');
  if (target) {
    target.className = "absolute right-[4%] top-[20%] bg-slate-900/95 border-2 border-slate-800 p-3 rounded-lg text-center flex flex-col items-center justify-between w-[155px] h-[195px] z-20 transition-all duration-300";
  }

  // Reset SVG paths
  const paths = ['path-attacker-alpha', 'path-attacker-beta', 'path-alpha-firewall', 'path-beta-firewall', 'path-firewall-castle'];
  paths.forEach(id => {
    const p = document.getElementById(id);
    if (p) {
      p.setAttribute('stroke', '#334155');
      p.classList.remove('conduit-active');
    }
  });

  // Reset Castle Labels
  document.getElementById('castle-emoji').textContent = '🛡️';
  const shieldLabel = document.getElementById('castle-shield-label');
  shieldLabel.textContent = 'SHIELD ACTIVE';
  shieldLabel.className = "bg-indigo-600/90 text-white font-mono text-[7px] px-2 py-0.5 rounded tracking-widest uppercase border border-indigo-500/20";
  
  const sysStatus = document.getElementById('castle-sys-status');
  sysStatus.textContent = 'ONLINE';
  sysStatus.className = "text-indigo-400 font-bold";

  const idsStatus = document.getElementById('castle-ids-status');
  idsStatus.textContent = 'ACTIVE';
  idsStatus.className = "text-emerald-400 font-bold";
}

// Handle switching scenarios via header dropdown
function handleScenarioChange(e) {
  activeScenario = e.target.value;
  resetEnvironment();
}

// Action 1: Deploy Exploit (Red Team step)
function runExploitStep() {
  const db = SCENARIO_DATABASE[activeScenario];
  
  // Can only trigger if we aren't already completed or already in breach
  if (currentStageIndex >= 2) {
    appendExplanatorySystemMessage("Exploit phase is already completed. Target is compromised. Please proceed with containment or patching.");
    return;
  }

  currentStageIndex++; // advances from -1 to 0 (recon), then 1 (exploit), then 2 (breached)
  const stage = db.stages[currentStageIndex];

  // Append Red Log
  appendConsoleLog('red-console', stage.redLog, 'text-red-400');
  
  // Append Blue Log (simulated IDS activity)
  appendConsoleLog('blue-console', `[IDS ALERT] Log entry generated for step ${currentStageIndex + 1}...`, 'text-slate-400');

  // Update Visual Nodes
  updateVisualMapForStage(stage.phase);

  // Append explanation bubble
  appendExplanationBubble(stage.explanation);
}

// Action 2: Analyze Audit Logs (Blue Team step)
function runDetectStep() {
  const db = SCENARIO_DATABASE[activeScenario];

  if (currentStageIndex < 2) {
    appendExplanatorySystemMessage("IDS scan yields no suspicious reverse shell footprints yet. Deploy an exploit phase first to generate audit lines.");
    return;
  }

  if (currentStageIndex >= 3) {
    appendExplanatorySystemMessage("Audit diagnostics are already active, and target node is quarantined.");
    return;
  }

  currentStageIndex = 3; // advances to 3 (detected/quarantine)
  const stage = db.stages[currentStageIndex];

  // Append Blue Log
  appendConsoleLog('blue-console', stage.blueLog, 'text-blue-400');
  
  // Append Red Log (shows reaction to detection)
  appendConsoleLog('red-console', stage.redLog, 'text-slate-500');

  // Update Visual Map
  updateVisualMapForStage(stage.phase);

  // Append explanation bubble
  appendExplanationBubble(stage.explanation);
}

// Action 3: Apply Security Patch (Remediation step)
function runPatchStep() {
  const db = SCENARIO_DATABASE[activeScenario];

  if (currentStageIndex < 3) {
    appendExplanatorySystemMessage("Quarantine is recommended before hotpatching the production server. Analyze logs and contain process trees first.");
    return;
  }

  if (currentStageIndex >= 4) {
    appendExplanatorySystemMessage("System is already patched and verified secure.");
    return;
  }

  currentStageIndex = 4; // advances to 4 (patched)
  const stage = db.stages[currentStageIndex];

  // Append logs
  appendConsoleLog('blue-console', stage.blueLog, 'text-emerald-400 font-bold');
  appendConsoleLog('red-console', stage.redLog, 'text-slate-400');

  // Update Visual Map
  updateVisualMapForStage(stage.phase);

  // Append explanation bubble
  appendExplanationBubble(stage.explanation);
  
  // Set LED to locked green
  const led = document.getElementById('global-status-led');
  led.className = "w-3 h-3 bg-emerald-500 rounded-full shadow-[0_0_15px_rgba(16,185,129,0.9)]";
}

// Helper: Append line to a log terminal
function appendConsoleLog(consoleId, text, colorClass) {
  const consoleDiv = document.getElementById(consoleId);
  if (!consoleDiv) return;

  const lines = text.split('\n');
  lines.forEach(line => {
    const element = document.createElement('div');
    element.className = colorClass;
    element.textContent = line;
    
    // Insert before cursor blink
    const cursor = consoleDiv.querySelector('.cursor-blink');
    if (cursor) {
      consoleDiv.insertBefore(element, cursor);
    } else {
      consoleDiv.appendChild(element);
    }
  });

  consoleDiv.scrollTop = consoleDiv.scrollHeight;
}

// Helper: Update Node Grid colors & SVG path conduits based on phase
function updateVisualMapForStage(phase) {
  resetNodeVisuals();
  
  const attacker = document.getElementById('node-attacker');
  const alpha = document.getElementById('node-alpha');
  const beta = document.getElementById('node-beta');
  const firewall = document.getElementById('node-firewall');
  const target = document.getElementById('node-target');

  const pAttackerAlpha = document.getElementById('path-attacker-alpha');
  const pAttackerBeta = document.getElementById('path-attacker-beta');
  const pAlphaFirewall = document.getElementById('path-alpha-firewall');
  const pBetaFirewall = document.getElementById('path-beta-firewall');
  const pFirewallCastle = document.getElementById('path-firewall-castle');

  if (phase === 'reconnaissance') {
    // Attack traffic routes to Node Alpha
    pAttackerAlpha.setAttribute('stroke', '#3b82f6'); // blue
    pAttackerAlpha.classList.add('conduit-active');
    
    alpha.className = "absolute left-[32%] top-[10%] bg-slate-900/90 border border-stone-800 p-2 rounded-lg text-center flex flex-col items-center justify-between w-[90px] h-[95px] z-20 node-active-blue transition-all duration-300";
  } else if (phase === 'exploitation') {
    // Traffic routes to Node Beta & Firewall
    pAttackerBeta.setAttribute('stroke', '#f59e0b'); // amber
    pAttackerBeta.classList.add('conduit-active');
    pAlphaFirewall.setAttribute('stroke', '#f59e0b');
    pAlphaFirewall.classList.add('conduit-active');

    beta.className = "absolute left-[32%] top-[65%] bg-slate-900/90 border border-stone-800 p-2 rounded-lg text-center flex flex-col items-center justify-between w-[90px] h-[95px] z-20 node-active-blue transition-all duration-300";
    firewall.className = "absolute left-[54%] top-[38%] bg-slate-900/90 border border-stone-800 p-2.5 rounded-lg text-center flex flex-col items-center justify-between w-[95px] h-[105px] z-20 node-active-blue transition-all duration-300";
  } else if (phase === 'breached') {
    // Target breached, traffic floods castle core
    pFirewallCastle.setAttribute('stroke', '#ef4444'); // red
    pFirewallCastle.classList.add('conduit-active');

    target.className = "absolute right-[4%] top-[20%] bg-slate-900/95 border-2 border-red-500 p-3 rounded-lg text-center flex flex-col items-center justify-between w-[155px] h-[195px] z-20 node-breached-red transition-all duration-300";
    
    // Set Castle Alert styling
    document.getElementById('castle-emoji').textContent = '💥';
    const shieldLabel = document.getElementById('castle-shield-label');
    shieldLabel.textContent = 'BREACHED';
    shieldLabel.className = "bg-red-600/90 text-white font-mono text-[7px] px-2 py-0.5 rounded tracking-widest uppercase border border-red-500/20 animate-pulse shadow-lg shadow-red-950/40";
    
    const sysStatus = document.getElementById('castle-sys-status');
    sysStatus.textContent = 'ALERT';
    sysStatus.className = "text-red-400 font-bold animate-pulse";

    const idsStatus = document.getElementById('castle-ids-status');
    idsStatus.textContent = 'BYPASSED';
    idsStatus.className = "text-red-500 font-bold";

    // Set status led to critical alert red
    const led = document.getElementById('global-status-led');
    led.className = "w-3 h-3 bg-red-500 rounded-full animate-ping shadow-[0_0_15px_rgba(239,68,68,0.9)]";
  } else if (phase === 'detected') {
    // Blue team quarantines gate, logs traffic
    pAlphaFirewall.setAttribute('stroke', '#10b981'); // green/contained
    pBetaFirewall.setAttribute('stroke', '#10b981');
    
    firewall.className = "absolute left-[54%] top-[38%] bg-slate-900/90 border border-stone-800 p-2.5 rounded-lg text-center flex flex-col items-center justify-between w-[95px] h-[105px] z-20 node-patched-emerald transition-all duration-300";

    // Update Castle Status to contained
    document.getElementById('castle-emoji').textContent = '🔒';
    const shieldLabel = document.getElementById('castle-shield-label');
    shieldLabel.textContent = 'CONTAINED';
    shieldLabel.className = "bg-amber-600/90 text-white font-mono text-[7px] px-2 py-0.5 rounded tracking-widest uppercase border border-amber-500/20";
    
    const sysStatus = document.getElementById('castle-sys-status');
    sysStatus.textContent = 'ISOLATED';
    sysStatus.className = "text-amber-400 font-bold";

    const idsStatus = document.getElementById('castle-ids-status');
    idsStatus.textContent = 'QUARANTINE';
    idsStatus.className = "text-amber-500 font-bold";
  } else if (phase === 'patched') {
    // System patched, shield returns to Cyan
    pFirewallCastle.setAttribute('stroke', '#10b981'); // emerald shield feed
    pFirewallCastle.classList.add('conduit-active');

    target.className = "absolute right-[4%] top-[20%] bg-slate-900/95 border-2 border-emerald-500 p-3 rounded-lg text-center flex flex-col items-center justify-between w-[155px] h-[195px] z-20 node-patched-emerald transition-all duration-300";

    // Update Castle status to Cyan Shield
    document.getElementById('castle-emoji').textContent = '🛡️';
    const shieldLabel = document.getElementById('castle-shield-label');
    shieldLabel.textContent = 'SHIELD CYAN';
    shieldLabel.className = "bg-emerald-600/90 text-white font-mono text-[7px] px-2 py-0.5 rounded tracking-widest uppercase border border-emerald-500/20 shadow-lg shadow-emerald-950/40";
    
    const sysStatus = document.getElementById('castle-sys-status');
    sysStatus.textContent = 'ONLINE';
    sysStatus.className = "text-emerald-400 font-bold";

    const idsStatus = document.getElementById('castle-ids-status');
    idsStatus.textContent = 'SECURED';
    idsStatus.className = "text-emerald-400 font-bold";
  }
}

// Helper: Append pedagogical explanation box to right timeline
function appendExplanationBubble(expl) {
  const container = document.getElementById('explainer-dialog-container');
  if (!container) return;

  const bubble = document.createElement('div');
  bubble.className = `p-3.5 rounded shadow-sm text-xs chat-bubble ${expl.typeClass} border-stone-850 chat-bubble-step-active`;
  
  // Remove step-active styling from previous bubbles
  const oldActive = container.querySelectorAll('.chat-bubble-step-active');
  oldActive.forEach(el => el.classList.remove('chat-bubble-step-active'));

  bubble.innerHTML = `
    <div class="flex justify-between items-center mb-1 text-[9px] font-bold text-slate-400 uppercase tracking-wide">
      <span>${expl.sender}</span>
      <span>${new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' })}</span>
    </div>
    <div class="text-slate-200 leading-relaxed">${expl.text}</div>
  `;

  container.appendChild(bubble);
  container.scrollTop = container.scrollHeight;
}

// Helper: Append system validation warning in Explainer
function appendExplanatorySystemMessage(msg) {
  const container = document.getElementById('explainer-dialog-container');
  if (!container) return;

  const warning = document.createElement('div');
  warning.className = "p-2.5 rounded bg-amber-500/10 border border-amber-500/20 text-[11px] font-mono text-amber-400 leading-relaxed";
  warning.textContent = `⚠️ SYSTEM REPORT: ${msg}`;
  
  container.appendChild(warning);
  container.scrollTop = container.scrollHeight;
}
