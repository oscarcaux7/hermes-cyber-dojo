# Installation Pitfalls (Ubuntu/WSL2)

If `cmake --build build` fails due to missing dependencies, ensure you have:
`sudo apt-get install build-essential cmake git libcurl4-openssl-dev`

Note that `llama-server` is built in `build/bin/`. You may need to copy it manually to `/usr/local/bin` after a successful build if it is not automatically exposed.
