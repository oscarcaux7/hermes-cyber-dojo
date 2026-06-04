import os
import json
import threading
import urllib.request
import urllib.parse
import time
from http.server import SimpleHTTPRequestHandler, HTTPServer
from socketserver import ThreadingMixIn

PORT = 8080
WORKSPACE_DIR = os.path.abspath(os.path.dirname(__file__))

# ── .env loader ──────────────────────────────────────────────────────────────
def load_env_value(key):
    env_path = os.path.join(WORKSPACE_DIR, '.env')
    if os.path.exists(env_path):
        with open(env_path, 'r') as f:
            for line in f:
                line = line.strip()
                if line.startswith('#') or '=' not in line:
                    continue
                k, v = line.split('=', 1)
                if k.strip() == key:
                    return v.strip().strip('"').strip("'")
    return os.environ.get(key, '')

API_KEY = load_env_value('GOOGLE_API_KEY') or load_env_value('GEMINI_API_KEY')
print(f"[BOOT] API Key loaded: {'YES (' + API_KEY[:8] + '...)' if API_KEY else 'NOT FOUND'}")

# ── Gemini API caller ────────────────────────────────────────────────────────
MODEL_MAP = {
    'Gemini-3-Flash':  'gemini-2.0-flash-lite',
    'Gemini-3-Pro':    'gemini-2.0-flash',
    'Hermes-3-70B':    'gemini-2.0-flash-lite',
    'Qwen-2.5-Coder':  'gemini-2.0-flash-lite',
    'Llama-3.3-70B':   'gemini-2.0-flash-lite',
}

def call_gemini(model_display, messages, system_prompt='', max_retries=3):
    api_model = MODEL_MAP.get(model_display, 'gemini-2.0-flash-lite')
    url = f"https://generativelanguage.googleapis.com/v1beta/models/{api_model}:generateContent?key={API_KEY}"
    
    contents = []
    for msg in messages:
        contents.append({
            "role": msg['role'],
            "parts": [{"text": msg['content']}]
        })
    
    body = {
        "contents": contents,
        "generationConfig": {"temperature": 0.7, "maxOutputTokens": 4096}
    }
    if system_prompt:
        body["systemInstruction"] = {"parts": [{"text": system_prompt}]}
    
    for attempt in range(max_retries):
        req = urllib.request.Request(
            url,
            data=json.dumps(body).encode('utf-8'),
            headers={'Content-Type': 'application/json'},
            method='POST'
        )
        try:
            with urllib.request.urlopen(req, timeout=90) as resp:
                result = json.loads(resp.read().decode('utf-8'))
                if 'candidates' in result and result['candidates']:
                    parts = result['candidates'][0].get('content', {}).get('parts', [])
                    return parts[0].get('text', '[Empty response]') if parts else '[Empty response]'
                return '[No response generated]'
        except urllib.error.HTTPError as e:
            if e.code == 429 and attempt < max_retries - 1:
                wait = (attempt + 1) * 10  # 10s, 20s, 30s backoff
                print(f"[GEMINI] Rate limited (429). Retrying in {wait}s... (attempt {attempt+1}/{max_retries})")
                time.sleep(wait)
                continue
            body_text = e.read().decode('utf-8', errors='replace')[:300]
            return f'[API HTTP {e.code}]: {body_text}'
        except Exception as e:
            return f'[API Error]: {str(e)}'
    return '[API Error]: Max retries exhausted'

# ── Project context reader ───────────────────────────────────────────────────
def read_project_context():
    files_to_read = ['index.html', 'app.js', 'dashboard.css']
    context_parts = []
    for fname in files_to_read:
        fpath = os.path.join(WORKSPACE_DIR, fname)
        if os.path.exists(fpath):
            with open(fpath, 'r', encoding='utf-8', errors='replace') as f:
                content = f.read()[:8000]  # Cap per file
            context_parts.append(f"--- FILE: {fname} ---\n{content}\n--- END {fname} ---")
    return "\n\n".join(context_parts)

