# IBR 空间布点对短路故障特征、距离/远后备保护与单端可辨识性的影响：严格查新与 Research Gap 裁定

## 第一部分：既有相关文献核查总表与查新结论

### 检索范围、证据等级与限制

本次查新重点围绕“**IBR 接入位置本身是否被作为保护风险变量进行定量排序**”，而不是泛化检索“IBR 会不会影响保护”。公开网络检索覆盖 IEEE Xplore、IET/Wiley、Elsevier/ScienceDirect、IEEE 期刊页面、作者/高校机构库，以及中文期刊聚合页面；重点命中 TPWRD、TSG、IET GTD、EPSR、TIE 以及中文继电保护相关期刊。检索式围绕 `inverter-based resource + distance protection + placement/location/infeed/weak infeed/intermediate infeed/Zbus/fault current sensitivity/fault observability`、`IEEE 39-bus + inverter + protection`、`DG placement + protection coordination + short-circuit current` 等组合展开。对于“没有检索到”的结论，本文只写成“**在本次可访问文献与检索式范围内未检索到直接匹配文献**”，不推断为不存在。

证据分为三档：**直接证据**指论文的自变量本身就是 IBR 类型、容量、端点/电气位置、网络结构或中间/远端 infeed，并直接考察距离、方向、序分量、故障定位等保护量；**邻近证据**指证明了某种位置相关机理，例如 remote/intermediate infeed、弱馈、源阻抗、线路类型，但没有做全网候选母线排序；**间接证据**指 DG 选址或 GFM 布点确实把短路电流/稳定性作为优化目标，但研究对象主要是配电网过流协调、PLL/小信号稳定等，不能直接当成输电线路保护布点先驱。

一个重要结论先行：**“IBR 会使距离保护、负序方向、选相和单端故障定位失真”已经是成熟议题；“哪一个输电网节点最危险”却远没有同等成熟。** 本次检索找到了大量关于弱馈、remote/intermediate infeed、源端替换、GFL/GFM 限流方式和序电流控制的强直接证据，也找到了“保护约束 DG 选址”和基于短路电流的 DG 规划反例；但没有检索到一篇能够与您的目标完全对应、即在**输电网候选节点集上，以距离/远后备助增畸变或单端故障—过负荷可辨识性作为目标，利用 \(Z_{\mathrm{bus}}\)、故障电流灵敏度或助增矩阵给所有 IBR 接入点做全网最劣排序**的成熟先驱。这个“未检索到”应理解为本次检索结果，而不是绝对不存在。

### 核心文献核查表

