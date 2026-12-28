### Theory

#### 1. Demand Paging
In a virtual memory system using **demand paging**, pages of a process are loaded into physical memory frames only when they are referenced (on demand), rather than loading the entire process at startup.

Each process maintains a **Page Table** containing a **Valid/Invalid bit** for every virtual page:
- **Valid (`v`)**: The page is currently resident in a physical memory frame.
- **Invalid (`i`)**: Either the page is **non-resident** (valid logical address, currently on backing store/disk) or it is an **illegal access** (outside the process's logical address space).

When a process references a page:
1. **Page Hit**: The page is resident (`v`). Memory access completes immediately.
2. **Page Fault (Non-resident)**: The page is within the process's address space but not in physical memory. The OS traps to the page-fault handler, locates a free frame (or evicts a victim frame using a replacement algorithm), loads the page from disk, updates the page table, and restarts the instruction.
3. **Illegal Access (Protection/Bounds Trap)**: The page number exceeds the process's logical address space. The OS aborts the access with a segmentation/protection fault.

---

#### 2. Page Replacement Algorithms
When physical memory is full, a victim frame must be selected:
- **FCFS / FIFO (First-Come, First-Served)**: Evicts the oldest loaded page in memory. Simple, but can suffer from Belady's anomaly.
- **LRU (Least Recently Used)**: Evicts the page that has not been used for the longest time. Approximates optimal replacement using temporal locality.
- **OPT (Optimal / Belady's MIN)**: Evicts the page that will not be used for the longest time in the future. Serves as the theoretical lower bound on page faults.
- **Clock (Second-Chance)**: Uses a circular pointer and a **use/reference bit**. If the inspected frame has `use = 1`, it is cleared to `0` and the hand advances; if `use = 0`, that frame is evicted.

---

#### 3. Frame Allocation & Replacement Scope
- **Equal Allocation**: Total **M** frames are divided equally among **n** active processes (`⌊M / n⌋` frames each).
- **Proportional Allocation**: Frames are allocated proportionally to each process's virtual address space size **sᵢ**:
  - `aᵢ = ⌊ (sᵢ / Σ sⱼ) × M ⌋`
- **Local Replacement**: A process may only select a victim frame from its own allocated frames.
- **Global Replacement**: A process can select a victim frame from any frame in physical memory, allowing high-demand processes to take frames from others.

---

#### 4. Working Set, Page Fault Frequency, and Thrashing
- **Working Set W(t, Δ)**: The set of distinct pages referenced by a process in the most recent **Δ** memory references. Let **WSSᵢ = |Wᵢ(t, Δ)|**.
- **Thrashing**: Occurs when the sum of working set sizes exceeds available physical frames (**Σ WSSᵢ > M**), or when processes lack enough frames to hold their active working sets. Processes spend more time paging than executing, causing **paging overhead** to spike and **useful CPU utilization** to collapse.
- **Page Fault Frequency (PFF)**: Tracks the fault rate over a recent window. If PFF exceeds an upper threshold, the OS **reduces multiprogramming** by suspending/swapping out a process and reassigning its frames to the remaining active processes, alleviating thrashing.