def read_soul():
    fpath = os.path.join(WORKSPACE_DIR, 'SOUL.md')
    if os.path.exists(fpath):
        with open(fpath, 'r', encoding='utf-8') as f:
            return f.read()
    return ''

# ── Agent State ──────────────────────────────────────────────────────────────
class AgentState:
    def __init__(self, name, role, model, task):
        self.name = name
        self.role = role
        self.model = model
        self.task = task
        self.conversation = []  # [{role: 'user'|'model', content: '...'}]
        self.logs = []          # Plain text log entries
        self.status = 'idle'    # idle | working | auto | stopped
        self.auto_work = False
        self.stop_event = threading.Event()
        self.thread = None
        self.lock = threading.Lock()
        self.token_count = 0
        self._log(f"Agent thread '{name}' initialized. Model: {model}. Task: {task}")

    def _log(self, text):
        ts = time.strftime('%H:%M:%S')
        with self.lock:
            self.logs.append(f"[{ts}] {text}")
            if len(self.logs) > 300:
                self.logs = self.logs[-300:]

    def prompt(self, user_message):
        self.status = 'working'
        self.stop_event.clear()
        self._log(f"[USER] {user_message}")

        # Build system prompt
        soul = read_soul()
        sys_prompt = (
            f"You are {self.name}, a {self.role}.\n"
            f"You are working on the project: Cyber Dojo (a pedagogical cybersecurity simulation sandbox).\n"
            f"Your current assigned task is: {self.task}\n"
            f"Respond concisely and technically. Use markdown for code blocks.\n"
        )
        if soul:
            sys_prompt += f"\nPersonality context:\n{soul[:1500]}\n"

        self.conversation.append({'role': 'user', 'content': user_message})

        # Keep conversation manageable (last 16 messages)
        conv_window = self.conversation[-16:]

        response = call_gemini(self.model, conv_window, sys_prompt)
        self.conversation.append({'role': 'model', 'content': response})
        self.token_count += len(user_message.split()) + len(response.split())
        self._log(f"[{self.name}] {response[:500]}{'...' if len(response) > 500 else ''}")
        self.status = 'idle' if not self.auto_work else 'auto'
        return response

    def start_auto_work(self):
        if self.auto_work:
            return
        self.auto_work = True
        self.stop_event.clear()
        self.status = 'auto'
        self._log(f"[SYSTEM] Auto-work ENABLED for '{self.name}'. Autonomous loop started.")
        self.thread = threading.Thread(target=self._auto_loop, daemon=True)
        self.thread.start()

    def _auto_loop(self):
        project_ctx = read_project_context()
        initial_prompt = (
            f"You are now working autonomously on the Cyber Dojo project.\n"
            f"Your role: {self.role}\n"
            f"Your current task: {self.task}\n\n"
            f"Here is the current project codebase for context:\n\n{project_ctx}\n\n"
            f"Analyze the codebase and begin working on your task. "
            f"Provide your first contribution — be specific, write real code or analysis."
        )
        self.prompt(initial_prompt)

        iteration = 1
        while self.auto_work and not self.stop_event.is_set():
            time.sleep(20)  # Pace between iterations
            if self.stop_event.is_set() or not self.auto_work:
                break
            iteration += 1
            follow_up = (
                f"Continue working on your task: '{self.task}'. "
                f"This is iteration {iteration}. "
                f"Build on your previous work. What is your next concrete contribution? "
                f"Write code, propose patches, or identify issues."
            )
            self.prompt(follow_up)

        self._log(f"[SYSTEM] Auto-work loop ended for '{self.name}'.")
        self.status = 'idle'

    def stop(self):
        self.auto_work = False
        self.stop_event.set()
        self.status = 'stopped'
        self._log(f"[SYSTEM] Agent '{self.name}' STOPPED by operator.")

    def to_dict(self):
        with self.lock:
            return {
                'name': self.name,
                'role': self.role,
                'model': self.model,
                'task': self.task,
                'status': self.status,
                'auto_work': self.auto_work,
                'logs': list(self.logs[-60:]),
                'conversation_length': len(self.conversation),
                'token_count': self.token_count
            }

