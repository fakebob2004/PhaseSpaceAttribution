# PhaseSpaceAttribution

**有限时间单端观测下输电网故障与健康重载切换的相空间重构、信息饱和与可区分裕度研究**  
*Finite-Time Dynamical Distinguishability, Non-Uniform Phase-Space Reconstruction, and Analytical Single-Terminal Baselines for Power-Grid Fault vs. Stressed-Overload Attribution*

---

## 1. 项目定位（《非线性系统》课程协作仓库）

在远后备距离保护（Zone-3）与单端暂态归因问题中，单端继电器仅能观测本地母线电压与线路电流 $y(t) = [v_{abc}(t), i_{abc}(t)]$，却必须在严格受限的保护动作窗口 $T \in [20\text{ ms}, 2.0\text{ s}]$ 内区分两类截然不同的混杂动力学事件：
- **持续短路故障（$q = F$）**：远端对称高阻弧光短路、电机失速诱导电压跌落（FIDVR）下的故障演化、或逆变器电源（GFL/GFM IBR）限流钳位下的故障馈入；
- **健康拓扑切换与系统重载（$q = O$）**：相邻线路计划/N-1 开断潮流转移、大容量机组切除、动态感应电动机群鞍结分岔临界滑差恢复或负荷投切。

传统电能质量扰动（PQD）的二维延迟相图 $[x(t), x(t-\tau)]$ 或单条轨迹上的经典 Takens / Grassberger–Procaccia (GP) / Cao (1997) 嵌入方法，直接搬到电网暂态时会遭遇三重理论障碍：
1. **分段切换向量场（Switched DAE）而非单一自治吸引子**：每次拓扑跳变对应向量场 $f_0 \to f_{\sigma}$ 的结构切换，不同算例不共享同一套常参数自治流；
2. **工频载波引起的跨尺度各向异性、初相角 $S^1$ 冗余与长窗维数偏置**：在大扰动短窗（$T \lesssim 100\text{ ms}$）下，非周期直流与高频暂态能量可观，并非完全被 60 Hz 淹没；真正破坏原始三相波形直接嵌入的是：(i) 载波与机电慢动态切速度比 $\omega_0 \tau_{\text{em}} / (\Delta A / A) \gg 1$ 导致的均匀延迟尺度撕裂与频闪混叠，(ii) 跨算例随机故障初相角 $\phi_0$ 引入的 $S^1$ 冗余距离，以及 (iii) 随观测窗拉长（$T \gg \tau_{\text{dc}}$）或在远端浅跌落双胞胎工况中渐近显现的 $D_2 \to 1\text{–}2$ 载波偏置；
3. **几何重构饱和 $\neq$ 故障判别可辨识**：即便延迟坐标对未来波形预测不再提供新增信息（$\Delta I_{\text{pred}} \to 0$），最坏工况下的两类轨迹集合仍可能在单端观测零空间中发生重叠（**物理双胞胎 / Physical Twins**）。

本仓库将非线性动力学重构、信息论与混杂控制理论中的有限时间模型证伪结合起来，统一求解随保护等待时间 $T$ 演化的**三维可辨识性函数族**：

$$
\begin{cases}
M^*(T) & \text{跨算例最小充分展开维数（Cross-Scenario Class-FNN \& Cao } E_1/E_2\text{）} \\
I(q;\, Y_{0:T}) & \text{离散事件类别与非均匀多尺度相空间坐标的任务互信息（含置换零分布校准）} \\
\delta(T) & \text{最坏工况有限时间可区分裕度 } \inf_{Y_F \in \mathcal{B}_F^T,\, Y_O \in \mathcal{B}_O^T} \|Y_F - Y_O\|_W
\end{cases}
$$

同时，本仓库完整收录了**纯解析/信号处理竞争基线**（严格不含黑盒深度神经网络）：
- **非线性动力学竞争基线**：`HAVOK` 间歇强迫线性系统异常检测（对标 `Brunton et al., 2017` 与 `DynamoPMU, IEEE TIM 2023`）、`AMI + FNN` 相空间监测（对标 `IET Smart Grid 2025`）、`Ragwitz–Kantz (2002)` 局域马尔可夫预测误差；
- **单端继电保护与线性代数反事实复现基线**（复现自 `TransientAttribution` 解析底座）：
  1. **四基函数去直流衰减基波相量与序分量突现判据**（`[cos(ωt), sin(ωt), 1, t]` 零因果滞后最小二乘相量、有符号不平衡突现度 $u_{\text{appear}}$ 与本地电压跌落 `NoDict` 基线）；
  2. **传统距离保护第三段（Zone-3 Mho + 负荷限制盲区）视在阻抗轨迹基线** $Z_{\text{app}}(t) = V_1(t)/I_1(t)$；
  3. **高频（$>1.5\text{ kHz}$）多尺度盒维数（Box-Counting）与 Higuchi 分形粗糙度暂态基线**；
  4. **Sherman–Morrison–Woodbury 节点导纳线性反事实字典 + 电流相关自由空气电弧电压上限约束**（$R_f |I_f| \le U_{\text{arc}}$，精确隔离超长熄弧非物理双胞胎）。

