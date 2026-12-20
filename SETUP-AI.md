# Toonari local AI: PC setup

Free AI on the owner's PC (RTX 4060 8 GB, 16 GB RAM). Text = Ollama, pictures = ComfyUI.
Code: `local-ai.js` (talks to both), `ai-tools.js` (the buttons), `css/ai.css`, `i18n/ai.ar.js`.
AI buttons show only when the programs are running and you are signed in as owner.

## 1. Text (Ollama) — 10 minutes

1. Update Ollama: https://ollama.com/download (re-run the installer).
2. In a terminal:
   ```
   ollama pull qwen3:8b
   ```
   Optional, smarter but slower: `ollama pull qwen3:14b` (pick it later in 🖥️ AI settings).
   **Arabic stories (recommended):** `ollama pull hf.co/bartowski/ALLaM-AI_ALLaM-7B-Instruct-preview-GGUF:Q4_K_M` (~4.5 GB, Apache-2.0).
   Toonari uses it by itself for Arabic books (it writes much better Arabic than Qwen); English stays on Qwen.

## 2. Pictures (ComfyUI) — 1 hour + downloads (~25 GB)

1. Download **ComfyUI portable for Windows (NVIDIA)** from https://github.com/comfyanonymous/ComfyUI/releases
   and unzip it to `C:\Users\<you>\ComfyUI_windows_portable` (or change `COMFY` at the top of `start-ai.bat`).
2. Install the GGUF loader: open ComfyUI once (`run_nvidia_gpu.bat`) → Manager → Custom Nodes → search **ComfyUI-GGUF** (city96) → Install → restart.
   No Manager? In `ComfyUI_windows_portable\ComfyUI\custom_nodes` run `git clone https://github.com/city96/ComfyUI-GGUF`,
   then `..\..\python_embeded\python.exe -m pip install gguf`.
3. Download the model files into these folders:

| File | Folder (inside `ComfyUI\models\`) | From |
| --- | --- | --- |
| `qwen-image-edit-2511-Q4_K_M.gguf` (photo → style, ~12 GB) | `unet\` | https://huggingface.co/unsloth/Qwen-Image-Edit-2511-GGUF |
| `qwen_2.5_vl_7b_fp8_scaled.safetensors` (text encoder) | `text_encoders\` | https://huggingface.co/Comfy-Org/Qwen-Image_ComfyUI/tree/main/split_files/text_encoders |
| `qwen_image_vae.safetensors` | `vae\` | https://huggingface.co/Comfy-Org/Qwen-Image_ComfyUI/tree/main/split_files/vae |
| `Qwen-Image-Edit-2511-Lightning-4steps-V1.0-bf16.safetensors` (fast, 4 steps) | `loras\` | https://huggingface.co/lightx2v/Qwen-Image-Edit-2511-Lightning |
| Optional: `qwen-image-2512-Q4_K_M.gguf` (draw from words) | `unet\` | https://huggingface.co/unsloth/Qwen-Image-2512-GGUF |
| Optional: the 4-step Lightning LoRA for Qwen-Image-2512 | `loras\` | https://huggingface.co/lightx2v/Qwen-Image-2512-Lightning |

Out of memory with 16 GB RAM? Use the `Q3_K_M` file instead of `Q4_K_M`. 32 GB RAM fixes it for good.
All these models are Apache 2.0: pictures made with them can be sold.

## 3. Start everything

Double-click **`start-ai.bat`** (in the Toonari folder). It:
- sets `OLLAMA_ORIGINS` so the page may call Ollama, and restarts Ollama;
- starts ComfyUI with `--enable-cors-header http://localhost:5173 --lowvram`;
- serves Toonari at http://localhost:5173 and opens the Studio.

All three run hidden in the background (no console windows: a click inside a console window pauses it). Logs go to `ai-logs\` next to the Toonari folder. Stop everything with **`stop-ai.bat`**.

Use the owner tools from **http://localhost:5173** (not the live site): browsers block the live HTTPS site from calling programs on your PC.

Sign in as owner. A pill at the bottom shows `🖥️ AI 🟢 text 🟢 pictures`. Click it to:
pick models (auto by default), check what was found, free GPU memory.

## 4. Where the buttons are

| Page | Button | Needs |
| --- | --- | --- |
| Studio → 2 Story | ✨ Write story with AI · 🪄 Fix wording | text |
| Studio → 3 Pictures | 🖥️ Make pose sheet on this PC · 🎨 Draw from words on this PC | pictures |
| Studio → each page | 🖥️ Make (uses the uploaded character + chosen style) | pictures |
| Owner → each order | ✍️ Draft reply (opens WhatsApp with the text) | text |
| Owner → 📣 Posts tab | ✨ Write posts (Arabic first) | text |

Only one engine uses the GPU at a time: the code unloads the text model before a picture and frees ComfyUI before text.

## Troubleshooting

- Pill says text ⚪: Ollama not running, or `OLLAMA_ORIGINS` missing → run `start-ai.bat` again.
- Pill says pictures ⚪: ComfyUI window closed or still starting (wait 30 s), or path in `start-ai.bat` wrong.
- "Missing in ComfyUI: …": a model file is not in the folder above. Click the pill → Save and check lists what was found.
- ComfyUI error about a node: update ComfyUI (`update\update_comfyui.bat`) and ComfyUI-GGUF.