# ── Agent Manager (global singleton) ─────────────────────────────────────────
class AgentManager:
    def __init__(self):
        self.agents = {}
        self.lock = threading.Lock()

    def register(self, name, role, model, task):
        with self.lock:
            if name not in self.agents:
                self.agents[name] = AgentState(name, role, model, task)
                return True
            return False

    def remove(self, name):
        with self.lock:
            if name in self.agents:
                self.agents[name].stop()
                del self.agents[name]
                return True
            return False

    def get(self, name):
        with self.lock:
            return self.agents.get(name)

    def get_all_status(self):
        with self.lock:
            return {name: agent.to_dict() for name, agent in self.agents.items()}

AGENT_MGR = AgentManager()

# Bootstrap default agents
AGENT_MGR.register('Arch-Hermes', 'Lead AI Architect', 'Hermes-3-70B',
                    'Design and audit the Cyber Dojo attack scenario architecture')
AGENT_MGR.register('Dev-Qwen', 'Local Lead Coder', 'Qwen-2.5-Coder',
                    'Implement interactive Cyber Dojo visual components')
AGENT_MGR.register('Linter-Llama', 'QA & Environment Audit', 'Llama-3.3-70B',
                    'Validate code quality and security configurations')

# ── HTTP Request Handler ─────────────────────────────────────────────────────
ALLOWED_FILES = {'SOUL.md', 'config.yaml', 'memories.md'}

