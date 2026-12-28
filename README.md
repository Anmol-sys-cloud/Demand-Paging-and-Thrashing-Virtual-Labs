# Demand Paging and Thrashing — Virtual Lab

An interactive Operating Systems Virtual Lab (**EEM-727 Additional Assignment**) for simulating **Demand Paging** and **Thrashing** in a multiprogramming environment where multiple processes compete for physical memory frames.

## Features

- **All-in-One Scrollable Simulator** (`experiment/simulation/index.html`):
  1. **Inputs & System Configuration**:
     - Configure total physical frames (`M`), page replacement algorithm (**FCFS/FIFO**, **LRU**, **OPT**, **Clock**), replacement scope (**Local** vs. **Global**), and frame allocation (**Equal** vs. **Proportional**).
     - Set Working Set Window (`Δ`), Thrashing Page Fault Frequency (PFF) threshold (`%`), Page Fault Service Time, and **Auto-Reduce Multiprogramming** on thrashing.
     - Configure up to 4 processes (`P1`–`P4`) with virtual address space sizes, locality patterns (*High Locality*, *Sequential*, *Thrashing Loop*, *Random*, *Custom*), and quick scenario presets.
  2. **Process (Live Execution)**:
     - **4-Stage Page Fault Handling Pipeline** distinguishing **Page Hits**, **Non-Resident Page Faults**, and **Illegal Memory Accesses** (out-of-bounds).
     - **Physical Memory Frame Map** with process color-coding, use bits, and last-used timestamps.
     - **Working Set (`WSS`) & Thrashing Monitor** with `ΣWSS` vs. `M` comparison, per-process PFF %, and automatic or manual **Reduce Multiprogramming** (suspending a process to free its frames).
  3. **Outputs**:
     - **Per-Process Fault Statistics** table.
     - **Interactive Canvas Plots** for **Paging Overhead (%) & Useful CPU Utilization (%)** over time and **Per-Process Hits / Page Faults / Illegal Accesses**.
     - **Step-by-Step Execution Trace Log**.
- **Lab Sections**: Aim, Theory, Pretest & Posttest (with Beginner/Intermediate difficulty filter), Procedure, Simulation, References, Contributors, Feedback, and interactive Lab Rating (`0–5` stars).

---

## How to Run

Because the Virtual Labs shell loads `.md` and `.json` files via `fetch()`, run the project using a local HTTP server (do not open `index.html` directly via `file://`).

### 1. Run Locally on PC
```powershell
cd "e:\VIrtual Labs AA OS\Booth Algorithm"
python -m http.server 8000
```
Open `http://localhost:8000` in your browser.

### 2. Test on Your Phone (Same Wi-Fi)
```powershell
python -m http.server 8000 --bind 0.0.0.0
```
Find your PC's IPv4 address using `ipconfig` and open `http://<YOUR-PC-IP>:8000` on your phone.

### 3. Get a Public URL (Tunnel)
With the local server running on port `8000`, open a second terminal and run:
```powershell
npx cloudflared tunnel --url http://localhost:8000
```
*(Or use `ngrok http 8000`.)*

---

## How to Use
1. Navigate through **Aim**, **Theory**, **Pretest**, and **Procedure** using the left sidebar.
2. Open **Simulation**, choose a **Quick Scenario** (e.g., *Thrashing Demo* or *Illegal Access & Fault Handling*) or customize your own inputs, then click **Load / Initialize**.
3. Use **Next Step** to trace one memory reference at a time, or **Run All** to observe the full execution, frame map, working sets, and CPU utilization plots.
4. Complete the **Posttest** to test your understanding.