| 文献 | 刊物 / DOI | 测试网与布点方式 | 研究指标与直接结论 | 与您课题关系 / 证据等级 |
|---|---|---|---|---|
| A. Hooshyar, M. A. Azzouz, E. F. El-Saadany, 2015, **“Distance Protection of Lines Emanating From Full-Scale Converter-Interfaced Renewable Energy Power Plants—Part I: Problem Statement”** | IEEE TPWRD, DOI **10.1109/TPWRD.2014.2369479**  | 研究“从全功率变流新能源电站送出的线路”，显式分析 remote/intermediate infeed | 揭示 IBR 端距离保护因限流、相角受控及远端/中间助增而出现区内拒动和区外误动；Part II 明确把 **remote and intermediate infeed** 作为问题来源之一。 | **非常关键的邻近先驱**：已经证明“IBR 位于保护端、且存在中间/远端助增”会改变测量阻抗，但没有做候选母线全网排序。 |
| A. Hooshyar, M. A. Azzouz, E. F. El-Saadany, 2015, **“...Part II: Solution Description and Evaluation”** | IEEE TPWRD, DOI **10.1109/TPWRD.2014.2369480**  | 同上 | 针对 remote/intermediate infeed 导致的测量阻抗问题提出改进公式和通信辅助方案。 | 对您的 \(K_b\) / 助增机理非常直接，但关注“如何修正保护”，不是“IBR 放哪里最坏”。 |
| R. Chowdhury, N. Fischer, 2021, **“Transmission Line Protection for Systems With Inverter-Based Resources – Part I: Problems”** | IEEE TPWRD 36(4), 2416–2425，页面记录 DOI **10.1109/TPWRD.2020.3019990**  | EMTP + 厂商真实代码 IBR + 继电器硬件回放；研究弱馈、负序方向、故障类型识别、距离元件 | 观察到负序方向/故障类型识别异常、Zone 1 超越、Zone 2 因表观阻抗振荡退出等。 | **直接保护机理强证据**，但不是节点选址论文。注意网上二手文献对 DOI 有冲突，本报告采用该论文页面显示的 DOI，不采用二手综述里的冲突编号。 |
| Y. Fang, K. Jia, Z. Yang, Y. Li, T. Bi, 2019, **“Impact of Inverter-Interfaced Renewable Energy Generators on Distance Protection and an Improved Scheme”** | IEEE TIE 66(9), DOI **10.1109/TIE.2018.2873521**  | 线路从 IIREG 送出，RTDS + 实际风电场短路试验 | 分析两端距离保护，指出 IIREG 侧高风险拒动/误动，并有现场短路试验支持。 | 强直接证据：源端替换是高敏感位置之一，但仍不是全网位置排序。 |
| Y. Liang, W. Li, Z. Lu, 2021, **“Effect of Inverter-Interfaced Renewable Energy Power Plants on Negative-Sequence Directional Relays and a Solution”** | IEEE TPWRD 36(2), DOI **10.1109/TPWRD.2020.2984653**  | 按线路与 IIREPP 的电气关系划分 type-I / type-II | 基于等效负序阻抗证明：不同拓扑类型的线路对负序方向元件风险不同，type-I 高风险、type-II 可保持方向辨识，并提出负序电流注入修正。 | **最接近“拓扑位置导致保护风险不同”的先驱之一**。它已经说明不是所有位置等价，但分类对象是线路/源关系，不是全网母线 Top-K 排名。 |
| C. Chao, X. Zheng, Y. Weng, Y. Liu, P. Gao, N. Tai, 2022, **“Adaptive Distance Protection Based on the Analytical Model of Additional Impedance for Inverter-Interfaced Renewable Power Plants During Asymmetrical Faults”** | IEEE TPWRD 37(5), DOI **10.1109/TPWRD.2021.3138128**  | IIRPP 送出线路，复合序网；考虑负序无源/注入、弱馈、故障电阻 | 推导附加阻抗模型并实时估计远端等值；明确说明 IBR 限流、受控相位和序特性使传统单端测距/距离保护失准。 | 对您建立“可辨识性裕度”和 \(Z_{\rm app}\) 机理很重要，但其优化变量不是接入位置。 |
| N. George, O. D. Naidu, A. K. Pradhan, 2023, **“Distance Protection for Lines Connecting Converter Interfaced Renewable Power Plants: Adaptive to Grid-End Structural Changes”** | IEEE TPWRD 38(3), DOI **10.1109/TPWRD.2022.3231403**  | IEEE 39-bus 验证 + 现场数据；通过本地量估计 local/remote equivalent source impedance | 将系统非均匀性和远端等值阻抗作为测量阻抗误差的重要变量，并针对 grid-end structural changes 自适应。 | **很接近您的“电气位置/源阻抗”问题**，但论文研究结构变化下保护适应，不是比较替换 Bus 30–38 哪一个最坏。 |
| M. M. Mobashsher et al., 2024, **“A new fault location scheme based on local measurements for transmission lines connected to inverter-based resources”** | EPSR 228, 110079, DOI **10.1016/j.epsr.2023.110079**  | 修改 IEEE 39-bus；搜索结果明确给出 **300 MVA IBR 替换 Bus 33 同步机**，PSCAD/EMTDC。 | 从序阻抗角度解释传统单端阻抗故障定位为什么在 IBR 下出错，并用负序/零序电流构造单端方法。 | **非常有价值的 39 节点布点实例**。但 Bus 33 的选择在可访问内容中未见“由保护敏感度排序得到”的作者明示，因此不能反推为“最危险节点”。 |
| S. Koloushani, S. Taher, 2024, **“Enhancing distance protection in transmission grids with high penetration of renewable energy sources through cooperative protection”** | IET GTD 18(21), DOI **10.1049/gtd2.13295**  | 标准与修改 IEEE 39-bus；文中比较 36% IBR penetration，并展示 line 14–04 的 Zone 2 在修改系统中漏检。 | 证明高 RES 条件下远后备 Zone 2/3 的覆盖可以退化，并用协同保护补救。 | 直接支持“远后备比 Zone 1 更应关注全网助增/弱馈变化”；但可访问内容没有证据显示其新能源节点是由保护风险排序得到。 |
| H. Johansson, Q. Xing, N. Taylor, X. Wang, 2025, **“Impacts of grid-forming inverters on distance protection”** | IET GTD 19, e13354, DOI **10.1049/gtd2.13354**  | 单线路—无限大系统；同一发送端 SG 依次换成两种 GFM，控制变量很干净 | 比较饱和限流与虚拟阻抗限流；同一位置、同一故障集下，GFM 控制方式本身即可改变距离保护失效模式。 | **策略 D 的强先例**：同位置 SG→GFM、控制器替换，而非换网点；但没有空间 OOD。 |
| H. Johansson et al., 2026, **“Analysis and Enhancement of Incremental-Quantity-Based Distance Protection With Grid-Forming Inverters”** | IEEE TPWRD，DOI **10.1109/TPWRD.2026.3751288**；arXiv 2604.10129  | 发送端 GFM，解析 \(\Delta V,\Delta I\)；两种限流策略 | 明确建立 GFM 内部电势变化、源阻抗变化与 relay-measured incremental quantities 的解析联系，说明非线性 FRT 会破坏纯故障网络线性叠加假设。 | 对您“有限时间单端可辨识性”最有启发，但仍是固定位置，不做网络节点排序。用户 File Library 中存在该论文 PDF 原文。 |
| M. Wu et al., 2026, **“Coordinated Control and Protection Strategy for Transmission Lines Connected to Grid-Forming Inverter-Based Resources”** | IEEE TPWRD，DOI **10.1109/TPWRD.2026.3693789**，accepted author version | 修改 IEEE 9-bus，GFM 置于 Bus 5；同一系统还做多 IBR/GFL 组合；利用复合序网推导附加阻抗与故障电流相位关系 | 直接证明虚拟阻抗/正负序控制可改变附加阻抗的实虚部，从而把 \(Z_{\rm app}\) 推入或推出距离保护区。用户 File Library 有接受稿全文及 DOI。 | 对 GFM 的“控制器身份互换/限流消融”非常有用，但 Bus 5 仍不是由全网保护敏感度排序选出。 |
| Y. Zhang et al. / DG placement 类文献的代表：**“Relay Protection Coordination Integrated Optimal Placement and Sizing of Distributed Generation Sources in Distribution Networks”** | IEEE TSG 7(1), DOI **10.1109/TSG.2015.2420667**  | 配电网三馈线与 33 节点；把 DG 位置和容量作为优化变量 | 显式根据 DG 位置、容量对短路电流方向/幅值及继电保护协调的影响，优化 DG 选址和容量。 | **必须承认的反例**：保护约束选址并非空白；但对象是配电网、过流协调与传统 DG，不等价于输电网 GFL/GFM 的距离/远后备可辨识性。 |
| F. Li et al., 2024, **“Relay protection sensitivity integrated optimal placement and capacity of inverter interfaced distributed generators in distribution networks”** | Heliyon 10(8), DOI **10.1016/j.heliyon.2024.e29138**  | 配电网 IIDG 选址/定容 | 把继电保护灵敏度直接纳入 IIDG 位置与容量优化。 | 进一步削弱“保护导向 IBR 选址完全没人做”的表述；但仍是配电网，且指标不同。 |
| C. Yang, L. Huang, H. Xin, P. Ju, 2021, **“Placing Grid-Forming Converters to Enhance Small Signal Stability of PLL-Integrated Power Systems”** | IEEE TPWRS；该文在相关 GFM 保护论文参考文献中明确列为小信号稳定布点工作。 | GFM placement | 目标是 PLL/小信号稳定，而非保护 | **明确排除**：不能拿来证明“保护最敏感布点”已有系统研究。 |

