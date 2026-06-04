# Hermes Cyber Dojo & Aether's World 🌐🛡️

Welcome to the **Hermes Cyber Dojo**, a dual-layered pedagogical environment designed to simulate real-world cyber attacks and defenses while offering a multi-agent AI command bridge for operational orchestration.

## 🚀 Features

### 1. Cyber Dojo Simulator
A live 2D grid/RPG environment (`index.html`) demonstrating cyber vulnerabilities (like Shellshock and SQLi).
- **Live Agents**: Retro pixel-art attacker and defender sprites dynamically patrol the map.
- **Explanatory Workflow**: Click-through pedagogical timeline explaining Red Team exploits and Blue Team mitigations.

### 2. Aether's World Deck
Your multi-agent orchestration hub (`aethers_world.html`).
- **AI Model Advisor**: Dynamically grades and selects the best Open Source / Proprietary LLMs for any given task.
- **Token Tracking**: Real-time logging of LLM input/output tokens and cost modeling.
- **Creative Mode**: Integrated Nano Banana (Gemini Image Generation) for on-the-fly pixel art and diagram generation.
- **SOUL Persona**: Read and write the core system prompt directly from the UI.

## 📦 Setup & Execution

### Requirements
- Python 3.10+
- `.env` file with `GOOGLE_API_KEY` and/or `OPENROUTER_API_KEY`.

### Running the Server
```bash
python3 server.py
```
*Navigate to `http://localhost:8080/aethers_world.html` in your browser.*

## 🧠 Trying the Agents
To unleash the agents:
1. Open the **Aether's World Deck**.
2. Click **+ Deploy Agent**.
3. Provide a task. For example, give a Local Coder agent the task: `Scan the Dojo for unpatched web directories`.
4. Click **▶ Auto** on the deployed agent to watch it iteratively fulfill the prompt!
