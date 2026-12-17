> 前期电网课题归档。当前《非线性系统》课程项目见[交通研究首页](../README.md)。

# PhaseSpaceAttribution

**单端有限时间观测下输电网故障与健康重载切换的相空间重构与可辨识性研究**

*Single-Terminal Phase-Space Reconstruction, Rule-Transition Analysis, and Analytical Baselines for Power-Grid Fault vs. Stressed-Overload Attribution*

---

## 1. 研究动机与核心问题（《非线性系统》课程协作仓库）

本项目的出发点非常直接：
1. **Packard 单变量重构的启发**：在课堂 PQD（电能质量扰动）相空间分类演示背后，Packard 相空间重构的核心思想是——对于由同一套耦合规则演化的动力系统，**任一单变量的时间演化都蕴含了系统所有变量的耦合信息**，因此可以通过延迟坐标展开在一定程度上“读出”系统的内在动力学。
2. **与单端继电保护的天然对应**：输电网远后备距离保护（Zone-3）与单端暂态归因问题中，继电器在空间上只能观测本地单端电压电流 $y(t) = [v_{abc}(t), i_{abc}(t)]$，却需要在有限保护动作窗口 $T \in [20\text{ ms}, 2.0\text{ s}]$ 内区分：
   - **持续短路故障（$q = F$）**：远端高阻弧光短路、伴随电机失速电压跌落（FIDVR）的故障、或逆变器电源（GFL/GFM IBR）限流钳位下的故障馈入；
   - **健康拓扑切换与系统重载（$q = O$）**：相邻线路 N-1 开断潮流转移、大容量机组切除、动态感应电动机群临界滑差恢复或负荷投切。
3. **与前序线性反事实研究的衔接与互补**：虽然线性系统同样可以使用相空间工具（如单母线 EDMD 模态辨识），但在已知精确网架 $Y_{\text{bus}}$ 的传统同步机静态电网中，工频增量物理字典已经能达到极高精度（见前序 [DeepResearch 查新](deep_research/COUNTERFACTUAL_INVERSION_AND_CROSS_DOMAIN_LITERATURE_REVIEW.md)）。**相空间重构真正值得检验的价值边界，在于无先验全网 $Y_{\text{bus}}$ 的本地辨识能力，以及静态线性假设失效的场景**——工频等价类（物理双胞胎）、感应电动机失速分岔（FIDVR）、以及 GFL/GFM 逆变器限流与虚拟阻抗等强非线性演化。

---

## 2. 理论前提的缺口、两条研究路线与待检验判断

Packard 定理的前提是“同一套自治规则 + 长期演化”，而单端保护面对的是**“拓扑/故障引起的规则跳变 + 严格有限短时间”**。我们不把这个缺口包装成缺陷，也不预设相空间方法一定万能，而是明确拆分为**两条开放的研究路线**与**四项待实验检验的工作判断**：

- **理论分叉口（详见 `IDEABANK.md`（本地笔记））**：
  - **路线 1（统一规则）**：把不同工况/参数吸收进更高维的统一动力学框架（如参数增广 $\dot{\boldsymbol{\theta}}=0$、跨工况统一嵌入流形或 Koopman 算子空间），尝试用时间展开还原系统内在演化；
  - **路线 2（利用规则变换本身来识别）**：不强求把所有工况塞进同一吸引子，而是直接抓住“规则发生跳变”的瞬间——例如流形偏离、`HAVOK` 间歇强迫尖峰 $v_r(t)$、或不同切换模式在有限窗内的轨迹分离——把“违背同一规则”本身转化为判别信号。
- **四项可证伪的工作判断**：
  1. 在静态同步机线性电网的常规工况中，相空间方法相对已知 $Y_{\text{bus}}$ 的解析反事实字典未必占优，真正的试金石是**工频物理双胞胎**；
  2. 在电机失速分岔（FIDVR）与 GFL/GFM 限流等强非线性场景下，静态线性判据退化，相空间展开有望提供实质性的判别增量；
  3. 单端可分性高度依赖等待时间 $T$，存在由动力学决定的最小必要等待时间，且部分工况可能落入单端观测等价类（物理不可辨边界）；
  4. 大扰动短窗（$T \lesssim 100\text{ ms}$）中非周期直流与高频暂态能量可观，并非完全被 60 Hz 淹没；原始波形直接做均匀延迟嵌入的主要干扰来自**载波与机电切速度比 $\omega_0 \tau_{\text{em}} / (\Delta A/A) \gg 1$ 导致的尺度撕裂/频闪混叠**、**跨算例随机初相角 $\phi_0$ 的 $S^1$ 冗余距离**，以及**长窗（$T \gg \tau_{\text{dc}}$）下渐近显现的载波偏置**——工频参考系解调与多尺度非均匀延迟是否稳定优于原始波形嵌入，需通过对照实验检验。