中文检索也印证了相同格局：近年的国内工作大量集中在新能源送出线路的时域距离、附加阻抗、负序/零序、控制—保护协同以及 GFM/GFL 故障特性，但本次检索没有命中“输电网候选母线全网排序 + 保护可辨识性目标”的直接论文。例如 2026 年《电力自动化设备》的“适用于不同类型新能源接入的相间距离保护整定新方法”关注不同新能源类型对整定的影响；2026 年“新能源并网线路阻抗补偿时域距离保护方法”关注接地故障与过渡电阻；2026 年分布式光伏距离保护工作则是配电网场景。

因此，关于您特别提出的 **\(Z_{\rm bus}\)、故障电流灵敏度、助增矩阵、故障可观性排序 IBR 接入位置**，结论要分层写：配电网中确实存在利用 DG 位置对短路电流、继电保护灵敏度和协调约束进行优化的先驱，甚至近年的规划模型直接用 \(Z_{\rm bus}\)-based transfer factor 计算不同 DG 位置的短路电流影响。 另有 PMU 配置文献直接以 fault observability 为目标做节点选择，但那是“测量装置放哪里”，不是“IBR 放哪里”。 **在输电网 GFL/GFM + 距离/远后备 + 单端故障—过负荷可辨识性这一交叉点，本次未检索到把这些工具系统化为 IBR 接入节点保护风险排名的直接匹配论文。**

关于用户要求的 Google Drive 核查：本会话当前没有 Google Drive connector 或可浏览 `research` 文件夹的工具，因此**无法声称已经检索该 Drive 文件夹，也不能把未命中说成“Drive 中不存在”**。我能够实际核查的是 ChatGPT File Library；其中已确认存在 **“Analysis and Enhancement of Incremental-Quantity-Based Distance Protection With Grid-Forming Inverters”** 的 PDF 原文，以及 **“Coordinated Control and Protection Strategy for Transmission Lines Connected to Grid-Forming Inverter-Based Resources”** 的 IEEE 接受稿全文。  其余表中论文不能据此标记为“Drive 未找到”，只能标为“本次无法核查 Google Drive”。

## 第二部分：物理机理——新能源放哪里最影响故障与保护

### 背侧强源替换：主要改变“本端故障源模型”和 \((\Delta V,\Delta I)\) 的生成机制

