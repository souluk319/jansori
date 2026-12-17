# Reality check

## 1. Read the machine (read-only)
Run what fits the OS. If one fails, skip it and ask one question instead.

| What | macOS | Linux | Windows (PowerShell) |
| --- | --- | --- | --- |
| OS | `sw_vers` | `cat /etc/os-release` | `(Get-CimInstance Win32_OperatingSystem).Caption` |
| CPU cores | `sysctl -n hw.ncpu` | `nproc` | `(Get-CimInstance Win32_Processor).NumberOfLogicalProcessors` |
| RAM | `sysctl -n hw.memsize` (bytes) | `free -g` | `(Get-CimInstance Win32_ComputerSystem).TotalPhysicalMemory` |
| GPU | `system_profiler SPDisplaysDataType` | `nvidia-smi` or `lspci \| grep -i vga` | `Get-CimInstance Win32_VideoController \| Select Name,AdapterRAM` |
| Chip | `sysctl -n machdep.cpu.brand_string` | `lscpu` | (in CPU line above) |
| Free disk | `df -h .` | `df -h .` | `Get-PSDrive -PSProvider FileSystem` |

On Apple Silicon the GPU shares system memory, so RAM is also the GPU's memory.

## 2. Rough guide (estimates; say so when you use them)
These are rules of thumb, not measurements. Adjust with what you actually see.

| Work | Usually fine locally | Watch out |
| --- | --- | --- |
| Static site, landing page, small web app | almost any laptop | none, except heavy image/video assets |
| Full-stack app with DB, Docker | 16 GB RAM is comfortable | 8 GB: run one service stack at a time |
| 2D game (web or engine) | almost any laptop | big asset packs, engine editor RAM |
| 3D game, Unity/Unreal | dedicated GPU or recent Apple Silicon, 16 GB+ | 8 GB or integrated GPU: editor will be slow |
| Running a local LLM | small models (≈7–8B quantized) need ≈8 GB free memory; bigger models need much more | do not plan multiple local models at once on one machine |
| Training / fine-tuning models | small experiments only | real training needs an NVIDIA GPU or cloud GPU |
| Image / video generation | slow but possible on strong Apple Silicon or NVIDIA GPU | CPU-only: plan a cloud service or API |
| Several agents in parallel (worktrees) | 16 GB+ and light builds | 8 GB or heavy builds: one agent at a time; parallel agents fight over RAM and CPU and each runs its own build/tests |

## 3. Blockers to look for up front
- Accounts and keys: API keys, cloud accounts, app store developer accounts (paid), OAuth app registration
- Money: paid APIs or hosting that the plan assumes; say the likely kind of cost, not a made-up number
- Platform rules: iOS builds need a Mac and Xcode; console builds need a dev program; some APIs are region-locked
- Licenses: fonts, images, music, models, game assets; "free" assets often forbid commercial use
- Data: content, datasets or designs the user doesn't have yet
- Skills gap: a stack the user said they are new to on a tight deadline

## 4. How to say it
- Lead with the verdict: fits / fits with changes / doesn't fit as planned.
- One line per risk: what, why, what to do.
- Offer a smaller first version that fits. Never refuse; let the user choose.