---

## 3. 实验评估工具与纯解析竞争基线

为了客观检验上述判断，本仓库提供了一套**纯解析、零黑盒神经网络**的实验工具箱（定位为可替换的量化尺子与参照系）：

- **三把经验量尺**（随观测窗口 $T$ 扫描）：
  - `M*(T)`：基于跨算例类别虚假近邻（`Class-FNN`）与 Cao $E_1/E_2$ 的经验展开维数；
  - `I(q; Y_{0:T})`：离散事件类别与相空间嵌入坐标的 kNN 互信息（经置换零分布校准），衡量平均不确定性消除；
  - `δ(T)`：异类异族样本间的经验最小白化距离（注：在高维延迟空间中对噪声协方差与离群点敏感，作为最坏工况分离度的经验参考，而非严格安全认证定理）。
- **非线性动力学竞争基线**：`HAVOK` 间歇强迫分解（对标 `Brunton et al., 2017` 与 `DynamoPMU, IEEE TIM 2023`，对应路线 2）、`AMI + FNN`（对标 `IET Smart Grid 2025`）、`Ragwitz–Kantz (2002)` 局域预测误差；
- **单端继电保护与线性代数反事实参照基线**（复现自 `TransientAttribution` 解析底座）：
  1. 四基函数去直流基波相量与序分量突现判据（`[cos(ωt), sin(ωt), 1, t]`、有符号不平衡突现度 $u_{\text{appear}}$ 与 `NoDict` 基线）；
  2. 传统距离保护第三段（`Zone-3 Mho`）视在阻抗轨迹基线 $Z_{\text{app}}(t) = V_1(t)/I_1(t)$；
  3. 高频（$>1.5\text{ kHz}$）多尺度盒维数（Box-Counting）与 Higuchi 分形粗糙度基线；
  4. `Sherman–Morrison–Woodbury` 节点导纳线性反事实字典 + 自由空气电弧电压上限约束（$R_f |I_f| \le U_{\text{arc}}$）。

---

## 4. 仓库目录结构

```text
PhaseSpaceAttribution/
├── README.md
├── pyproject.toml
├── docs/
│   ├── IDEABANK.md                      # 开放研究分叉口（统一规则 vs. 规则跳变）与延伸想法库
│   ├── METHODOLOGY_AND_EXPERIMENTS.md   # 研究哲学/工作判断拆分、大扰动理论分析、实验计划与分工
│   ├── LITERATURE_AND_BASELINES.md      # 核心理论文献、竞争基线论文对照表与 Google Drive PDF 链接
│   └── deep_research/                   # 前序项目 DeepResearch 查新与研究缝隙调研原文
│       ├── COUNTERFACTUAL_INVERSION_AND_CROSS_DOMAIN_LITERATURE_REVIEW.md
│       └── IBR_SPATIAL_PLACEMENT_LITERATURE_REVIEW.md
├── sim_models/
│   └── ieee39_sps/                      # IEEE 39 节点 (TB 736) MATLAB/SPS 完整物理模型与控制脚本（含 IBR & 8 电机；注意 32 kHz 存储警示）
│       ├── README.md
│       ├── PARAMETER_SOURCES.md         # 同步机 / IBR / 复合感应电动机 / UVLS 参数溯源
│       ├── tb736_parameters.json
│       ├── tb736_ac_result.json
│       └── matlab/                      # 原生 .m / .c / .h 建模与控制器源码
├── src/
│   └── phase_space_attribution/
│       ├── __init__.py
│       ├── dataset.py                   # 单端口 .npz 与 R062 68 端口案例读取器 (load_r062_case) + 合成基准生成器
│       ├── phase_space.py               # 2D PQD 相图、AMI、GP 关联维数 D2、Cao E1/E2、FNN 与跨算例 Class-FNN
│       ├── havok_baseline.py            # HAVOK (Brunton 2017 / DynamoPMU 2023) 间歇强迫分解 + Ragwitz-Kantz 预测误差
│       ├── identifiability.py           # kNN 混合互信息 I(q;Z)+置换校准、非均匀贪心 CMI 选点、经验分离度 δ(T)
│       └── protection_baselines.py      # 复现单端解析基线：4基去直流相量、Zone-3 视在阻抗、多尺度分形盒维数、Woodbury+电弧约束
├── scripts/
│   └── run_demo_triad.py                # 一键运行三把量尺与各竞争基线对比演示
└── tests/
    └── test_phase_space_attribution.py  # 完整单元测试套件（纯 NumPy/SciPy/scikit-learn，零神经网络依赖）
```