设保护安装端为 \(S\)，被保护线路到故障点的正序阻抗为 \(mZ_L\)，背侧源等值为 \(E_s,Z_s\)。同步机条件下，在基波近似、故障后短时间源参数可视作线性的前提下，本端故障增量主要由固定 \(Z_s+mZ_L\) 决定；而 GFL/GFM 在触发 LVRT、限流或虚拟阻抗后，本质上会出现时变内电势 \(E_s+\Delta E_s(t)\) 和/或时变源阻抗 \(Z_s+\Delta Z_s(t)\)。Johansson 等 2026 年的解析模型正是把这种变化显式写入 relay-measured incremental voltage/current；因此，**将背侧强同步机直接替换为 IBR，是对单端增量量和“纯故障网络”假设最直接的打击**。

对常规距离保护，可写成一个便于理解的简化关系
\[
Z_{\rm app}\approx mZ_L+
R_f\frac{I_f}{I_S},
\]
而 \(I_f=I_S+I_{\rm infeed}\)。因此
\[
Z_{\rm app}\approx mZ_L+
R_f\left(1+\frac{I_{\rm infeed}}{I_S}\right).
\]
这不是某一特定继电器的完整公式，而是用于说明 infeed 与过渡电阻耦合的经典结构。Hooshyar 等和后续 Chao/Wu 的工作均表明，IBR 受控电流的相角会使附加项不再只是“纯电阻偏移”，而变成带显著虚部的复附加阻抗，从而产生欠伸或超越。

所以如果您的观测量是保护端单端 \((\Delta\dot V_1,\Delta\dot I_1)\)，**背侧强源替换最容易显著改变幅值、相角、初始斜率和限流触发后的轨迹**。这一位置也最适合测试“原本 100% 易判、强同步支撑被替换后算法是否被击穿”，因为它改变的是测点看到的源本体，而不是仅通过远端网络传递影响。Chowdhury/Fischer、Fang 等的工作都说明邻近 IBR 的距离、负序方向和故障类型识别风险可以非常直接。

但必须加一个条件：**这并不意味着背侧强源永远是“全网最危险节点”**。若算法的主要弱点来自远后备 Zone 2/3 的 infeed 畸变，而不是本端弱馈，那么中间助增枢纽可能比源端替换更危险。

### 中间助增枢纽替换：主要改变 \(K_b\) 和远后备“故障距离映射”

若保护 \(S\) 需要远后备相邻线路，且故障点前存在中间母线 \(T\) 注入故障电流，定义一个概念性助增系数
\[
K_b = \frac{I_S+I_T+\cdots}{I_S}
=1+\frac{I_{\rm infeed}}{I_S}.
\]
当同步机 \(T\) 被限流 IBR 替换时，影响可能不是简单的“总短路电流下降”，而是 \(\frac{I_{\rm infeed}}{I_S}\) 的**幅值和相角同时变化**。特别是在故障电阻存在时，\(Z_{\rm app}\) 的附加项与这个比值直接耦合；对于 phase loop / ground loop，还要进一步乘入序分量网络和零序补偿。Hooshyar Part I/II 对 remote/intermediate infeed 的分析正是这一类机理的早期强证据。

因此，**如果研究目标是远后备而不是主保护，中间助增母线往往比“最靠近继电器的新能源”更值得重点筛选**。IET 的 IEEE 39-bus 协同保护研究已经展示：标准 39 节点中原本 Zone 2 能够检测的 line 14–04 故障，在 36% RES 修改系统中可以漏检。 它没有证明“哪一个母线最坏”，但证明了远后备区域确实存在“系统整体 IBR 化以后映射关系崩塌”的现象。

对您的问题而言，中间助增点的正确敏感度指标不应只有 \(\partial I_f/\partial S_{\rm IBR}\)，还应该包含保护端归一化：
\[
S^{K}_{j,f,r}=
\left|
\frac{\partial}{\partial \alpha_j}
\left(\frac{I_{\rm infeed}}{I_S}\right)
\right|,
\]
其中 \(\alpha_j\) 是候选母线 \(j\) 的 IBR 替代比例，\(f\) 是故障位置，\(r\) 是保护测点。**这比“哪个母线使总短路电流下降最多”更贴近远后备保护。** 该式是针对您课题的建议定义，不是上述论文已有指标。

### 远端弱母线替换：全网短路电流可能变化明显，但单端保护影响可能反而较小

如果某候选 IBR 母线与保护测点—故障回路之间的传递阻抗较大，即它对故障点电流的贡献要经过较长或高阻抗网络路径，那么即使局部 SCR 很低、该母线本身“很弱”，它对特定继电器的 \(\Delta I_S\) 或 \(Z_{\rm app}\) 影响也可能小于一个 SCR 更高但位于关键 infeed 路径上的枢纽。换言之，**“弱母线”与“对这个保护最敏感的母线”不是同义词**。

