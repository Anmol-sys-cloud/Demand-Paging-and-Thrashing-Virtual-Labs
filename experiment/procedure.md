### Procedure

1. **Configure System Parameters (Inputs)**:
   - Set the **Total Physical Frames (M)**, **Replacement Algorithm** (`FCFS/FIFO`, `LRU`, `OPT`, or `Clock`), **Replacement Scope** (`Local` or `Global`), and **Frame Allocation** (`Equal` or `Proportional`).
   - Set the **Working Set Window (Δ)** and **Thrashing PFF Threshold (%)**. Optionally enable **Auto-Reduce Multiprogramming** to observe automatic thrashing recovery.
   - Configure active processes (virtual page count, locality pattern such as *High Locality*, *Sequential*, *Random*, or *Thrashing Loop*, or custom reference strings including illegal page numbers).
   - Click **Load / Initialize** to set up the simulation.

2. **Execute & Observe the Process (Step-by-Step or Run All)**:
   - Use **Next Step** to trace one memory reference at a time, or **Run All** to execute the full reference sequence.
   - Observe the **Page Fault Handling Pipeline**: see whether each access is a *Page Hit*, *Non-Resident Page Fault*, or *Illegal Access Trap*.
   - Watch the **Physical Frame Map** update in real time, along with each process's **Working Set (WSS)** and **Page Fault Frequency (PFF)**.

3. **Analyze Outputs & Plots**:
   - Review the **Per-Process Fault Statistics** table (accesses, hits, page faults, illegal accesses, fault rate, and active/suspended status).
   - Inspect the **Paging Overhead (%)** and **Useful CPU Utilization (%)** plots to see how thrashing degrades CPU utilization and how reducing multiprogramming restores it.
