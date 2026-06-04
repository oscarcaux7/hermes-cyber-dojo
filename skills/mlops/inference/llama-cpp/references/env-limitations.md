# Handling Restricted Environments (No Sudo/Build Tools)

If you lack root access or system build tools (like `cmake`), do not attempt system-level installations.

1. **Virtual Environments:** Always use a Python virtual environment to manage dependencies.
   ```bash
   python3 -m venv ~/llm-env
   source ~/llm-env/bin/activate
   ```
2. **Install via Pip:** Install bindings directly into the virtual environment.
   ```bash
   pip install llama-cpp-python --no-cache-dir
   ```
3. **Handle Timeouts:** Installations of `llama-cpp-python` can be heavy and take time. Always execute these as background tasks to avoid session timeouts:
   ```bash
   # Example:
   terminal(command="~/llm-env/bin/pip install llama-cpp-python", background=True, notify_on_complete=True)
   ```