在线性、基频、未触发限流的近似下，可以用 \(Z_{\rm bus}\) 做第一轮筛选。故障点 \(f\) 的三相金属性故障近似满足
\[
I_f \simeq \frac{V_f^0}{Z_{ff}},
\]
而某源节点 \(j\) 的等值源参数变化会通过 \(Z_{fj}\)、\(Z_{rj}\) 等转移阻抗影响故障点及继电器测点。于是可以构造保护导向耦合指标，例如
\[
C_{j\rightarrow(r,f)}=
\frac{|Z_{rj}-Z_{fj}|}{|Z_{jj}|}
\quad\text{或}\quad
\left|\frac{\partial I_r}{\partial Y_j}\right|.
\]
这类 \(Z_{\rm bus}\) 灵敏度适合 **screening**，但不能直接作为最终 GFL/GFM 排序，因为 GFL/GFM 在故障后限流、PLL/FRT、虚拟阻抗、序优先级切换后不再是固定线性导纳。现有配电网 DG 规划已有用 \(Z_{\rm bus}\) 转移因子计算位置对短路电流的影响，但那是规划级稳态/短路近似，并不能直接外推到 EMT 保护时间窗。

因此您的最终排名应该是两级：**基频线性网络指标做候选点压缩，EMT/时域保护可辨识性做最终排序**。这也是避免审稿人质疑“拿静态 \(Z_{\rm bus}\) 解释 2–10 ms 高频/限流非线性”的关键。

### GFL 与 GFM 最致命位置是否相同：不一定，而且不应预先假定相同

GFL 通常表现为受 PLL 和电流环约束的受控电流源；GFM 在未触发限流时更接近电压源，但进入限流后，其等效特性高度依赖限流器。Johansson 等 2025 年在**完全相同的线路、故障和位置**下，仅改变 GFM 限流方式，就观察到显著不同的表观阻抗和距离保护行为；一类采用幅值饱和，另一类采用虚拟阻抗。 2026 年的增量量论文进一步指出，不同 GFM 限流器可以等效为不同的时变内电势或源阻抗变化，其对 \(\Delta V,\Delta I\) 的影响也不同。

这意味着“GFL 最危险节点”和“GFM 最危险节点”没有理论理由必须相同。一个靠近保护端的 GFL，因强限流和负序抑制，可能最严重地削弱启动量、方向量和增量电流；一个中间枢纽 GFM，若虚拟阻抗在故障阶段显著改变相角，则可能对 \(K_b\) 和远后备 \(Z_{\rm app}\) 的附加虚部更敏感。Liang 等的工作还说明负序方向风险取决于 IBR 与被保护线路的拓扑类型，因而“最坏位置”本身就是序网络和控制策略的联合函数。

零序尤其不能用一个统一结论覆盖。零序通道取决于升压变压器接线、中性点接地、接地变压器和 IBR 本身是否能向 PCC 提供零序电流；实际 25-bus IBR 继电器实验明确发现，ground protection 会因 grounding transformer 是否存在而改变。 因此您的单相接地故障排序必须把接地拓扑作为独立因子，不能把“GFL 不提供零序”写成无条件命题。

高频/次暂态同样必须另建模型。工频 \(Z_{\rm bus}\) 和 \(Z_{\rm app}\) 只能解释基波相量阶段；高频故障分量还受到 LCL/滤波器、线路频变模型、控制采样延时和限流切换影响。现有文献确有针对 IBR 的高频故障分量距离保护，但其存在本身恰好说明“工频等值阻抗”和“高频传播特性”是两个层次。

## 第三部分：实验设计裁定与 IEEE 39 节点布点矩阵

### 四种策略的审稿说服力

从 TPWRD/TSG 审稿角度看，**A 和 B 都能做，但都不应单独承担“布点具有物理代表性”的论证；C + D 应作为主骨架，A/B 作为对照子集。**

策略 A“原 100% 易判区域做退化冲击”非常适合回答因果问题：**“IBR 本身能否把一个原本无争议的工况击穿？”** 它的优点是 baseline 清楚，若正确率从 100% 明显下降，审稿人很难把下降归因于原算法本来就差。Johansson 的 SG→GFM 同位置替换范式就是这种控制变量思路的保护版先例。 其弱点是不能证明全网最坏，也不能证明方法在已有边界薄弱区可靠。

策略 B“最劣边界叠加”能回答 robustness / stress test，但如果节点是根据**测试集错误率**直接挑出来，再在同一数据上报告新能源效果，会有“挑最坏样本”的选择偏差。应先用同步机 baseline 的独立 calibration set 定义脆弱区域，再冻结选点规则。

策略 C 是最能堵住“为什么选这个 Bus？”质疑的方案。应先定义**与保护目标相关的物理敏感度**，而不是只用 SCR。推荐至少三类：
\[
S^{\rm SC}_{j}=\max_f\left|\frac{\partial I_f}{\partial \alpha_j}\right|,
\]
\[
S^{K}_{j}=\max_{f,r}\left|
\frac{\partial K_{b,r,f}}{\partial \alpha_j}
\right|,
\]
\[
S^{Z}_{j}=\max_{f,r}
\left|
\frac{\partial Z_{{\rm app},r,f}}{\partial \alpha_j}
\right|.
\]
对于您的核心任务，还应加入真正的**可辨识性敏感度**，否则论文仍会落回“距离保护适应性”。