class AetherHandler(SimpleHTTPRequestHandler):
    def do_GET(self):
        parsed = urllib.parse.urlparse(self.path)
        if parsed.path == '/api/read-file':
            self._handle_read_file(parsed.query)
        elif parsed.path == '/api/agent/status':
            self._handle_agent_status()
        else:
            super().do_GET()

    def do_POST(self):
        parsed = urllib.parse.urlparse(self.path)
        data = self._read_json_body()
        if data is None:
            return

        routes = {
            '/api/save-file':       lambda: self._handle_save_file(data),
            '/api/agent/prompt':    lambda: self._handle_agent_prompt(data),
            '/api/agent/stop':      lambda: self._handle_agent_stop(data),
            '/api/agent/auto':      lambda: self._handle_agent_auto(data),
            '/api/agent/register':  lambda: self._handle_agent_register(data),
            '/api/agent/remove':    lambda: self._handle_agent_remove(data),
            '/api/agent/update':    lambda: self._handle_agent_update(data),
        }
        handler = routes.get(parsed.path)
        if handler:
            handler()
        else:
            self.send_error(404, "Not Found")

    # ── File endpoints ──
    def _handle_read_file(self, query):
        params = urllib.parse.parse_qs(query)
        filename = params.get('file', [None])[0]
        if not filename:
            return self._json_err("Missing 'file'", 400)
        safe = self._safe_path(filename)
        if not safe:
            return self._json_err("Access denied", 403)
        if not os.path.exists(safe):
            return self._json_err("File not found", 404)
        with open(safe, 'r', encoding='utf-8') as f:
            self._json_ok({"content": f.read()})

    def _handle_save_file(self, data):
        filename, content = data.get('file'), data.get('content')
        if not filename or content is None:
            return self._json_err("Missing 'file' or 'content'", 400)
        safe = self._safe_path(filename)
        if not safe:
            return self._json_err("Access denied", 403)
        os.makedirs(os.path.dirname(safe), exist_ok=True)
        with open(safe, 'w', encoding='utf-8') as f:
            f.write(content)
        self._json_ok({"status": "success", "file": filename})

    def _safe_path(self, filename):
        resolved = os.path.abspath(os.path.join(WORKSPACE_DIR, filename))
        if not resolved.startswith(WORKSPACE_DIR):
            return None
        rel = os.path.relpath(resolved, WORKSPACE_DIR)
        if rel in ALLOWED_FILES or rel.startswith('skills/') or rel.startswith('skills\\'):
            return resolved
        return None

    # ── Agent endpoints ──
    def _handle_agent_status(self):
        self._json_ok(AGENT_MGR.get_all_status())

    def _handle_agent_prompt(self, data):
        name, message = data.get('agent'), data.get('message')
        if not name or not message:
            return self._json_err("Missing 'agent' or 'message'", 400)
        agent = AGENT_MGR.get(name)
        if not agent:
            return self._json_err(f"Agent '{name}' not found", 404)
        if agent.status == 'working':
            return self._json_err(f"Agent '{name}' is busy. Wait or stop it first.", 409)
        response = agent.prompt(message)
        self._json_ok({"response": response, "agent": name, "token_count": agent.token_count})

    def _handle_agent_stop(self, data):
        name = data.get('agent')
        if not name:
            return self._json_err("Missing 'agent'", 400)
        agent = AGENT_MGR.get(name)
        if not agent:
            return self._json_err(f"Agent '{name}' not found", 404)
        agent.stop()
        self._json_ok({"status": "stopped", "agent": name})

    def _handle_agent_auto(self, data):
        name, enabled = data.get('agent'), data.get('enabled', False)
        if not name:
            return self._json_err("Missing 'agent'", 400)
        agent = AGENT_MGR.get(name)
        if not agent:
            return self._json_err(f"Agent '{name}' not found", 404)
        if data.get('task'):
            agent.task = data['task']
        if enabled:
            agent.start_auto_work()
        else:
            agent.stop()
        self._json_ok({"status": "auto" if enabled else "stopped", "agent": name})

    def _handle_agent_register(self, data):
        name = data.get('name')
        role = data.get('role', 'General Agent')
        model = data.get('model', 'Gemini-3-Flash')
        task = data.get('task', 'Awaiting directive')
        if not name:
            return self._json_err("Missing 'name'", 400)
        ok = AGENT_MGR.register(name, role, model, task)
        if ok:
            self._json_ok({"status": "registered", "agent": name})
        else:
            self._json_err(f"Agent '{name}' already exists", 409)

    def _handle_agent_remove(self, data):
        name = data.get('agent')
        if not name:
            return self._json_err("Missing 'agent'", 400)
        ok = AGENT_MGR.remove(name)
        if ok:
            self._json_ok({"status": "removed", "agent": name})
        else:
            self._json_err(f"Agent '{name}' not found", 404)

    def _handle_agent_update(self, data):
        name = data.get('agent')
        agent = AGENT_MGR.get(name)
        if not agent:
            return self._json_err(f"Agent '{name}' not found", 404)
        if 'model' in data:
            agent.model = data['model']
        if 'task' in data:
            agent.task = data['task']
        self._json_ok({"status": "updated", "agent": name})

    # ── Helpers ──
    def _read_json_body(self):
        try:
            length = int(self.headers.get('Content-Length', 0))
            raw = self.rfile.read(length)
            return json.loads(raw.decode('utf-8'))
        except Exception as e:
            self._json_err(f"Invalid JSON: {e}", 400)
            return None

    def _json_ok(self, data, status=200):
        self.send_response(status)
        self.send_header('Content-Type', 'application/json')
        self.send_header('Cache-Control', 'no-store')
        self.end_headers()
        self.wfile.write(json.dumps(data).encode('utf-8'))

    def _json_err(self, msg, status=400):
        self._json_ok({"error": msg}, status)

    def log_message(self, format, *args):
        # Quieter logging — skip noisy polling
        msg = format % args
        if '/api/agent/status' not in msg:
            print(f"[HTTP] {msg}")

# ── Threaded Server ──────────────────────────────────────────────────────────
class ThreadedHTTPServer(ThreadingMixIn, HTTPServer):
    daemon_threads = True

def run():
    print(f"🚀 Aether Bridge Server starting on http://localhost:{PORT}")
    print(f"   Workspace: {WORKSPACE_DIR}")
    print(f"   Agents bootstrapped: {list(AGENT_MGR.agents.keys())}")
    server = ThreadedHTTPServer(('', PORT), AetherHandler)
    try:
        server.serve_forever()
    except KeyboardInterrupt:
        print("\n⏹ Server stopped.")
        # Stop all auto-work threads
        for agent in AGENT_MGR.agents.values():
            agent.stop()
        server.server_close()

if __name__ == '__main__':
    run()
