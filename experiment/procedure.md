### Procedure

#### Step 1: User Input Configuration
Configure the experiment parameters in the **Input** panel on the left:
- **Quick Scenarios (Optional):** Choose a preset scenario (*Normal*, *Thrashing Demo*, *Illegal Access*, or *Global vs Local*) to auto-fill recommended settings.
- **Physical Frames (M):** Enter the total number of physical memory frames available (`2–24`).
- **Working Set Window (Δ):** Set the sliding window size used to compute each process's Working Set (`2–20`).
- **Replacement Algorithm:** Select the page replacement policy (`FCFS (FIFO)`, `LRU`, `OPT (Optimal)`, or `Clock`).
- **Replacement Scope:** Choose between **Local** (per-process frame pool) and **Global** (shared frame pool).
- **Frame Allocation:** Choose **Equal** or **Proportional** frame allocation across active processes.
- **PFF Threshold (%) & Fault Cost (cycles):** Set the Page Fault Frequency threshold for thrashing detection and the page fault service time used to compute CPU utilization.
- **Auto-Reduce MP on Thrash:** Enable or disable automatic suspension of the highest-faulting process when thrashing occurs (`ΣWSS > M` and `PFF ≥ threshold`).
- **Active Processes (`P1`–`P4`):** Use the process tabs to toggle each process active/inactive, set its **Virtual Pages**, choose a **Locality Pattern** (*High Locality*, *Sequential*, *Thrashing Loop*, *Random*, or *Custom*), and edit its comma-separated **Reference String**. (Include page numbers `< 0` or `≥ Virtual Pages` to simulate illegal memory accesses.)
- **Simulation Speed:** Adjust the slider (**Slow** to **Fast**) to control playback speed during automatic execution.

#### Step 2: Initialization of the Simulation
- Click **Load / Start** to initialize the simulator with your configured parameters.
- This resets the physical memory frames, allocates frames to the active processes, builds the interleaved memory reference schedule, and prepares the **Processing Panel** and **Output** panel.
- Click **Reset** at any time to clear the current run and re-initialize from the current inputs.

#### Step 3: Selection of Execution Mode
Execute the simulation from the **Processing Panel** using either mode:
- **(a) Manual Mode:**
  - Click **Next Step** repeatedly to execute one memory reference at a time.
  - Use **Previous Step** to rewind and inspect an earlier state.
  - On each step, observe the **4-Stage Page Fault Handling Pipeline** (*Address Check → Page Table → Frame / Evict → WSS & PFF*) to distinguish a **Page Hit**, **Page Fault**, or **Illegal Access**.
  - Watch the **Physical Memory Frame Map** and the **Working Set (WSS) & Thrashing Monitor** (`ΣWSS`, `M`, per-process `W(t, Δ)`, and `PFF %`). Click **Reduce MP** if you want to manually suspend the highest-faulting process during thrashing.
- **(b) Automatic Mode:**
  - Click **Auto Run** to step continuously through all memory references at the selected speed.
  - Click **Pause** at any point to stop and inspect the current frame allocations, working sets, or statistics.

#### Step 4: Output and Analysis
Inspect the results in the **Output** panel on the right:
- Check the **Result Summary** bar for total **Hits**, **Faults**, **Illegal Accesses**, and current **CPU Utilization (%)**.
- Under the **Overview** tab:
  - Review the **Per-Process Fault Statistics** table (allocated frames, hits, faults, illegal accesses, fault rate, and `ACT`/`SUSP` status).
  - Analyze the **CPU Utilization (%) & Paging Overhead (%)** graph to observe how thrashing reduces useful CPU utilization and how reducing multiprogramming recovers it.
  - Compare **Per-Process Hits / Faults / Illegal** counts using the bar chart.
- Under the **Trace Log** tab, review the step-by-step execution record showing each process reference, outcome (`HIT`, `FAULT`, or `ILLEGAL`), assigned frame, and evicted page.