策略 D 的价值最高，因为它把四个容易混淆的因素拆开：**位置、容量比例、控制类型、潮流/运行点**。现有高水平文献已经大量做“同位置 SG 与 IBR/GFM 互换”或“同一系统结构变化”验证，但本次检索没有发现把“同母线 SG/IBR 连续比例 + GFL/GFM 身份互换 + 未见位置 OOD”同时做完整的保护研究。Johansson 的固定位置 SG/GFM 替换、George 的 grid-end structural changes、Mobashsher 的 39-bus Bus 33 替换分别覆盖了 D 的一部分。

### IEEE 39 节点的正确“发电机端—高压网母线”对应

MATPOWER case39 的发电机位于 Bus 30–39；其支路数据表明 Bus 30–38 分别通过升压变与 345-kV 网络的 Bus 2、6、10、19、20、22、23、25、29 相连，而 Bus 39 通过线路接 Bus 1 和 Bus 9，并在原数据说明中代表与 Eastern Interconnection 的外部联络。

因此在论文中建议明确写成：

| 发电机端低压/机端 Bus | 对应主网高压接入点 | 实验处理 |
|---:|---:|---|
| B30 | B2 | 可替换/并联 SG–GFL–GFM |
| B31 | B6 | 可替换/并联 |
| B32 | B10 | 可替换/并联 |
| B33 | B19 | 可替换/并联；已有 EPSR 39-bus 论文采用 B33 替 SG 的先例，但不能据此称其“最敏感”。 |
| B34 | B20 | 可替换/并联 |
| B35 | B22 | 可替换/并联 |
| B36 | B23 | 可替换/并联 |
| B37 | B25 | 可替换/并联 |
| B38 | B29 | 可替换/并联 |
| B39 | 外部大网等值，经 B1/B9 接入 | **建议固定，不参与新能源替换**；这与您将 B39 保留为外部大网等值的研究设定一致，也有 case39 数据结构依据。 |

关键写法是：**“candidate buses are defined a priori by all nine internal generation interfaces; the final sensitive buses are not assumed from topology labels but ranked from the proposed protection-oriented metrics.”** 不要在没有实际 \(Z_{\rm bus}\)、继电器位置、故障集和 IBR 参数的情况下提前宣布 B19、B22、B29 哪个“最差”。

### 推荐的 IEEE 39 节点实验矩阵

建议把实验组织成四个层级，而不是只做三四个“代表节点”。

第一层是**全候选母线 screening**。对 B30–B38 九个发电机单元，逐一做小扰动替代，例如 \(\alpha=10\%\) 或 20%，保持其高压接入点不变，计算三类物理指标：全网故障电流灵敏度、目标远后备 \(K_b\) 灵敏度、单端特征可辨识性灵敏度。排序得到 Top-K、Middle-K、Bottom-K。这里可以先用基频正序/序网和 \(Z_{\rm bus}\) 做快速计算，再用 EMT 复核前若干候选。

第二层是**A/B/C 三类位置对照**。至少保留四类位置：A 类取 baseline 下 100% 正确且强源支撑明显的 1–2 点；B 类取 baseline 可辨识性最小/误差最高的 1–2 点；C 类取物理敏感度 Top-2；再加一个低敏感度 Bottom-1 作为 negative control。A/B/C 如果重合，应保留重合事实，而不是强行选不同点，这反而能证明“算法最差区与物理敏感区是否一致”。

第三层是**同位置比例与控制器身份解耦**。每个代表位置做
\[
\alpha_{\rm IBR}=\{0,25,50,75,100\%\},
\]
其中 SG 与 IBR 在同一高压接入点并联，容量基准和变压器保持一致。每个 \(\alpha\) 下分别做 GFL 和 GFM；GFM 至少两种限流：幅值/圆形限流与虚拟阻抗限流；不对称故障下再对正/负序优先级做消融。Johansson 等已证明仅改变 GFM 限流器就会显著改变距离保护表现，因此控制器不能只用一个默认模型。

第四层是**位置 OOD**。训练/调参阶段只允许出现一部分 IBR 接入点，例如 5–6 个；测试阶段保留 2–3 个完全未见位置。更严格的做法是 leave-one-location-out 或 leave-one-corridor-out。事件划分必须在“位置 × 故障事件”层面分组，不能把同一故障的相邻时间窗随机拆进 train/test，否则时序模型很容易数据泄漏。

### “保持总容量与潮流不变”哪些可以严格做，哪些不能