---

## 5. 快速上手

### 环境依赖
仅依赖标准科学计算栈（`numpy`, `scipy`, `matplotlib`, `scikit-learn`），无需 GPU 或深度学习框架：

```bash
pip install -e .
```

### 运行单元测试与基准演示

```bash
# 1. 运行全部单元测试
python3 -m unittest discover -s tests -v

# 2. 运行多时间尺度合成电网基准上的三把量尺与竞争基线对比
PYTHONPATH=src python3 scripts/run_demo_triad.py
```

### 接入或自行运行 IEEE 39 节点 MATLAB/SPS 模型（⚠️ 请谨慎控制磁盘占用）

- **已接入物理仿真模型**：[sim_models/ieee39_sps/](../sim_models/ieee39_sps/README.md) 完整收录了 IEEE 39 节点同步机底座、GFL / GFM（Dynamic VI & Circular 限流）变流器以及 8 节点复合感应电动机 + UVLS 建模脚本与 JSON 参数，可直接在 MATLAB R2023b 下独立编译运行（含单算例验证入口）。
- **⚠️ 32 kHz 全 68 端口存储警告**：单算例 `1.0 s`、68 个有向端口、32 kHz `float32` 压缩 `waveforms_32k_f32.npz` 约 **`50 MB`**，MATLAB 原生 `50 kHz` 中间 `.mat` 约 **`150–300 MB/例`**，完整 360 例库约 **`18–20 GB`**。请**先跑 `1–5` 例验证**、导出后立即清理原始 `.mat` 与 `slprj/`，且**切勿将生成数据放入 Git 目录**。
- **读取 R062 共享多端口录波**：使用 `load_r062_case(case_dir, roles=("L1-Fwd", "L2"), downsample_factor=4)` 按角色过滤远后备相关端口并按需降采样（`32 kHz -> 8 kHz`），避免全 68 端口同时转 `float64` 占满内存；单端口切片也可继续用 `load_npz_episode` 读取。

---

## 6. 文档导航

- **Idea Bank（本地笔记 `IDEABANK.md`）**：记录 Packard 前提缺口下的“统一规则 vs. 利用规则跳变”两条正交路线、Kill Test 物理双胞胎思路与 IBR 延伸方向。
- **[方法论、大扰动分析与实验分工](METHODOLOGY_AND_EXPERIMENTS.md)**：清晰区分研究哲学、待检验工作判断与具体实验计划，给出大扰动原始波形嵌入的定量分析、三层递进对照实验及双人模块分工。
- **[文献清单、竞争基线与 Google Drive 原文链接](LITERATURE_AND_BASELINES.md)**：汇总非线性相空间重构、HAVOK/DynamoPMU、混杂切换 DAE、Zone-3 远后备保护与 IBR 故障物理核心文献。
- **[IEEE 39 节点 MATLAB/SPS 物理建模说明与 32 kHz 存储警示](../sim_models/ieee39_sps/README.md)**（含 [参数溯源文档](../sim_models/ieee39_sps/PARAMETER_SOURCES.md)）。
- **前序 DeepResearch 调研原文（供批判性参考）**：
  - [受控电网先验下的单端突变反事实反演：历史查新与跨领域方法论研究](deep_research/COUNTERFACTUAL_INVERSION_AND_CROSS_DOMAIN_LITERATURE_REVIEW.md)
  - [IBR 空间布点对短路故障特征、距离/远后备保护与单端可辨识性的影响：严格查新与 Research Gap 裁定](deep_research/IBR_SPATIAL_PLACEMENT_LITERATURE_REVIEW.md)
