# 核心文献、竞争基线与 Google Drive 原文索引

本文档汇总本课题最近两轮查新与机理调研的全部核心文献、直接竞争基线（Competing Baselines）及其在共享文献库中的 **Google Drive PDF 直达链接** 与官方 DOI / arXiv 链接。

> **共享云端文献总目录入口（只读派生视图）**
> - [Google Drive 网页文献总目录入口](https://drive.google.com/file/d/12GnvBMggPzEjYPPgP4vdV0g2I2BhezO1/view)
> - [Google Drive 文献索引文件夹](https://drive.google.com/drive/folders/1hsj_nBkUhsKZRnjk7vbiXUTrxzgrWf1F)
>
> **完整 DeepResearch 查新与研究缝隙调研原文（已收入本仓库）**
> - [受控电网先验下的单端突变反事实反演：历史查新与跨领域方法论研究](deep_research/COUNTERFACTUAL_INVERSION_AND_CROSS_DOMAIN_LITERATURE_REVIEW.md)
> - [IBR 空间布点对短路故障特征、距离/远后备保护与单端可辨识性的影响：严格查新与 Research Gap 裁定](deep_research/IBR_SPATIAL_PLACEMENT_LITERATURE_REVIEW.md)

---

## 一、经典相空间重构、预测导向嵌入与非均匀条件互信息（理论基础）

| 序号 | 文献信息 | 核心方法与在本项目中的作用 | 官方 DOI / 全文 | Google Drive 原文 PDF |
| :--- | :--- | :--- | :--- | :--- |
| 1 | **Cao (1997)** — *Practical method for determining the minimum embedding dimension of a scalar time series*, Physica D, 110(1–2), 43–50. | 经典无阈值最小嵌入维数判据 $E_1(M), E_2(M)$；本项目中同时实现单轨迹 `cao_e1_e2` 与跨算例修正版 `Class-FNN`。 | [DOI: 10.1016/S0167-2789(97)00118-8](https://doi.org/10.1016/S0167-2789(97)00118-8) | 经典公开发表（见 DOI） |
| 2 | **Ragwitz & Kantz (2002)** — *Markov models from data by simple nonlinear time series predictors in reconstructed phase spaces*, Phys. Rev. E, 65, 056201. | 以局域非线性预测误差最小化替代几何维数饱和来选择 $(M^*, \tau^*)$；对应 `havok_baseline.ragwitz_kantz_prediction_error`。 | [DOI: 10.1103/PhysRevE.65.056201](https://doi.org/10.1103/PhysRevE.65.056201) | 经典公开发表（见 DOI） |
| 3 | **Han, Ren, Xu et al. (2019)** — *Nonuniform State Space Reconstruction for Multivariate Chaotic Time Series*, IEEE Trans. Cybernetics, 49(5), 1885–1895. | 多变量、非均匀延迟坐标贪心条件互信息（CMI）选择框架，打破等间隔延迟 $[x(t), x(t-\tau), \dots]$ 对多时间尺度电网暂态的限制；对应 `identifiability.greedy_nonuniform_cmi_selection`。 | [DOI: 10.1109/TCYB.2018.2816657](https://doi.org/10.1109/TCYB.2018.2816657) | [Drive PDF](https://drive.google.com/file/d/1BsBal-dhfPQE1jPvGDJ1AdDULjCUB_V8/view) |
| 4 | **Baboukani, Graversen, Alickovic et al. (2020)** — *Estimating Conditional Transfer Entropy in Time Series Using Mutual Information and Nonlinear Prediction*, Entropy, 22(10), 1124. | 联合 kNN 条件互信息增益、置换检验阈值与非线性预测误差筛除冗余延迟坐标。 | [DOI: 10.3390/e22101124](https://doi.org/10.3390/e22101124) | [Drive PDF](https://drive.google.com/file/d/152npvtRmtbqc3ta6BEsgakoIpAMmO5jn/view) |

---

## 二、电网相空间重构、HAVOK 与递归图直接竞争基线（必须正面引用与对标）

> **查新警示**：以下工作已将 `AMI + FNN`、`HAVOK` 间歇强迫分解、单母线延迟嵌入 `EDMD` 或相空间递归图应用于电网扰动检测。因此**不能**将“首次把 HAVOK 或相空间重构用于电网暂态检测”作为创新点，而应将它们作为**直接竞争基线**，突出本研究在**跨算例混杂切换下故障 vs. 健康重载有限时间类别信息饱和 $I(q; Y_{0:T})$ 与最坏工况可区分裕度 $\delta(T)$** 上的本质差异。

| 序号 | 竞争基线 / 对标论文 | 已有方法覆盖范围 vs. 本项目差异 | 官方 DOI / arXiv | Google Drive 原文 PDF |
| :--- | :--- | :--- | :--- | :--- |
| 5 | **Brunton, Brunton, Proctor, Kaiser & Kutz (2017)** — *Chaos as an Intermittently Forced Linear System*, Nature Communications, 8, 19. | **HAVOK 理论原典**：Hankel 矩阵 SVD + 线性自治流 $\dot{\mathbf{z}} = A\mathbf{z} + B v_r$，用末尾奇异向量 $v_r(t)$ 捕捉间歇强迫尖峰。注意自治混沌系统无拓扑切换时也会出现 $v_r$ 尖峰。 | [DOI: 10.1038/s41467-017-00030-8](https://doi.org/10.1038/s41467-017-00030-8) · [arXiv:1608.05306](https://arxiv.org/abs/1608.05306) | [Drive PDF](https://drive.google.com/file/d/1Gu1p1khlHewSlLSHefy98pf_pWk9ZlYt/view) |
| 6 | **Dwivedi, Pal, Yemula et al. (2023)** — *DynamoPMU: A Physics Informed Anomaly Detection, Clustering, and Prediction Method Using Nonlinear Dynamics on $\mu$PMU Measurements*, IEEE Trans. Instrum. Meas. (TIM). | **HAVOK 电网直接对标基线**：已在真实配网 $\mu$PMU 上实现 HAVOK 间歇强迫异常检测与预测（对应 `havok_baseline.py`）。但仅做无监督异常检测，未区分**持续短路故障 vs. 健康 N-1 过负荷切换**的有限时间可辨识边界。 | [DOI: 10.1109/TIM.2023.3327481](https://doi.org/10.1109/TIM.2023.3327481) · [arXiv:2208.11682](https://arxiv.org/abs/2208.11682) | [Drive PDF](https://drive.google.com/file/d/1o2PoXK1MOtCjqVrDFTBr6sR_aX6WHp-L/view) |
| 7 | **Nastasiu, Stanescu, Digulescu et al. (2025)** — *Early Fault Indicator Through Continuous Surveillance of Transient Phenomena in Power Grid Systems*, IET Smart Grid. | **AMI + FNN 电网相空间直接对标基线**：用序列自互信息 $I(x_t; x_{t-\tau})$ 选 $\tau$、经典单轨迹 FNN 选 $M$（对应 `phase_space.py` 基础算子）。与我们求解跨工况类别信息 $I(q; Y_{0:T})$ 数学目标完全不同。 | [DOI: 10.1049/stg2.70024](https://doi.org/10.1049/stg2.70024) | [Drive PDF](https://drive.google.com/file/d/1iRi-5XWRtcFgSiMCXPM4BTQrwvDWdqAH/view) |
| 8 | **Susuki & Sako (2018)** — *Data-Based Voltage Analysis of Power Systems via Delay Embedding and Extended Dynamic Mode Decomposition*, IFAC-PapersOnLine, 51(28), 221–226. | **单母线延迟嵌入重构电网模态先例**：从单母线电压延迟坐标通过 EDMD 近似 Koopman 算子谱（频率与阻尼），连接局部量测与全局电压动力学。 | [DOI: 10.1016/j.ifacol.2018.11.705](https://doi.org/10.1016/j.ifacol.2018.11.705) | [Drive PDF](https://drive.google.com/file/d/1TY1lhTZHvyelW0HGEKWKiI8wMrAUuRW6/view) |
| 9 | **Bera & Pani (2025)** — *Recurrence Plot and Change Quantile-based Deep Supervised and Semi-supervised Protection for Transmission Lines Connected to Photovoltaic Plants*, Eng. Appl. Artif. Intell., 113034. | 光伏并网输电线路单端保护：利用相空间递归图（Recurrence Plot）与分位数变化区分短路故障与健康开关动作（IEEE 9 / 39 节点验证）。 | [DOI: 10.1016/j.engappai.2025.113034](https://doi.org/10.1016/j.engappai.2025.113034) · [arXiv:2511.02084](https://arxiv.org/abs/2511.02084) | [Drive PDF](https://drive.google.com/file/d/1HURi43YIMWi91p31JACh9x2wrobolur2/view) |
| 10 | **Jana, Banerjee, Maur et al. (2025)** — *Customized CNN based classification of power system disturbances using recurrence plots*, Electr. Power Syst. Res. (EPSR), 238, 111370. | 二维相空间递归图（RP）图像化识别电网故障、开关操作与复合电能质量扰动。 | [DOI: 10.1016/j.epsr.2024.111370](https://doi.org/10.1016/j.epsr.2024.111370) | [Drive PDF](https://drive.google.com/file/d/1TiCaLnrKXQel6L2hRfD8_jqflBp578im/view) |
| 11 | **Long, Hong, Gao et al. (2026)** — *Transmission Line Fault Diagnosis Based on Time–Frequency-Domain Recurrence Plots and CNN-BiGRU-Attention*, Processes, 14(13), 2196. | 时频分段相空间递归图用于输电线路十类短路故障分类。 | [DOI: 10.3390/pr14132196](https://doi.org/10.3390/pr14132196) | [Drive PDF](https://drive.google.com/file/d/1a_v2AQpqg02jHSZWakZDicOg3WHFv9-W/view) |
| 12 | **中文相空间电网应用代表作（3 篇）**<br>① *基于相位校正李雅普诺夫指数的电力系统暂态电压稳定评估*（电工技术学报, 2021, IEEE 39 节点）<br>② *基于相空间重构与平均电导特征的配电网单相接地故障辨识*<br>③ *基于相空间重构和迁移学习的配电网高阻接地故障检测*（电力系统保护与控制, 2022） | 展示国内电力系统在暂态电压稳定（最大 Lyapunov 指数）与配网高阻接地（吸引子几何特征/轨迹图）中的相空间重构应用脉络。 | ① [DOI: 10.19595/j.cnki.1000-6753.tces.210098](https://doi.org/10.19595/j.cnki.1000-6753.tces.210098)<br>③ [DOI: 10.19783/j.cnki.pspc.211282](https://doi.org/10.19783/j.cnki.pspc.211282) | ① [Drive PDF](https://drive.google.com/file/d/10ZAHOepw-aozicc_ux7i1THFxKVEvcyG/view)<br>② [Drive PDF](https://drive.google.com/file/d/1eoiVOm2-eyORd3SfLv39VsgnBeVStgTq/view)<br>③ [Drive PDF](https://drive.google.com/file/d/13BWXvxkNZdHCU4qFCZEvbHwWO4bxYeG9/view) |

---

## 三、混杂切换 DAE 模式可观测性与有限时间 $T$-可区分性（核心严格理论支柱）

| 序号 | 文献信息 | 核心理论贡献与在本项目中的映射 | 官方 DOI / arXiv | Google Drive 原文 PDF |
| :--- | :--- | :--- | :--- | :--- |
| 13 | **Harirchi & Ozay (2018 / arXiv 2016)** — *Guaranteed Model-Based Fault Detection in Cyber-Physical Systems: A Model Invalidation Approach*, Automatica, 93, 476–488. | **有限时间模型证伪与 $T$-distinguishability 基础**：当故障行为集 $\mathcal{B}_F^T$ 与健康行为集 $\mathcal{B}_O^T$ 在窗口 $T$ 内不相交（$\mathcal{B}_F^T \cap \mathcal{B}_O^T = \varnothing$）时具备严格有限时间可区分性。 | [DOI: 10.1016/j.automatica.2018.03.040](https://doi.org/10.1016/j.automatica.2018.03.040) · [arXiv:1609.05921](https://arxiv.org/abs/1609.05921) | [Drive PDF](https://drive.google.com/file/d/1_GUxyVdoSADNxcWBK1pWQBC5f59Nn2zt/view) |
| 14 | **Harirchi, Yong & Ozay (2017)** — *Guaranteed Fault Detection and Isolation for Switched Affine Models*, arXiv:1704.05947. | 定义混杂切换仿射系统的**最小可区分时间窗**与**最坏工况分离度指标**；直接支撑本项目的 $\delta(T)$ 曲线（`identifiability.finite_time_distinguishability_margin`）。 | [arXiv:1704.05947](https://arxiv.org/abs/1704.05947) | [Drive PDF](https://drive.google.com/file/d/1O1rtiJ4dSn9wihcBKF2rIUmcqwOogGkW/view) |
| 15 | **Küsters, Trenn & Wirsen (2017)** — *Switch Observability for Homogeneous Switched DAEs*, IFAC-PapersOnLine, 50(1), 8798–8803. | **电力系统微分代数方程（DAE）理论桥梁**：证明无需完整重构每一模式下全网内部连续状态（无需满足全局 Takens 嵌入条件），仍可严格辨识发生的是哪一类离散拓扑切换。 | [DOI: 10.1016/j.ifacol.2017.08.1434](https://doi.org/10.1016/j.ifacol.2017.08.1434) | [Drive PDF](https://drive.google.com/file/d/1JbCBG2r0lkncgJCvq2RkJBXiq0Orc3t_/view) |
| 16 | **Küsters & Trenn (2018)** — *Switch observability for switched linear systems*, Automatica, 87, 122–127. | 切换线性系统的切换事件可观测性判据，解耦“连续状态完全可观”与“切换模式可辨”。 | [DOI: 10.1016/j.automatica.2017.09.024](https://doi.org/10.1016/j.automatica.2017.09.024) | [Drive PDF](https://drive.google.com/file/d/1Mkpz2GO2yfN1oPYruG6bC0WyTZVRgVkv/view) |
| 17 | **De Santis & Di Benedetto (2017)** — *Observability and diagnosability of finite state systems: A unifying framework*, Automatica, 81, 115–122. | 严格区分“全网态势可观测性（Observability）”与“特定故障类别可诊断性（Diagnosability）”，解释为何 $I(q; Y_{0:T})$ 早于全网状态重构提前饱和。 | [DOI: 10.1016/j.automatica.2017.02.042](https://doi.org/10.1016/j.automatica.2017.02.042) · [arXiv:1608.03195](https://arxiv.org/abs/1608.03195) | [Drive PDF](https://drive.google.com/file/d/1Qpv36IKnMnSUsfVyGADoBSCmV-NFlP8t/view) |
| 18 | **Baglietto, Battistelli & Tesi (2014)** — *Mode-observability degree in discrete-time switching linear systems*, Systems & Control Letters, 70, 69–76. | 从“二值可辨/不可辨”推进到定量评估离散切换模式之间的**可观测度（Mode-observability degree）**。 | [DOI: 10.1016/j.sysconle.2014.05.006](https://doi.org/10.1016/j.sysconle.2014.05.006) | [Drive PDF](https://drive.google.com/file/d/1ny76eh9GuZZZy4yp6s6tm9pLSTTWXVE9/view) |
| 19 | ** Gómez-Gutiérrez et al. (2011)** — *Discrete mode observability of switching linear systems with unknown inputs: A graph-theoretic approach*. | 含未知外部输入时的离散切换模式可观测性图论条件。 | 馆藏归档 | [Drive PDF](https://drive.google.com/file/d/1MF4BvkqqI1xE7azspD9lLE8HxDm70dmy/view) |
| 20 | **Zhao, Luo, Wu et al. (2021)** — *A Data-Driven Scheme for Fault Detection of Discrete-Time Switched Systems*, Sensors, 21(12), 4138. | 未知切换规则下离散切换系统的数据驱动模式聚类与故障检测。 | [DOI: 10.3390/s21124138](https://doi.org/10.3390/s21124138) | [Drive PDF](https://drive.google.com/file/d/1g3yA2HW9dfWr4UkY-WD57SrojAQOipz0/view) |
| 21 | **Scott, Raimondo, Marseglia & Braatz (2016)** — *Constrained zonotopes: A new tool for set-based estimation and fault detection*, Automatica, 69, 126–136. | 集员估计（Set-Membership）与椭球/约束多胞体故障证伪集合工具，对应受控运行点波动包络。 | [DOI: 10.1016/j.automatica.2016.02.036](https://doi.org/10.1016/j.automatica.2016.02.036) | [Drive PDF](https://drive.google.com/file/d/1PwQZKi2_tD-_mJiVcKAyd7371TOpJUYa/view) |

---

## 四、远后备距离保护（Zone-3）、单端线性反事实与信息论可观测性基线

| 序号 | 文献信息 | 在工程保护对标中的角色 | 官方 DOI | Google Drive 原文 PDF |
| :--- | :--- | :--- | :--- | :--- |
| 22 | **Venkatanagaraju, Biswal & Bansal (2021)** — *Adaptive distance relay algorithm to detect and discriminate third zone faults from system stressed conditions*, Int. J. Electr. Power Energy Syst. (IJEPES), 125, 106497. | **距离保护第三段直接竞争基线**：利用本地端电流多模态分解区分真实远端短路与系统重载/负荷入侵/电压失稳/功率振荡。 | [DOI: 10.1016/j.ijepes.2020.106497](https://doi.org/10.1016/j.ijepes.2020.106497) | [Drive PDF](https://drive.google.com/file/d/1qAu9wMXfs0pA5CcVGMZ9dIa1-D4g8WyY/view) |
| 23 | **Jose, Biswal & Venkatanagaraju (2018)** — *Integrated approach based third zone protection during stressed system conditions*, Electr. Power Syst. Res. (EPSR), 161, 199–209. | **距离保护第三段暂态信号处理基线**：系统重载与受扰条件下防止 Zone-3 误动的单端综合判据。 | [DOI: 10.1016/j.epsr.2018.04.011](https://doi.org/10.1016/j.epsr.2018.04.011) | [Drive PDF](https://drive.google.com/file/d/10wf9HLZ7c6hR0JlfgkR3tdFm-9D1XHkK/view) |
| 24 | **Mukundarajan & Swarup (2024)** — *Approximate Entropy based prevention of third zone distance relay maloperation*, IEEE ISGT Asia. | 用非线性复杂度指标（近似熵 ApEn）抑制 Zone-3 重载误动。 | [DOI: 10.1109/isgtasia61245.2024.10876370](https://doi.org/10.1109/isgtasia61245.2024.10876370) | [Drive PDF](https://drive.google.com/file/d/1O__E0qifm0jS-VRZ0dJe_VBOzmnNaekU/view) |
| 25 | **Ponce & Bindel (2017)** — *FLiER: Practical Topology Update Detection Using Sparse PMUs*, IEEE Trans. Power Syst., 32(6), 4284–4293. | **线性代数支路开断字典匹配基线**：利用节点导纳低秩 Woodbury 修正向量做拓扑更新匹配；本仓库 `protection_baselines.py` 将其扩展为单端四实自由度 $[\Delta V_1, \Delta I_1]$ 反事实短路 vs. 开断残差加电弧电压物理截断。 | [DOI: 10.1109/TPWRS.2017.2662002](https://doi.org/10.1109/TPWRS.2017.2662002) | [Drive PDF](https://drive.google.com/file/d/1i9p0UJ9ZmsjEvl4Ym9ZlAd5NUzDb0JSe/view) |
| 26 | **Li, Cui, Weng & Negi (2013)** — *An Information-Theoretic Approach to PMU Placement in Electric Power Systems*, IEEE Trans. Smart Grid, 4(1), 446–456. | **电网信息论可观测性先例**：以空间测点互信息 $I(\mathbf{x}; \mathbf{y}_{\mathcal{S}})$ 量化不确定性消除；本项目将其从“空间选测点 $\mathcal{S}$”对偶转化为“单端时间选延迟窗 $Y_{0:T}$ 的类别信息 $I(q; Y_{0:T})$”。 | [DOI: 10.1109/TSG.2012.2228242](https://doi.org/10.1109/TSG.2012.2228242) | 经典公开发表（见 DOI） |

---

## 五、逆变器电源（GFL/GFM IBR）故障物理与空间压力布点文献

当系统接入跟网型（GFL）与构网型（GFM）新能源变流器时，电流限幅饱和、虚拟阻抗（Dynamic VI）切入与负序受控策略改变了故障轨迹流形，使传统单端保护判据承压：

| 序号 | 文献信息 | 核心物理机理与算例布点参考 | 官方 DOI / arXiv | Google Drive 原文 PDF |
| :--- | :--- | :--- | :--- | :--- |
| 27 | **Hooshyar, Azzouz & El-Saadany (2015)** — *Distance Protection of Lines Emanating From Full-Scale Converter-Interfaced Renewable Energy Power Plants — Part I & Part II*, IEEE Trans. Power Deliv., 30(4), 1770–1790. | 揭示全功率变流器限流与故障电流受控相角偏移导致距离继电器视在阻抗严重失真的经典机理。 | [Part I DOI](https://doi.org/10.1109/TPWRD.2014.2369479) · [Part II DOI](https://doi.org/10.1109/TPWRD.2014.2369480) | [Part I PDF](https://drive.google.com/file/d/1d98huPBzU_qz_8AX6b9Zfa4jDg59IrUV/view) · [Part II PDF](https://drive.google.com/file/d/1epQ2cg2ySGhITKku9RveJoItFJ0t57D1/view) |
| 28 | **Chowdhury & Fischer (2021)** — *Transmission Line Protection for Systems With Inverter-Based Resources – Part I: Problems*, IEEE Trans. Power Deliv., 36(4), 2416–2425. | 系统梳理 IBR 接入输电网后负序方向、相位比较与距离元件的工程失效模式。 | [DOI: 10.1109/TPWRD.2020.3019990](https://doi.org/10.1109/TPWRD.2020.3019990) | [Drive PDF](https://drive.google.com/file/d/1hL8J0hRe1mL79NGJcaEau5apuElbK_ri/view) |
| 29 | **Liang, Li, Lu et al. (2021)** — *Effect of Inverter-Interfaced Renewable Energy Power Plants on Negative-Sequence Directional Relays and a Solution*, IEEE Trans. Power Deliv., 36(1), 544–554. | IBR 负序抑制/受控注入对传统负序方向判据的破坏机理。 | [DOI: 10.1109/TPWRD.2020.2984653](https://doi.org/10.1109/TPWRD.2020.2984653) | [Drive PDF](https://drive.google.com/file/d/1E-K99sD4wauL2HqxUiTetBP-E5aIlpOy/view) |
| 30 | **George, Naidu & Pradhan (2023)** — *Distance Protection for Lines Connecting Converter Interfaced Renewable Power Plants: Adaptive to Grid-end Structural Changes*, IEEE Trans. Power Deliv., 38(3), 2011–2021. | 电网侧拓扑结构变化（N-1 弱连接）与 IBR 助增系数耦合对单端距离保护的影响。 | [DOI: 10.1109/TPWRD.2022.3231403](https://doi.org/10.1109/TPWRD.2022.3231403) | [Drive PDF](https://drive.google.com/file/d/1hoeh8Bzznf4AaGRb4LMJBB1fKosgK4qU/view) |
| 31 | **Johansson, Xing & Taylor (2025 & 2026)** — *Impacts of grid-forming inverters on distance protection* (IET GTD 2025) & *Analysis and Enhancement of Incremental-Quantity-Based Distance Protection With Grid-Forming Inverters* (arXiv 2026). | **构网型（GFM）逆变器保护前沿**：证明 GFM 进入限流（虚拟阻抗 vs. 圆形电流限幅）后等效内电势与增量阻抗突变，直接破坏基于工频突变量 $\Delta V/\Delta I$ 的线性恒定戴维南假设。 | [2025 DOI](https://doi.org/10.1049/gtd2.13354) · [2026 arXiv:2604.10129](https://arxiv.org/abs/2604.10129) | [2025 PDF](https://drive.google.com/file/d/1jxR2tYlihJG-ktBlqnxl8-U6bkqJPyzv/view) · [2026 PDF](https://drive.google.com/file/d/19gVAo5w8f7VWbiOi_80NQGJGFSdDLAm6/view) |
| 32 | **Yang, Huang, Xin & Ju (2020)** — *Placing Grid-Forming Converters to Enhance Small Signal Stability of PLL-Integrated Power Systems*, IEEE Trans. Power Syst., 36(4), 3563–3573. | IEEE 39 节点系统中基于网络约化矩阵特征值优化 GFM/GFL 空间布点的代表性基准算例。 | [DOI: 10.1109/TPWRS.2020.3042741](https://doi.org/10.1109/TPWRS.2020.3042741) · [arXiv:2007.03997](https://arxiv.org/abs/2007.03997) | [Drive PDF](https://drive.google.com/file/d/1YhjDgOQNrSjWevA_tjbnFuzIko8mI6Ta/view) |
| 33 | **Lopes, Davi, Oleskovicz et al. (2024)** — *Maturity Analysis of Protection Solutions for Power Systems Near Inverter-Based Resources*, IEEE Trans. Power Deliv., 39(5), 2835–2847. | IBR 近区继电保护方案成熟度全景评估综述。 | [DOI: 10.1109/TPWRD.2024.3420421](https://doi.org/10.1109/TPWRD.2024.3420421) | [Drive PDF](https://drive.google.com/file/d/1AvtBqYPRFzsRXK3Hjdu0Sqg3P8rAjKAa/view) |