可以严格固定的是：系统基准容量、IBR/SG 铭牌总 MVA、目标发电单元的 pre-fault \(P\)、测试母线电压设定值、负荷/FIDVR 参数、故障类型/位置/电阻、保护定值、采样率与分析窗。在潮流层面，可以通过重新调度或在 SG/IBR 混合单元内分配 \(P,Q\) 来让选定的**关键走廊潮流与目标 PCC 的 \(P,Q,V\)** 尽可能一致。

但“总容量、所有母线 P/Q、电压、所有线路潮流、各发电机无功储备和短路强度”不可能在替换 SG→IBR 后同时严格相同，因为替换改变了发电机内部电抗、无功极限、短路模型和故障控制。应在论文中明确分成两种工况：**matched pre-fault operating point** 和 **native re-dispatch operating point**。前者用来做因果解耦，后者用来检验工程真实性。

同样，不能靠把 GFL 和 GFM 的故障电流波形“人为调成一样”来宣称公平，因为这会抹掉控制机制本身。公平应定义为相同 MVA、相同 pre-fault P/Q、相同允许最大电流和相同网规约束，然后让各自控制器自然响应。

### 建议定义的“单端故障—过负荷可辨识性裕度”

为了真正形成区别于已有距离保护工作的贡献，建议把您的核心量定义成**有限时间可辨识性裕度**。设观测窗口 \(T\)，单端特征轨迹为
\[
\mathbf y_T=
[\Delta V_1,\Delta I_1,
\Delta V_2,\Delta I_2,
\Delta V_0,\Delta I_0,\ldots]_{0:T}.
\]
令故障条件集合的可达集为 \(\mathcal F_j(T)\)，过负荷/FIDVR/堵转等非故障集合为 \(\mathcal L_j(T)\)，则可定义
\[
M_j(T)=
\min_{\mathbf f\in\mathcal F_j(T),\,
      \mathbf l\in\mathcal L_j(T)}
d_W(\mathbf f,\mathbf l),
\]
其中 \(d_W\) 是经噪声协方差白化后的距离：
\[
d_W(\mathbf a,\mathbf b)=
\sqrt{
(\mathbf a-\mathbf b)^T
\Sigma^{-1}
(\mathbf a-\mathbf b)
}.
\]
\(M_j(T)\) 越小，说明 IBR 位于 \(j\) 时故障与过负荷两类可行集越接近，有限时间内越难区分。进一步定义
\[
S_j^{\rm ident}=
-\frac{\partial M_j(T)}{\partial \alpha_j},
\]
即可得到真正针对您问题的“**保护可辨识性最劣布点排序**”。

若模型是深度网络，也不要只用分类准确率代替 \(M_j\)。最好同时给物理空间的可行集距离、分类器 margin、AUROC/false-trip/miss-trip，并在 SNR、参数漂移、故障电阻、FIDVR 电机比例和控制器不确定性上给置信区间。这样即使 AI 模型变化，物理结论仍成立。

推荐的主要消融包括：固定位置只换 SG/GFL/GFM；固定控制器只换位置；固定位置和类型只改 \(\alpha\)；固定 \(\alpha\) 只改 GFM 限流器；去掉负序/零序特征；去掉 FIDVR；只用基频相量 vs 加入 2–10 ms EMT/高频窗；以及随机位置 split vs location-OOD split。这样可以直接回答“性能退化究竟来自潮流、短路容量、位置，还是控制器”。

## 第四部分：Research Gap 裁定与避坑红线

### 已经较饱和、不能单独作为创新点的方向

“IBR 故障电流幅值有限、相位受控，导致传统距离保护欠伸/超越”已经非常成熟。从 2015 年 Hooshyar 两篇 TPWRD，到 Fang、Chao、George，再到 2025–2026 年 GFM 距离保护/限流研究，这一因果链已被解析、EMT、RTDS、现场或硬件回放多次验证。 因此“在 IEEE 39 某一个固定母线接入 30%/50% 新能源后距离保护欠伸”不足以构成强创新。

“GFL 缺少/抑制负序导致负序方向或选相失效”也已有直接 TPWRD 文献，且已有通过负序电流控制补救的方案。 “GFM 的虚拟阻抗/限流器会影响距离保护”在 2025–2026 年也已进入快速成熟阶段。

“DG 位置会改变短路电流和保护协调，因此应做保护约束选址”本身同样不能声称首创，因为 TSG 2016 等配电网工作已经把位置、容量、短路电流和继电保护协调联立优化，2024 年还有 IIDG 保护灵敏度约束选址。

### 缝隙一：以“保护可辨识性/故障—过负荷可行集裕度”为目标的空间最劣布点理论

**裁定：真实缝隙，证据强度中高，但应避免“完全没人做”或“几乎全部选址文献只研究稳定性”的绝对表述。**

