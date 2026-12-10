# IEEE 39-Bus (TB 736) MATLAB / Simscape Electrical (SPS) 仿真模型与控制脚本

> [!CAUTION]
> **⚠️ 32 kHz 全 68 端口磁盘与内存占用警告（请谨慎运行！）**
>
> 本模型默认按 IEEE 39 节点 **全网 34 条 345 kV 线路 × 双向 = 68 个有向端口**、**32 kHz（`float32`）** 录制 6 通道（`Va, Vb, Vc, Ia, Ib, Ic`）波形：
> - **单算例体积实测**：1 个 `1.0 s` 算例的压缩后 `waveforms_32k_f32.npz`（形状 `(68, 32001, 6)`）即占 **`~50 MB`**，内存展开为 `float64` 后约 **`~104 MB`**；MATLAB 原生 `50 kHz` 中间 `.mat` 临时文件高达 **`150–300 MB/例`**。
> - **批量运行估算**：`100` 例压缩 `.npz` 占 **`~5 GB`**，`360` 例完整体制矩阵占 **`~18–20 GB`**（若未及时删除原始 `.mat`，磁盘将迅速膨胀至 **`80–120 GB`** 并可能触发磁盘写满）。
> - **强操作建议**：
>   1. **先跑 `1–5` 个测试算例验证流程与盘符空间**，确认外部输出目录可用后再小批扩展；
>   2. **切勿在 Git 仓库目录内长期存放生成结果**，请始终把 `output_dir` / 仿真工作目录指向外部大容量目录（仓库 `.gitignore` 已屏蔽 `outputs_*/`、`*.mat`、`*.npz`、`slprj/`、`*.mex*`）；
>   3. **导出并校验 `.npz` 后立即删除原始 `.mat` 临时录波**，并及时清理 `slprj/` / `cache/` / `codegen/`；
>   4. 若课程分析仅需工频解调与机电慢动态（不需要 `>1.5 kHz` 高频分形特征），请在 Python 读取时通过 [`load_r062_case`](../../src/phase_space_attribution/dataset.py) 过滤 `roles=("L1-Fwd", "L2")` 端口并设置 `downsample_factor=4`（降至 `8 kHz`）或 `8`（降至 `4 kHz`），可将内存与运算耗时降低一个数量级；**优先复用课题已生成的共享 `.npz` 数据目录**，避免重复跑大规模 EMT 仿真。

---

## 1. 目录资产说明（纯物理机理模型，零神经网络）

```text
sim_models/ieee39_sps/
├── README.md                  # 本说明与磁盘警示
├── PARAMETER_SOURCES.md       # 同步机 / IBR (GFL & GFM) / 复合感应电动机与 UVLS 参数溯源与适用边界
├── tb736_parameters.json      # IEEE 39 节点（IEEE PES TR70 / TB 736）全网参数卡片
├── tb736_ac_result.json       # 独立交流潮流基准解（68 端口基波基准）
└── matlab/
    ├── r062_build_sps.m               # 同步机基准全网搭建（ST1A + PSS1A + IEEEG1）
    ├── r062_build_sps_ext.m           # 扩展全网搭建（支持任意母线挂载 IBR 与 8 节点复合感应电动机 + UVLS）
    ├── r062_add_ibr_sps.m             # GFL / GFM（Dynamic VI & Circular 限流）/ 负序策略变流器子模块
    ├── r062_ibr_control.m             # 离散 IBR 控制律（含无锁死 Dynamic-VI 退出与 IEEE 2800 负序响应）
    ├── r062_add_motor_sps.m           # 8 节点复合感应电动机群（B3,4,8,15,16,20,25,26）+ UVLS 低压切机
    ├── r062_motor_control.m / *_fast.c# 机械转矩特性（quadratic）与 C-MEX 加速控制器
    ├── r062_plant_control*.c / .h     # 同步机 ST1A/PSS1A/IEEEG1 原生 C-MEX 控制器
    ├── r062_ibr_motor_simulate.m      # 单例统一仿真调度（支持 0.10 s 操作点热启动）
    ├── r062_validate_grid_fast.m      # 同步机基准门禁快速校验脚本
    ├── r062_validate_ibr_sps.m        # IBR 门禁校验脚本（G-IBR-1..5）
    ├── r062_validate_motor_sps.m      # 感应电动机门禁校验脚本（G-MOT-1..3，含快切恢复 vs 慢切堵转）
    └── sps_measurement/               # 68 端口三相量测与断路器端电压传感器子模块
```

---

## 2. MATLAB R2023b 单机可运行最小示例

> 运行环境要求：MATLAB R2023b（或兼容版本）、Simulink + Simscape Electrical (`powerlib` / SPS)、本机可用 C 编译器（用于首次编译 `*.c` MEX）。

```matlab
% 1) 进入 sim_models/ieee39_sps/matlab 目录并加入路径
cd('sim_models/ieee39_sps/matlab');
addpath(pwd);
addpath(fullfile(pwd, 'sps_measurement'));

% 2) 编译同步机与电动机 C-MEX 快速控制器（首次运行执行一次即可）
r062_build_plant_control_fast();

% 3) 运行快速同步机全网基准门禁（或单跑 IBR / Motor 快速门禁）
r062_validate_grid_fast();

% 可选：仅跑 1~2 例 IBR 快速门禁（输出到外部目录以免污染仓库）
% r062_validate_ibr_sps(true, '/tmp/psat_test_gates');

% 可选：运行 8 节点复合感应电动机快/慢切（堵转分岔）验证（建议留足 15 分钟与临时盘空间）
% r062_validate_motor_sps(false, '/tmp/psat_test_gates');
```

## 3. 在 Python 中安全读取已导出的 68 端口 `.npz`

```python
from phase_space_attribution import load_r062_case

# 强烈建议：仅读取 L1-Fwd / L2 远后备相关端口，按需降采样以节省内存
episodes = load_r062_case(
    "/path/to/cases/ibrmot_a_001",
    roles=("L1-Fwd", "L2"),
    downsample_factor=4,  # 32 kHz -> 8 kHz
)
```