---

## 2. 仓库目录结构

```text
PhaseSpaceAttribution/
├── README.md
├── pyproject.toml
├── docs/
│   ├── LITERATURE_AND_BASELINES.md      # 核心理论文献、竞争基线论文对照表与 Google Drive PDF 链接
│   ├── METHODOLOGY_AND_EXPERIMENTS.md   # 三层实验设计、数学定义与小组分工建议
│   └── deep_research/                   # 完整 DeepResearch 查新与研究缝隙调研原文
│       ├── COUNTERFACTUAL_INVERSION_AND_CROSS_DOMAIN_LITERATURE_REVIEW.md
│       └── IBR_SPATIAL_PLACEMENT_LITERATURE_REVIEW.md
├── src/
│   └── phase_space_attribution/
│       ├── __init__.py
│       ├── dataset.py                   # 标准 .npz 录波读取接口 + 多时间尺度合成基准生成器（开箱即跑）
│       ├── phase_space.py               # 2D PQD 相图、AMI、GP 关联维数 D2、Cao E1/E2、FNN 与跨算例 Class-FNN
│       ├── havok_baseline.py            # HAVOK (Brunton 2017 / DynamoPMU 2023) 间歇强迫分解 + Ragwitz-Kantz 预测误差
│       ├── identifiability.py           # kNN 混合互信息 I(q;Z)+置换校准、非均匀贪心 CMI 选点、T-可区分裕度 δ(T)
│       └── protection_baselines.py      # 复现单端解析基线：4基去直流相量、Zone-3 视在阻抗、多尺度分形盒维数、Woodbury+电弧约束反事实评分
├── scripts/
│   └── run_demo_triad.py                # 一键运行三层指标与各竞争基线对比演示
└── tests/
    └── test_phase_space_attribution.py  # 完整单元测试套件（纯 NumPy/SciPy/scikit-learn，零神经网络依赖）
```

---

## 3. 快速上手

### 环境依赖
仅依赖标准科学计算栈（`numpy`, `scipy`, `matplotlib`, `scikit-learn`），无需 GPU 或深度学习框架：

```bash
pip install -e .
```

### 运行单元测试与基准演示

```bash
# 1. 运行全部单元测试
python3 -m unittest discover -s tests -v

# 2. 运行多时间尺度合成电网基准上的 (M*(T), I(q;Y_0:T), δ(T)) 与竞争基线对比
PYTHONPATH=src python3 scripts/run_demo_triad.py
```

### 接入 IEEE 39 节点 EMT 仿真录波切片（`.npz`）
大规模电磁暂态录波（32 kHz 三相 `[va, vb, vc, ia, ib, ic]`）保持在仓库外部数据目录（通过 `.gitignore` 忽略），使用 `phase_space_attribution.dataset.load_npz_episode` 直接读取即可与本仓库全部算子无缝对接。

---

## 4. 文档导航

- **[文献清单、竞争基线与 Google Drive 原文链接](docs/LITERATURE_AND_BASELINES.md)**：汇总最近两轮查新与物理选型文献（非线性相空间重构、HAVOK/DynamoPMU、混杂切换 DAE 可观测性与 $T$-可区分性、Zone-3 远后备保护、IBR 故障特性与空间压力布点）。
- **[理论方法与实验分工说明](docs/METHODOLOGY_AND_EXPERIMENTS.md)**：详细说明 $(M^*(T), I(q; Y_{0:T}), \delta(T))$ 的数学修正、三组核心实验（静态电网双胞胎、感应电机失速鞍结分岔、GFL/GFM 新能源限流饱和）以及两位小组成员的模块化分工接口。
- **完整 DeepResearch 调研全文**：
  - [受控电网先验下的单端突变反事实反演：历史查新与跨领域方法论研究](docs/deep_research/COUNTERFACTUAL_INVERSION_AND_CROSS_DOMAIN_LITERATURE_REVIEW.md)
  - [IBR 空间布点对短路故障特征、距离/远后备保护与单端可辨识性的影响：严格查新与 Research Gap 裁定](docs/deep_research/IBR_SPATIAL_PLACEMENT_LITERATURE_REVIEW.md)