支持它的证据有两层。第一，输电保护主流文献的研究变量通常是：IBR 端 vs grid 端、弱馈、remote/intermediate infeed、控制策略、负序/零序行为、故障电阻和线路结构；它们证明了空间关系很重要，但没有把“候选 IBR 节点”当作需要全网优化/排序的变量。 第二，已经存在“保护约束 DG 选址”反例，但基本属于配电网短路电流/过流协调；这说明您不能声称“保护导向选址尚不存在”，却可以更精确地说：**“尚缺乏针对输电网限流 GFL/GFM，以远后备表观阻抗、助增失真或有限时间单端事件可辨识性为目标的空间风险排序框架。”** 

本次检索尤其未找到把“fault vs overload/FIDVR 可行集之间的最小距离”作为 IBR placement objective 的直接论文。这里是您最有潜力的理论创新点，但建议把“首创”换成“to the authors’ knowledge, within the reviewed transmission-protection literature…”并在投稿前再做一次 IEEE Xplore/Scopus/WoS 系统检索。

如果您能证明
\[
j^\star=\arg\min_j M_j(T)
\]
与传统最弱 SCR 节点、最大短路电流下降节点、最大 \(K_b\) 变化节点并不总一致，这个结果会比“某个 Bus 最差”强很多，因为它直接说明**保护可辨识性不是稳定性/SCR 指标的简单替代物**。

### 缝隙二：保持运行点、同母线比例替换、GFL/GFM 身份互换、空间 OOD 的系统解耦

**裁定：真实缝隙，证据强度高于缝隙一的“全网理论排序”，但仍不宜写成“此前没有任何控制变量研究”。**

已有研究确实做过其中单项：Johansson 2025 在同一发送端把 SG 换为不同 GFM，并保持同一故障集比较；Mobashsher 在 IEEE 39-bus 用 300 MVA IBR 替换 Bus 33 同步机；George 在 IEEE 39 上测试 grid-end structural changes；2026 年 GFM 工作还比较了不同限流器。

但本次检索**未找到**把以下四件事组合成一个保护实验协议的论文：同一 PCC 的 SG–IBR 连续比例替代；同一位置 GFL/GFM 身份互换；保持 pre-fault P/Q/V 和关键潮流尽量匹配；最后再用完全未见的空间位置做 OOD。尤其对于 AI/数据驱动故障—过负荷归因，位置 OOD 是必要的，因为随机按时间窗分 train/test 极易高估空间泛化。

因此最适合 TPWRD/TSG 的创新表述不是“我们首次发现 IBR 会让保护变差”，而应类似：

> 本文提出一种 **protection-oriented spatial stress-testing framework**，将 IBR 接入位置、替代比例与控制范式解耦，并以有限时间单端故障—非故障可辨识性裕度而非仅 SCR/短路电流作为排序目标；通过 location-held-out 测试检验保护/归因算法的空间外推能力。

这比单纯策略 A 或 B 更有审稿说服力，因为 A 回答因果退化、B 回答最坏压力、C 给出物理选择依据、D 排除混杂因素并测试泛化。四者应当组合，而不是互斥。

### 建议的最终论文主线与红线

最稳妥的论文主线是：先用 \(Z_{\rm bus}\)/序网/故障电流与 \(K_b\) 导数构造**低成本位置敏感度先验**；然后定义有限时间单端可辨识性裕度 \(M_j(T)\)；再证明传统 SCR/短路强度排名与保护可辨识性排名可能不一致；最后在 IEEE 39 的 B30–B38 全候选集合上，以 SG/GFL/GFM、0–100% 比例、FIDVR 与故障参数、位置 OOD 做系统验证。这样“位置”不是人为挑案例，而是一个被明确定义、排序和外推检验的科学变量。

需要避免的红线有：不能把 B30–B38 直接说成 345-kV 主网接入点，应区分机端/发电机母线和 B2/B6/B10/B19/B20/B22/B23/B25/B29 的高压网络侧连接。 不能在没有实际保护线、故障集和 IBR 参数时宣称某个具体 Bus 是“最差”；不能用 SCR 单一指标代替保护灵敏度；不能把基频 \(Z_{\rm bus}\) 推论直接扩展到高频 EMT；不能把 GFL 和 GFM 统一成固定故障电流源；不能忽略接地变压器/零序通道；不能把“保护约束 DG 选址”说成从未有人研究；不能把随机时间窗 train/test 当作空间泛化；也不能声称 Google Drive `research` 文件夹已核查，因为当前工具没有该 Drive 的访问能力。

综合裁定是：**您真正值得做的不是“新能源接入位置会不会影响保护”，而是“保护风险是否可以被定义为一个位置相关、控制器相关、有限时间可辨识性相关的可计算函数，并能否由低阶网络灵敏度预测其最劣空间位置”。** 现有文献已经充分建立了 IBR 故障特性、弱馈、remote/intermediate infeed、序分量和 GFM 限流对保护的影响，却尚未在本次检索中形成您所描述的“输电网全候选位置—保护可辨识性—最劣排名—空间 OOD”闭环；这正是比“固定母线新能源导致欠伸”更有价值、也更能与现有 TPWRD 文献拉开距离的 Research Gap。