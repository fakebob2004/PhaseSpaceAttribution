受控电网先验下的单端突变反事实反演：历史查新与跨领域方法论研究
检索基准日：2026 年 12 月 7 日｜研究对象：同步机主导高压环网、单端 V/I 录波、短双向窗、受控运行方式先验、距离远后备保护0. 学术撞车度总裁定表
首先给出一个重要的查新发现：你所构造的健康事件字典，在电网拓扑辨识领域已经存在非常接近的先驱，尤其是 Ponce 与 Bindel 的 FLiER（2017）。但将健康事件字典与有物理弧阻约束的短路反演字典置于同一个严格单端观测空间内竞争，并服务于远后备保护，仍然存在值得深入验证的创新空间。
因此，论文的原创性不能主要建立在 Woodbury 矩阵更新、故障增量网络、物理指纹匹配或者神经网络融合本身上。
以下分级针对的是方法或任务的实质重合程度，而不是术语是否相同。③必须有足够证据才可使用，不能将暂未检索到论文直接等同于学术空白。
研究脉络
撞车度
已有技术及潜在创新边界
A1. 故障分量与单端模型识别
① 直接先驱
增量网络、单端故障参数反演均已成熟；全网跨事件竞争仍需查新
A2. Woodbury 拓扑事件字典
① 直接先驱
FLiER 已覆盖切线、切机、切负荷指纹匹配
A3. 远后备躲事故过负荷
① 直接先驱
电压平面、正序功率、自适应负荷侵入区域均有先例
A4. 单端不可辨识等价类
② 创新缝隙
一般可辨识性理论成熟；针对受控电网跨事件集合的严格边界值得研究
B1. 鲁棒控制与集合成员估计
① 直接方法先驱
模型证伪、集合分离与不确定性传播
B2. 结构健康监测 SHM
② 创新缝隙
刚度扰动反演与环境因素补偿可迁移
B3. 地震学
② 创新缝隙
格林函数库、震源机制反演可迁移
B4. 雷达与声呐
① 直接方法先驱
GLRT、匹配子空间检测、有色背景白化
B5. 压缩感知
① 直接方法先驱
物理字典、字典失配、稀疏反演、算法展开
B6. NILM
② 创新缝隙
单点聚合观测、开关指纹、状态机纠错
B7. EIT 与医学逆成像
① 直接方法先驱
边界反演、学习正则化、显式算子迭代
① 不可将该方法组件宣称首创；② 组件成熟但研究条件或组合存在潜在创新；③ 已证实的学术空白——目前没有足够证据对任何一整条脉络作此判定。
你的 IEEE 39 节点基线结果暂按你提供的实验数据处理，不将其表述为已经独立复核的现场录波结果。
零训练 Test F10.991
32 kHz EMT，68 个端口
AUROC0.997
工频增量物理字典
N−1 F10.969
近区严格零误判端口38 / 58
约 65.5% 的近区端口
这些数据意味着后续神经网络研究的出发点应该是：识别物理字典在哪些信息维度上失去可辨识性，并只在这些维度上引入新的观测信息或者学习型修正，而不是重新训练一个全功能故障分类器。
板块 A：电力系统与继电保护历史溯源
A0. 最接近你当前方案的五项研究
这五项研究建议作为第一轮逐篇精读、复现和对照实验的对象。它们分别占据了你当前方案的不同组成部分。
01
Ponce & Bindel，2017 — FLiER: Practical Topology Update Detection Using Sparse PMUs
IEEE Transactions on Power Systems, 32, 4222–4232健康事件字典的直接竞争者
根据已知电网模型与稀疏相量观测，构造切线、切机、切负荷等事件的预测响应，并根据实际突变响应筛选事件假说。
[DOI 原文](https://doi.org/10.1109/TPWRS.2017.2662002?utm_source=chatgpt.com) · [开放预印本](https://arxiv.org/abs/1409.6644?utm_source=chatgpt.com)
cs.cornell.edu+1
02
Pereira & Zanetta Jr.，2007 — An optimisation approach for fault location in transmission lines using one terminal data
International Journal of Electrical Power & Energy Systems, 29, 290–296全网 Zbus + 单端故障反演的直接竞争者
使用全网正序、零序节点阻抗信息构造线路两端等值，再基于单端电压电流优化故障位置。
[DOI 原文](https://doi.org/10.1016/j.ijepes.2006.01.008?utm_source=chatgpt.com)
sciencedirect.com+1
03
Barman & Biman Kumar Saha Roy，2018
IET Generation, Transmission & Distribution, 12, 1941–1950少量乃至单 PMU 全网故障定位的直接竞争者
利用转移阻抗和线性最小二乘开展全网故障定位，并讨论特定网架条件下单 PMU 的适用性。必须进一步核查其单 PMU 实际包含的电流通道数量。
[DOI 原文](https://doi.org/10.1049/iet-gtd.2017.1067?utm_source=chatgpt.com)
ietresearch.onlinelibrary.wiley.com+1
04
Ananthan, Bastos & Santoso，2021 — Novel system model-based fault location approach using dynamic search technique
IET Generation, Transmission & Distribution全网故障假说匹配的直接竞争者
将模型预测的候选故障场景与实际测量进行比较，并讨论不同位置具有相同等值阻抗时的多解问题。
[DOI 原文](https://doi.org/10.1049/gtd2.12109?utm_source=chatgpt.com)
ietresearch.onlinelibrary.wiley.com+1
05
董新洲、曹润彬、施慎行等 — 站域距离保护 III 段的事故过负荷闭锁方法
2014 年申请，2018 年授权，CN104578006B保护应用目标的直接竞争者
不仅提出站域事故过负荷判别，还在背景技术中明确讨论了广域潮流推算与实际测量比较、预想事故集合枚举等既有方法。
[专利原文](https://patents.google.com/patent/CN104578006B/zh?utm_source=chatgpt.com)
patents.google.com
Google Drive Research 中已有对应专利 PDF
最危险的撞车不是其中任意一篇单独覆盖你的全部方案，而是审稿人可能认为：FLiER 的健康事件预测 + 既有单端全网故障定位 + 常规最小残差判决，已经足以自然推出你的方法。
因此，需要证明组合以后产生了此前没有被解决的理论问题，而不仅仅是将两种字典放到同一个分类器里。
A1. 1970s–2000s：增量网络、故障分量与单端模型识别
A1.1 传统故障分量方法已经包含你的核心物理起点
作者、年份
核心贡献
文献
Chamia & Liberman，1978
故障叠加分量保护
[IEEE TPAS](https://doi.org/10.1109/TPAS.1978.354714?utm_source=chatgpt.com)
Vitins，1981
利用增量量的距离保护原理
[IEEE TPAS](https://doi.org/10.1109/TPAS.1981.316873?utm_source=chatgpt.com)
Takagi 等，1982
消除或减弱故障电阻影响的单端故障测距
[IEEE TPAS](https://doi.org/10.1109/TPAS.1982.317615?utm_source=chatgpt.com)
索南加乐、齐军，2005
基于 R–L 模型参数辨识的单端故障测距
[EPSR](https://doi.org/10.1016/j.epsr.2005.03.005?utm_source=chatgpt.com)
Pereira & Zanetta，2007
全网阻抗等值与单端优化故障定位
[IJEPES](https://doi.org/10.1016/j.ijepes.2006.01.008?utm_source=chatgpt.com)
其中早期 Chamia、Vitins 文献本轮主要核到书目信息及后续引用；索南加乐等、Pereira 等核到了论文摘要与方法描述，并未完成全部原文公式逐式核对。
onlinelibrary.wiley.com+3
Takagi 方法的典型出发点是：
\[ V_m=dZ_LI_m+R_fI_f. \]
如果能够利用故障分量电流近似获得故障电流的相位信息，在相应补偿假设成立时，可将电阻项从虚部方程消除：
\[ d\approx \frac{\operatorname{Im}(V_m\Delta I_m^*)} {\operatorname{Im}(Z_LI_m\Delta I_m^*)}. \]
这意味着传统文献早已认识到：
故障前后差分比绝对运行状态更有辨识价值；
过渡电阻可以通过物理约束处理，而非必须直接学习；
单端测量可以在额外网络假设下反推出远端信息。
但 Takagi 方法默认研究对象已经是一个短路故障，主要解决线路测距问题，并不将全网健康切换作为等价竞争假说。
A1.2 索南加乐的模型识别保护与你的关系
2005 年论文 An accurate fault location algorithm for transmission line based on R–L model parameter identification 是值得补入历史综述的文献。
该文同时利用故障网络和纯故障分量网络，将故障距离、过渡电阻及对端电源参数作为未知量，通过时域差分方程求解。
sciencedirect.com
从抽象角度看，其问题是：
\[ \hat{\theta}_F= \arg\min_{\theta_F} \|r_F(x,\theta_F)\|^2, \]
其中
\[ \theta_F=(d,R_f,Z_{\mathrm{remote}},\ldots). \]
你的问题则是：
\[ \hat c= \arg\min_{c\in\{F,H\}} \min_{\theta_c\in\Theta_c} \|r_c(x,\theta_c)\|^2. \]
区别不在于有没有物理方程，而在于未知量中是否包含离散物理模型本身。
前者是在一个已知故障模型内部做参数辨识；后者是在不同事件机制之间进行模型选择。
A1.3 上世纪是否已经有人做过完整的全网短路—健康竞争？
目前未找到经过充分核验的 1970s–2000s 文献，同时满足以下六个条件：
全网基准节点导纳矩阵，而非仅线路两端等值
严格单个输电线路端口的本地电压、电流
显式枚举全网健康切线、切机、切负荷事件
显式构造并联短路及有界过渡电阻假说
统一观测空间内进行竞争残差或集合排除
将竞争结果直接用于距离远后备事故过负荷闭锁
但这并不足以证明历史上不存在类似设计。
特别是 2014 年申请的站域保护专利已经提及广域潮流预测和事故集合枚举这一类既有技术，说明这种思路并非直到最近才出现。
不能未经证据就把其未普及的原因归结为早期算力不足。更可信的待验证解释是：全网模型刷新成本、运行状态不确定性、量测通信依赖、模型失配以及单端不可辨识性共同限制了工程应用。
A2. Woodbury 拓扑事件字典：已经成熟到什么程度？
这是与你当前零训练方法数学重合度最高的一条脉络。
A2.1 将你的健康字典与故障字典统一起来
以下为针对你问题重新推导的统一表达，并非声称某篇论文原样给出了全部公式。
设事件前网络满足：
\[ Y_0v_0=b_0. \]
事件后：
\[ (Y_0+\Delta Y)(v_0+\Delta v) =b_0+\Delta b. \]
得到精确增量关系：
\[ \boxed{ \Delta v=(Y_0+\Delta Y)^{-1} (\Delta b-\Delta Yv_0) } \]
若
\[ \Delta Y=UMV^\top, \]
则 Woodbury 恒等式给出：
\[ (Y_0+UMV^\top)^{-1} =Z_0-Z_0U (M^{-1}+V^\top Z_0U)^{-1} V^\top Z_0. \]
这里已经能够统一描述多种事件。
串联开断主要体现为支路导纳删除；并联短路体现为接地点导纳增加；切机和动态负荷还可能改变注入源。线路 π 型并联支路、内部故障点增广等需要另行计入。
但全网状态并不是你直接拥有的观测。实际测量还要经过端口投影：
\[ y_p=C_p\Delta v. \]
严格来说，当被监测线路自身发生拓扑变化时，还存在量测算子变化项：
\[ \Delta y_p=C_{p,0}\Delta v+ \Delta C_pv_0+\Delta C_p\Delta v. \]
如果只更新 \(Y_{\rm bus}\) 而没有更新电流测量算子，那么对监测线路自身开断等工况可能产生系统性的字典错误。
A2.2 四代电网拓扑辨识方法
2008
Tate & Overbye — Line Outage Detection Using Phasor Angle Measurements
IEEE TPWRS。[DOI](https://doi.org/10.1109/TPWRS.2008.2004826?utm_source=chatgpt.com)
利用直流潮流与部分节点相角变化构造断线候选指纹。解决的是线路退出后的事件定位。
experts.illinois.edu
2012
Zhu & Giannakis — Sparse Overcomplete Representations for Efficient Identification of Power Line Outages
IEEE TPWRS。[DOI](https://doi.org/10.1109/TPWRS.2012.2192142?utm_source=chatgpt.com)
将少量线路退出视为稀疏支撑集恢复，利用超完备字典进行辨识。
experts.umn.edu
2017
Ponce & Bindel — FLiER
IEEE TPWRS。[DOI](https://doi.org/10.1109/TPWRS.2017.2662002?utm_source=chatgpt.com)
从交流电网模型出发，通过候选事件指纹和快速筛选定位拓扑变化，覆盖范围超出单纯切线。
cs.cornell.edu
2018+
全网故障定位与复合事件分类
Barman & Roy 的少 PMU 故障定位，以及 Kundu 等针对多类电网事件的阻抗指标辨识。
[Barman & Roy](https://doi.org/10.1049/iet-gtd.2017.1067?utm_source=chatgpt.com) · [Kundu 等](https://doi.org/10.1049/iet-gtd.2017.1100?utm_source=chatgpt.com)
ietresearch.onlinelibrary.wiley.com+1
A2.3 FLiER 到底与你有多接近？
将 FLiER 的核心数学思想转写到统一记号下，可以表示为：
\[ J_0\Delta x_k\simeq-q_k, \]
\[ s_k=C_pJ_0^{-1}(-q_k). \]
其中 \(J_0\) 是基准交流潮流方程的局部雅可比矩阵，\(q_k\) 代表候选拓扑事件造成的方程扰动。
事件辨识可以抽象为：
\[ \hat k=\arg\min_k \|\Delta y-s_k\|. \]
FLiER 还通过快速筛选减少完整候选事件求解成本。以上是其方法思想的统一转写，而非原文公式编号对应的逐字复述。
对比项
FLiER
你的方案
已知基准网络
是
是
全网候选事件字典
是
是
切线、切机、切负荷
是
是
模型预测与实际残差竞争
是
是
严格一个线路端口
未证实
是
4 实自由度正序增量
非固定
是
连续有界过渡电阻反演
未发现对应机制
是
受控运行点集合
非你的同一约束定义
是
远后备安全性与灵敏性
非其主要目标
是
故障暂态短双向窗
非其主要目标
是
因此，你可以把当前方法理解为：
将拓扑事件辨识中的物理指纹竞争思想，迁移到严格单端观测的继电保护复合假设检验，并引入短路阻抗连续可行域与健康运行方式不确定集合。
这比单纯称为“基于 Woodbury 的新型保护算法”更加准确，也更能抵御查新质疑。
A2.4 一个更近的现代研究：单端正序四未知量反演
Akhavan、Yazdaninejadi、Ghanizadeh Bolandi 在 2026 年 EPSR 发表的单端故障定位研究，已经利用故障前量与正序故障分量建立未知量方程，通过非线性优化估计故障参数和对端等值参数。
[DOI：10.1016/j.epsr.2025.112174](https://doi.org/10.1016/j.epsr.2025.112174?utm_source=chatgpt.com)
sciencedirect.com
本轮核查到的是摘要层级信息。它进一步说明，“正序少量自由度 + 物理方程求解”本身不是可靠的创新点。你要重点区分的是不同事件族的可行域竞争，而不是方程数量。
A3. 远后备躲潮流转移过负荷：国内外已经做到哪里？
A3.1 主要历史路线
文献
主要思路
对你方案的影响
Jin & Sidhu，2008，[EPSR](https://doi.org/10.1016/j.epsr.2008.02.016?utm_source=chatgpt.com)
在线事故分析、自适应保护区域
已有利用事故运行方式调整保护边界的思路
柳焕章等，2014，电网技术 38:2943–2947
从电压及功率等物理量分析事故过负荷
单端解析判据不可宣称首创
周泽昕等，2014，[电网技术](https://doi.org/10.13335/j.1000-3673.pst.2014.11.002?utm_source=chatgpt.com)
事故过负荷相关判据与保护动作特性
需要与既有正序量判据直接对照
董新洲等，[CN104578006B](https://patents.google.com/patent/CN104578006B/zh?utm_source=chatgpt.com)
站域事故过负荷闭锁
站内多回线路量测，不等价于严格单端
董新洲等，[CN115411705B](https://patents.google.com/patent/CN115411705B/zh?utm_source=chatgpt.com)
根据外部线路开断情形调整保护判据
事件识别参与距离保护决策已有先例
sciencedirect.com+3
其中 CN115411705B 本轮未成功打开授权专利的完整正文，因此不对其通信要求及全部权利要求作确定判断。
A3.2 为什么传统电压、阻抗平面的判据与你仍然不同？
许多传统判据可以被表示为一个低维静态映射：
\[ \phi(V,I) \longrightarrow \{\text{动作},\text{闭锁}\}. \]
例如：
\[ Z_{\rm app}=\frac{V}{I},\qquad P=\operatorname{Re}(VI^*). \]
正序余弦电压等判据，在一定程度上也是将复杂的运行状态压缩到少数物理量形成的平面。
你的新思路是令决策区域依赖于全网模型：
\[ \phi(V,I;Y_0,\Omega). \]
同一组局部 V/I，在不同计划检修拓扑、机组组合及受控运行状态集合下，可能具有不同的判决。
二维概念示意，并非你的实测分布。全网先验有机会将原先混合的事件集合拆成多个较紧的候选集合，但也可能出现无法消除的重叠。A3.3 三个传统保护判据的物理困难
工况
主要不可分辨来源
全网物理字典能否改善
三相对称强助增
负序判据无效，本地故障电流贡献较小
可以利用转移阻抗，但不能保证一定分开
远区高阻短路
故障增量趋近健康扰动和噪声集合
受信噪比与集合间距限制
单相跳闸及重合
持续故障、开相、恢复及再故障混合
需要事件分段与保护状态机，而非单一窗口标签
FIDVR
故障切除后低电压、大电流仍持续
静态导纳字典不足，需要动态负荷模型
非同期合闸
健康开关操作也可能产生强暂态冲击
必须扩展健康假说，而不能仅增大通用容差
这些是由各类判据的信息条件推导出的风险边界，并非已经逐篇确认所有上述文献都在这些工况下失效。
A3.4 Taylor & Domínguez-García，2025：值得吸收的现代控制理论
Active Fault Detection in Static Systems
IEEE Transactions on Automatic Control, 70, 5523–5529。
[DOI 原文](https://doi.org/10.1109/TAC.2025.3547848?utm_source=chatgpt.com)
researchwith.njit.edu
这项工作的价值不在于可以直接复制其保护逻辑，而在于其故障集合分离思想。主动故障检测的一般形式为：
\[ u^*=\arg\max_{u\in\mathcal U} \operatorname{dist} \big(\mathcal Y_H(u),\mathcal Y_F(u)\big). \]
它主动选择输入，使健康模型与故障模型的可能输出尽量分开。相关电网应用涉及主动激励，而你的保护目前限定为被动单端观测。
两者可以形成很清晰的理论关系：
你的当前研究：给定输入与运行状态，判断两个事件集合是否已经分离。
该文的主动检测：当输出集合没有分离时，设计额外输入使其分离。
Google Drive 中已存在该论文的 PDF，建议优先纳入解析理论主线。
A4. 单端线性可分性的理论边界：最值得形成独立数学贡献的部分
目前查到的全网单端定位文献已经讨论了等值阻抗相同、多解以及测量位置导致的辨识限制，但尚未核实一篇完全针对你这两类事件族、四实自由度和有界运行条件给出统一代数定理的文献。
这一部分不必等待查新结束，可以立即建立严格的问题表述。
A4.1 对称短路在四维观测空间中不是一个任意四维分布
考虑母线 \(k\) 上的对称短路：
\[ \Delta Y_F=g_fe_ke_k^\top, \qquad g_f=1/R_f. \]
冻结电源内部状态、忽略注入变化，则：
\[ \Delta v_F= -\frac{Z_0e_kv_{0,k}} {R_f+Z_{0,kk}}. \]
投影到单端：
\[ s_{F,k}(R_f) = \frac{a_k}{R_f+z_k}, \]
其中
\[ a_k=-C_pZ_0e_kv_{0,k}, \quad z_k=Z_{0,kk}. \]
\(a_k\) 是二维复向量。
因此，当运行状态和故障位置固定，且 \(R_f\) 为实数时，对称短路只在四维实空间中生成一条单参数曲线。
如果将复数标量写成：
\[ \frac{1}{R_f+z_k}=\alpha+j\beta, \]
那么
\[ s_{F,k} =\alpha a_k+\beta ja_k. \]
也就是说，这条曲线位于至多二维的实线性子空间中。
其物理可行性还受到 \(R_f\) 取值区间约束，并不是整个二维子空间都允许。
故障电阻反演的几何结构
示例参数：等值阻抗 z = 3 + j12 Ω。展示标量系数平面，不是实际 IEEE 39 节点测量。过渡电阻 Rf
8.0 Ω
0 Ω
12.5
25 Ω
α0.04151
β-0.04528
这也解释了为什么你采用的闭式反事实求解在物理上是合理的。
例如在普通复欧氏度量下：
\[ r^2(R)= \left\|y-\frac{a}{R+z}\right\|^2 = \frac{\|(R+z)y-a\|^2}{|R+z|^2}. \]
分子、分母均为 \(R\) 的二次函数。求导时三次项抵消，驻点最多只需求解二次方程，再与区间端点比较。
需要注意：使用任意四维实协方差白化矩阵时，如果该度量不具有复相位旋转相容性，上述二次比值形式未必保持，不能无条件套用原来的闭式求解。
A4.2 真正的不可分辨不是“相关系数接近 1”
固定事件前本地测量所约束的运行方式集合：
\[ \Omega_p= \{\omega\in\Omega: h_p^{\rm pre}(\omega)\approx y_p^{\rm pre}\}. \]
定义短路与健康集合：
\[ \mathcal F_p= \bigcup_{k,\omega\in\Omega_p} \{s_{F,k}(R,\omega):R\in[0,25]\}, \]
\[ \mathcal H_p= \bigcup_{e,\omega\in\Omega_p} \{s_{H,e}(\omega)\}. \]
再定义集合之间的最小距离：
\[ \boxed{ d_p=\inf_{f\in\mathcal F_p,\ h\in\mathcal H_p} \|f-h\|_W } \]
在两个集合紧致、模型成立、量测误差由同一范数下半径 \(\epsilon\) 的球界定时，有如下直接推论：
数学条件
含义
\(d_p>2\epsilon\)
两类带噪可行集合严格分离，可以认证辨识
\(0<d_p\le2\epsilon\)
理想无噪条件下分开，但最坏情况不能保证
\(d_p=0\)
存在跨类别精确重合点，不能保证唯一判别
集合分离与不可辨识性
名义集合间距（示意）
3.83
每类误差半径 ε
0.60
可认证分离
分离裕度 d − 2ε = 2.63
这比只计算特征相关性或字典列之间夹角更重要。
因为即使两个字典原子的相关系数为 1，物理幅值范围可能完全不重叠；反过来，即使相关系数不为 1，引入运行点变化后，两类曲面也可能发生交叉。
A4.3 线性代数绝对解不了的是什么？
如果存在一对物理工况：
\[ \omega_F\ne\omega_H, \]
但
\[ y_F^{\rm pre}=y_H^{\rm pre}, \]
\[ \Delta V_F=\Delta V_H,\qquad \Delta I_F=\Delta I_H, \]
且不对称度信息也相同，那么当前特征空间中的任何分类器都无法保证同时正确辨识这两个工况。
包括：
SVM；
神经网络；
Transformer；
GNN；
任意复杂的非线性分类边界。
这里的问题不是分类器容量不足，而是观测映射非单射。
不过，也不能仅凭观测空间只有 4 维就断言所有离散事件必然不可分。有限数量的事件完全可以在低维空间中保持不同指纹。需要实际求解两个物理事件集合的交集，而非简单进行维数计数。
这就是我认为你最值得建立的单端远后备理论基础。
板块 B：七大跨领域方法论的迁移价值
七个领域并不是七条互相独立的研究路线。它们分别解决了你这个逆问题的不同数学环节。
B1. 鲁棒控制：集合成员估计与模型证伪
迁移优先级：最高，直接服务于纯解析论文。
核心文献
文献
主要贡献
Scott、Raimondo、Marseglia、Braatz，2016，Automatica 69:126–136
Constrained Zonotopes：更灵活地表示有界不确定集合。[DOI](https://doi.org/10.1016/j.automatica.2016.02.036?utm_source=chatgpt.com)
Harirchi & Ozay，2018，Automatica
Guaranteed Model-Based Fault Detection in Cyber–Physical Systems：以模型证伪实现故障检测。[DOI](https://doi.org/10.1016/j.automatica.2018.03.040?utm_source=chatgpt.com)
Raimondo 等，2016，Automatica
利用约束中心对称多胞体进行主动故障诊断。[DOI](https://doi.org/10.1016/j.automatica.2016.07.033?utm_source=chatgpt.com)
sciencedirect.com+2
B1.1 为什么你现在的健康字典仍不够严格？
你目前使用：
\[ \Omega_M=\{\omega^{(1)},\ldots,\omega^{(M)}\}. \]
这是对真实受控运行集合的有限采样。
因此，
\[ \widehat{\mathcal H} =\{s_H(\omega^{(m)})\}_{m=1}^M \]
通常只是健康集合的采样点，而不是覆盖所有合法运行方式的外包络。
如果一个真实健康事件恰好位于字典点之间，它可能因为采样不足而被错误排除。
从保护安全性的角度，这是非常重要的漏洞。
B1.2 Constrained Zonotope 为什么适合这个问题？
普通 zonotope 可以写成：
\[ \mathcal Z= \{c+G\xi:\|\xi\|_\infty\le1\}. \]
约束 zonotope 则是：
\[ \boxed{ \mathcal Z_c= \{c+G\xi: \|\xi\|_\infty\le1,\ A\xi=b\} } \]
其中 \(A\xi=b\) 能表达负荷、发电机出力、区域交换功率之间的耦合关系，而不仅仅是每个变量独立上下波动。
几何示意：实际哪个包络更紧取决于不确定集合结构及近似算法，并非约束 zonotope 必然优于所有椭球。电网的运行点波动并不是独立高斯噪声，而受到功率平衡、出力约束、备用容量和运行方式等限制。因此，应当充分利用这些约束压缩健康集合。
对每个事件 \(e\)，在名义运行点附近展开：
\[ s_e(\omega)= s_{e,0}+J_e\delta\omega+r_e. \]
如果能够证明：
\[ r_e\in\mathcal R_e, \]
则可构造健康事件的认证外包络：
\[ \overline{\mathcal H}_e= s_{e,0}+J_e\mathcal Z_c \oplus\mathcal R_e. \]
随后只需求解四维测量是否属于该集合。
线性化余项不能省略，否则只是换了一种不确定性拟合方式，并不构成安全证书。
B1.3 如何融入神经网络而不破坏证书？
控制理论中最值得借鉴的是让学习器提出候选解、估计干扰或改进排序，但不让它直接缩小经过认证的合法集合。
例如：
\[ \widehat r_e=N_\theta(x). \]
如果没有经过验证的误差界，就不能直接将健康集合缩小到 \(\widehat r_e\) 附近，并据此声称安全。
因此，推荐 Level 1 + Level 4。神经网络只负责加速候选搜索或提供额外证据；独立物理模型负责最终可行性核验。
B2. 结构健康监测：局部刚度扰动与环境漂移分离
迁移优先级：高，特别适合动态负荷、运行点漂移。
核心文献
文献
方法
Sohn，2007，Philosophical Transactions of the Royal Society A
环境与运行条件对结构健康监测的影响。[DOI](https://doi.org/10.1098/rsta.2006.1935?utm_source=chatgpt.com)
Lei、Li、Hao，2024，Engineering Structures
基于模态灵敏度等物理信息的损伤辨识。[DOI](https://doi.org/10.1016/j.engstruct.2024.118510?utm_source=chatgpt.com)
Mai、Lee、Kang、Lee，2024，Computers & Structures
物理信息参与结构损伤辨识。[DOI](https://doi.org/10.1016/j.compstruc.2023.107232?utm_source=chatgpt.com)
pubmed.ncbi.nlm.nih.gov+2
后两篇本轮主要核到论文摘要与方法描述，不将其作为已经验证单传感器 GNN 泛化能力的证据。
B2.1 与电网最接近的矩阵模型
对于理想标量弹簧网络：
\[ K_0=\sum_e k_e b_eb_e^\top. \]
当第 \(e\) 个构件受损：
\[ \Delta K=-\alpha k_e b_eb_e^\top. \]
与线路串联导纳删除：
\[ \Delta Y=-y_e b_eb_e^\top \]
具有相同的低秩更新结构。
但必须强调：完整有限元刚度矩阵、梁单元、多自由度节点及复阻尼结构并非全部秩 1，因此不能把整个 SHM 领域与静态电网导纳矩阵无条件等同。
对于动态结构，观测模型通常为：
\[ H(\omega)= (K-\omega^2M+j\omega C)^{-1}. \]
这对应电网从工频固定导纳矩阵推广到频率相关网络传递算子。
B2.2 环境变化与局部损伤如何分离？
将环境变化定义为干扰子空间：
\[ y=B\eta+S\alpha+n. \]
其中：
\(B\eta\)：环境温度、负载变化造成的响应；
\(S\alpha\)：局部刚度变化造成的损伤响应。
可构造正交补投影：
\[ P_B^\perp=I-BB^\dagger, \]
得到：
\[ P_B^\perp y =P_B^\perp S\alpha+P_B^\perp n. \]
对应你的研究，就是从日常运行点扰动中学习或者解析计算一组共同变化方向，先消去这些方向，再进行故障竞争。
但存在一个必须警惕的问题：
\[ s_F\in\operatorname{range}(B) \]
时，环境消除操作会同时消除故障信息。
在只有四实自由度的情况下，无条件使用 PCA、环境投影或域不变学习，可能直接把仅剩的故障辨识信息抹掉。
因此，需要同时计算故障字典与环境干扰子空间之间的主夹角，并根据剩余信息决定是否投影。更稳妥的是使用有界干扰集合，而不是把干扰子空间无限延伸后全部投影掉。
B2.3 神经网络迁移经验
SHM 中值得吸收的是将刚度灵敏度、节点与边的结构关系、有限元残差输入学习模型。
不建议直接复制以每个结构节点都有响应特征为前提的 GNN。你的电网具有完整拓扑，但只有一个端口的实际观测，因此其他节点上的特征必须明确标注为模型预测，不得冒充实测。
B3. 地震学：格林函数库与未知震源机制解耦
迁移优先级：高，尤其适合远区共线混叠。
核心文献
文献
信息前提与贡献
Ekström、Dziewonski、Steim，1986，GRL
特定条件下利用单台站宽带地震记录进行震源参数估计。[DOI](https://doi.org/10.1029/GL013i003p00173?utm_source=chatgpt.com)
Fan，1991，GRL
单台站震源机制反演，依赖传播介质模型。[DOI](https://doi.org/10.1029/91GL01804?utm_source=chatgpt.com)
Saoulis、Piras、Spurio Mancini、Joachimi、Ferreira，2025，GJI 241:1741–1762
基于模拟的地震震源推断与学习型统计模型。[DOI](https://doi.org/10.1093/gji/ggaf112?utm_source=chatgpt.com)
agupubs.onlinelibrary.wiley.com+2
2025 年这篇研究使用多台站低频长周期波形，并不满足你规定的单端短窗约束，不能作为严格单端高低频融合已经成功的证明。
B3.1 地震学最值得迁移的是源—介质分解
震源矩张量反演可概括为：
\[ u_i(t)= \sum_{j,k} G_{ij,k}(t;\mathcal M)*M_{jk}(t). \]
其中：
\[ \underbrace{G}_{\text{已知传播介质}} \quad \underbrace{M}_{\text{未知震源机制}} \]
分别对应你的：
\[ \underbrace{C_pZ_{\rm bus}}_{\text{已知电网传播算子}} \quad \underbrace{q_e}_{\text{未知事件等效激励}}. \]
对于冻结注入条件下的线路开断，等效激励具有类似偶极子的数学结构：
\[ q_H\propto e_i-e_j. \]
而并联短路则对应母线或线路内部节点上的局部等效电流注入：
\[ q_F\propto-e_k. \]
这个对应不是地震与电网物理机制相同，而是两者都可以将内部激励通过已知线性传播算子映射到有限观测位置。
B3.2 对你的最大启发：频率是额外的观测维度
假设两个事件在工频下具有完全相同的观测：
\[ C_pZ(\omega_0)q_F(\omega_0) = C_pZ(\omega_0)q_H(\omega_0). \]
但没有必要认为它们在所有频率下也相同：
\[ C_pZ(\omega)q_F(\omega) \ne C_pZ(\omega)q_H(\omega). \]
这就构成了高频暂态真正可能增加辨识信息的理由。
值得研究的不是直接将波形交给 Transformer，而是构造多频率的候选响应：
\[ \mathcal S_{p,e}= \left[ s_{p,e}(60\text{ Hz}), s_{p,e}(\omega_1),\ldots, s_{p,e}(\omega_K) \right]. \]
Aboshady、Thomas、Sumner 在 2019 年已经提出基于非工频分量的单端宽带阻抗故障定位，使用分布参数线路模型及故障高频等效激励。
[EPSR，DOI:10.1016/j.epsr.2019.04.034](https://doi.org/10.1016/j.epsr.2019.04.034?utm_source=chatgpt.com)
sciencedirect.com
这篇电力系统文献应该与地震格林函数研究联合阅读。它说明多频率源—介质分离并不完全是从地震学引入的新思想。
B3.3 神经网络应该学习什么？
Saoulis 等的工作提示：传播介质不完美时，学习型统计推断可以帮助处理非理想的误差分布，而不是要求神经网络替代传播方程。
对应到你的问题：
\[ x_{\rm wave} = \mathcal G(Y_0,e,\theta) +\delta x. \]
优先让网络学习：
\[ p(\delta x\mid e,Y_0), \]
或者在候选事件条件下学习波形兼容程度。
不要直接学习一个无条件的映射：
\[ x_{\rm wave}\mapsto \text{全网故障标签}. \]
前者保留模型可替换性，后者容易将训练拓扑与端口位置变成隐式分类捷径。
B4. 雷达与声呐：复合假设检验、GLRT 和自适应子空间检测
迁移优先级：最高，与你当前分类器的数学结构最直接对应。
核心文献
文献
主要贡献
Kelly，1986，IEEE TAES
An Adaptive Detection Algorithm，自适应 GLRT。[DOI](https://doi.org/10.1109/TAES.1986.310745?utm_source=chatgpt.com)
Scharf & Friedlander，1994，IEEE TSP
Matched Subspace Detectors，匹配子空间检测。[DOI](https://doi.org/10.1109/78.301849?utm_source=chatgpt.com)
Kang、Shang、Liu、Huang，2023，Remote Sensing
学习型协方差估计与自适应匹配检测融合。[DOI](https://doi.org/10.3390/rs15225367?utm_source=chatgpt.com)
explore.metascienceobservatory.org+2
B4.1 你现在的反事实残差竞争实际上可以写成 GLRT
建立两个复合假设：
\[ H_F:y=s_F(\theta_F)+n, \]
\[ H_H:y=s_H(\theta_H)+n. \]
若 \(n\sim\mathcal N(0,\Sigma)\)，两类共用已知协方差，则：
\[ r_F^2= \min_{\theta_F\in\Theta_F} (y-s_F)^\top\Sigma^{-1}(y-s_F), \]
\[ r_H^2= \min_{\theta_H\in\Theta_H} (y-s_H)^\top\Sigma^{-1}(y-s_H). \]
广义似然比统计量为：
\[ \boxed{ 2\log\Lambda(y)=r_H^2-r_F^2 } \]
这就是你当前最小残差竞争的统计检测版本。
应当注意，GLRT 在复合假设下并非普遍意义上的一致最优检验；不同类别的自由度、先验概率及候选字典规模也会影响误报率。
B4.2 为什么白化比重新训练分类器更值得首先尝试？
你的四个实自由度包含不同量纲、不同误差水平的电压与电流量。
如果直接采用统一欧氏距离：
\[ \|y-s_e\|_2^2, \]
就隐含了四个方向具有同样可信度的假设。
更合理的方式是：
\[ \tilde y=\Sigma^{-1/2}y, \qquad \tilde S=\Sigma^{-1/2}S. \]
然后在白化空间内比较。
但 \(\Sigma\) 不能简单地取所有故障工况的总体协方差，否则可能把故障的主要变化方向错误解释为背景噪声。应优先估计量测误差和模型残差的协方差，并根据事件类别或运行状态进一步条件化。
B4.3 雷达领域的融合层级启发
Kang 等的研究中，神经网络参与背景协方差估计，后续仍保留物理检测器结构。这与你的零训练高精度基线非常契合。
网络可以学习：
\[ \widehat\Sigma_\theta(x_{\rm pre}), \]
而最终统计判决仍然由：
\[ r_H^2-r_F^2 \]
完成。
这种方式属于 Level 1 与物理后端相结合，不需要神经网络重新学习完整的故障分类问题。
另外，雷达中 ACE 等归一化检测器具有幅值不变性的优势，但你的短路与健康事件可能恰恰依靠幅值可行区间区分。因此不建议直接把每个字典向量完全归一化，然后只比较余弦相似度。
B5. 压缩感知：字典失配与算法展开
迁移优先级：中高，但当前单事件闭式反演不需要大规模展开。
核心文献
文献
贡献
Chi、Scharf、Pezeshki、Calderbank，2011，IEEE TSP
Sensitivity to Basis Mismatch in Compressed Sensing。[DOI](https://doi.org/10.1109/TSP.2011.2112650?utm_source=chatgpt.com)
Gregor & LeCun，2010，ICML
Learning Fast Approximations of Sparse Coding，LISTA。[原文](https://proceedings.mlr.press/v9/gregor10a.html?utm_source=chatgpt.com)
Monga、Li、Eldar，2021，IEEE Signal Processing Magazine
Algorithm Unrolling 方法综述。[DOI](https://doi.org/10.1109/MSP.2020.3016905?utm_source=chatgpt.com)
Gilton、Ongie、Willett，2021，IEEE TCI
Deep Equilibrium Architectures for Inverse Problems。[DOI](https://doi.org/10.1109/TCI.2021.3118944?utm_source=chatgpt.com)
scholars.duke.edu+3
B5.1 字典失配是你未来必须正面解决的核心问题
标准模型为：
\[ y=S_0\alpha+n. \]
真实模型则可能是：
\[ y=(S_0+\Delta S)\alpha+n. \]
因此，
\[ y-S_0\alpha=\Delta S\alpha+n. \]
失配产生的残差依赖真实事件 \(\alpha\)，不是可以任意视为同方差白噪声的项。
这意味着：
相同网架漂移对不同故障位置的影响可能不同；
远区低幅值事件更容易受到相对误差影响；
强故障可能伴随较大绝对模型残差；
通过增加统一残差阈值解决失配，会降低真正的分离裕度。
B5.2 Algorithm Unrolling 是否比 Cross-Attention 更稳健？
标准 ISTA 为：
\[ \alpha^{k+1} =\mathcal S_{\lambda/L} \left[ \alpha^k+ \frac1L S^\top(y-S\alpha^k) \right]. \]
传统 LISTA 可以将若干矩阵替换成学习参数：
\[ \alpha^{k+1}= \mathcal S_\theta(W_yy+W_\alpha\alpha^k). \]
这里存在一个与你的检修要求直接冲突的问题：如果 \(W_\alpha\) 是按固定字典长度学习的矩阵，那么当线路数量发生变化时，其维数与训练语义都可能不再适用。
更好的展开方式是保留当前物理算子：
\[ \alpha^{k+1} =D_\theta \left[ \alpha^k+ \eta_kS(Y_0)^\top (y-S(Y_0)\alpha^k) \right]. \]
其中 \(D_\theta\) 需要设计为与候选数量无关的共享模块。
维度
固定矩阵 LISTA
显式算子展开
字典 Cross-Attention
可替换 Ybus
较差
好
可以
字典长度变化
较差
取决于共享模块
天然支持可变长度
可解释性
中等
高
取决于设计
物理一致性
不保证
每步可核验
不自动保证
单事件闭式求解性价比
低
低至中
中
多事件稀疏反演
有用
很有用
可用于候选排序
这是一项针对你的工程条件作出的结构比较，并非已有研究在统一 IEEE 39 基准上证明了上述排名。
我的建议是：在当前单事件、单连续 \(R_f\) 参数问题上，继续保留闭式反演。
只有当你扩展到动态复合负荷参数、多个事件组合、非线性网络状态联合估计时，算法展开的价值才会显著增加。
B6. NILM：单点聚合观测与事件驱动状态机
迁移优先级：高，尤其适合三段式保护的全过程逻辑。
核心文献
文献
主要贡献
Hart，1992，Proceedings of the IEEE
Nonintrusive Appliance Load Monitoring，基于聚合电力测量进行设备事件辨识。[DOI](https://doi.org/10.1109/5.192069?utm_source=chatgpt.com)
Kolter & Jaakkola，2012，AISTATS
基于加性 Factorial HMM 的近似推断与负荷分解。[原文](https://proceedings.mlr.press/v22/zico12.html?utm_source=chatgpt.com)
Kelly & Knottenbelt，2015，ACM BuildSys
Neural NILM，通过神经网络进行负荷分解和跨住宅验证。[DOI](https://doi.org/10.1145/2821650.2821672?utm_source=chatgpt.com)
Scilit+2
B6.1 NILM 与你的思路哪里最像？
NILM 的基础模型为：
\[ P(t)=\sum_{i=1}^{N}P_i(s_i(t))+n(t). \]
观察到功率跳变：
\[ \Delta P= P_i(s_i^+)-P_i(s_i^-). \]
这与单端继电保护的事件突变归因十分接近：
\[ y(t^*)=s_{e}(Y_0,\omega)+n. \]
区别在于电网事件通过非局部网络传播，不像经典设备功率分解那样简单加性。
NILM 真正值得借鉴的是：事件识别结果必须在整个离散状态演化中保持一致。
B6.2 如何避免一次漏检导致之后全部状态错误？
假设你使用：
\[ q_{k+1}=T(q_k,\hat e_k). \]
如果 \(\hat e_k\) 误判，之后所有状态可能沿错误路径积分。
更好的方式是保留少量状态候选：
\[ \mathcal Q_{k+1}= \bigcup_{q\in\mathcal Q_k} \bigcup_{e\in\mathcal E_k} T(q,e). \]
再依据后续观测和状态约束排除不合理路径。
借鉴 HMM / Beam Search 的有限状态候选机制。重新确认只影响尚未执行的决策与内部状态，已执行的断路器跳闸不能回滚。
这不要求你重新走向长时间连续机电轨迹拟合。
依然可以保持你当前的时间视角：每个突变用短双向窗处理，仅在离散事件层维护候选状态及保护计时器。
这里需要区分离线双向窗口与实际保护决策时刻。即使不强加因果滤波，也必须保证用于判决的后窗数据在保护动作截止时刻之前已经实际到达，不能通过事件后信息泄漏得到虚高准确率。
B7. EIT 与医学逆成像：最值得借鉴的物理—神经融合架构
迁移优先级：最高，适合决定后续神经网络如何设计。
B7.1 EIT 为什么与你的研究结构相似？
电阻抗断层成像研究内部电导率分布：
\[ \nabla\cdot(\sigma\nabla u)=0. \]
通过边界施加电流并测量电压，反推出内部导电介质变化。
离散化后可以写成：
\[ Y(\sigma)v=i. \]
将内部节点消去：
\[ Y_{\rm red} = Y_{BB}-Y_{BI}Y_{II}^{-1}Y_{IB}. \]
这是你使用的 Schur 补或 Kron Reduction 的对应物。
但有一个决定性区别：标准 EIT 可以主动施加多组边界电流激励，并进行多电极测量。你的方法是被动单端观测，信息量通常更少。
因此，EIT 中能够成功重建内部导纳分布的神经网络，不代表在你的单端电网条件下能够唯一恢复内部拓扑。
B7.2 四个融合层级的代表文献
层级
代表文献
原领域证据
Level 1
Hamilton & Hauptmann，2018，IEEE TMI，[Deep D-Bar](https://doi.org/10.1109/TMI.2018.2828303?utm_source=chatgpt.com)
先由传统反演获得初解，再由 CNN 改善重建
Level 2
Adler & Öktem，2018，IEEE TMI，[Learned Primal-Dual Reconstruction](https://doi.org/10.1109/TMI.2018.2799231?utm_source=chatgpt.com)
显式前向算子、伴随算子与学习迭代结合
Level 2 / 图耦合
Herzberg、Rowe、Hauptmann、Hamilton，2021，IEEE TCI，[Graph Convolutional Networks for Model-Based Learning](https://doi.org/10.1109/TCI.2021.3132190?utm_source=chatgpt.com)
迭代模型反演与图网络联合，并研究不同离散网格
Level 3 相关
Herzberg、Hauptmann、Hamilton，2023，Physiological Measurement，[DOI](https://doi.org/10.1088/1361-6579/ad0b3d?utm_source=chatgpt.com)
图学习架构和传统反演结合；不是你提出的 Wave ↔ Graph 双向注意力的直接验证
Level 4 相关
Schwab、Antholzer、Haltmeier，2019，Inverse Problems，[Deep Null Space Learning](https://doi.org/10.1088/1361-6420/aaf14a?utm_source=chatgpt.com)
通过零空间学习保持线性观测一致性，并分析正则化收敛性
pubmed.ncbi.nlm.nih.gov+4
另一个必须阅读的反面文献是：
Antun、Renna、Poon、Adcock、Hansen，2020，PNAS — On instabilities of deep learning in image reconstruction and the potential costs of AI.
[DOI：10.1073/pnas.1907377117](https://doi.org/10.1073/pnas.1907377117?utm_source=chatgpt.com)
pubmed.ncbi.nlm.nih.gov
它研究了深度学习逆成像中的不稳定性，指出小扰动、分布变化等情况下，重建结果可能发生严重错误。这与继电保护对低概率灾难性误判的关注非常一致。
B7.3 Level 1–4 的实际数学含义
Level 1：物理前端
\[ \hat c=N_\theta(r_F,r_H,\hat R_f,\ldots) \]
优势：最便宜、最容易和原有方法公平比较。风险：物理前端若只输出两个最小残差，可能丢弃候选事件的多解信息。
Level 2：显式算子迭代展开
\[ \theta^{k+1}= D_\phi(\theta^k-\eta_k\nabla r^2). \]
优势：适用于复杂参数联合反演。风险：当前闭式问题被人为变成迭代问题，计算量增加而未必带来额外信息。
Level 3：波形与物理字典双向耦合
\[ Q^{l+1}=Q^l+ \operatorname{Attn}(Q^l,T^l,T^l), \]
\[ T^{l+1}=T^l+ \operatorname{Attn}(T^l,Q^{l+1},Q^{l+1}). \]
优势：有机会针对具体候选事件主动提取波形信息，适应可变长度字典。风险：容易过拟合拓扑、训练端口及仿真器暂态特征。
这是值得研究的架构，但没有找到足够直接的跨领域证据证明这种双向耦合一定优于简单候选条件化网络。
Level 4：学习提议与物理安全认证
\[ \hat\theta= \arg\min_{\theta\in\Theta_{\rm physical}} \|\theta-\theta_{\rm NN}\|^2. \]
优势：可以保持模型约束并拒绝明显不合理的输出。风险：满足物理方程仅代表某个解可能成立，不代表它是唯一真实解。
B7.4 一个必须吸收的警告：数据一致性不等于辨识正确性
零空间学习可抽象为：
\[ \hat x=x_0+ (I-A^\dagger A)N_\theta(x_0). \]
因为：
\[ A(I-A^\dagger A)=0, \]
所以神经网络修正不会改变已有测量的一致性。
这很漂亮，但对继电保护而言还有一个危险：
如果两个不同内部物理状态处于同一个观测等价类，那么网络即使严格满足数据一致性，也可能选错内部状态。
所以 Level 4 不能仅检查：
\[ \|y-s_{\hat e}\|\le\epsilon. \]
它还应该检查是否存在竞争类别的其他可行解：
\[ \exists e'\ne\hat e: \|y-s_{e'}\|\le\epsilon. \]
如果存在，就不能声称事件类别已被物理认证。
板块 C：工频已达到 99% 后，神经网络究竟应该做什么？
C1. 先区分四类失败，而不是把所有错误交给一个网络
当前瓶颈
本质
最优先的处理方式
金属性短路的转子加速、次暂态衰减
前向模型失配
双电抗包络、局部时间基函数、误差余项
大幅再调度、非同期盲合
健康假说覆盖不足
增补事件族、运行集合更新与 OOD 拒识
L3+ 工频共线
可能存在观测信息不足
检查多频率与宽带暂态的新信息
复合负荷、电机重加速、FIDVR
内部动态状态未被建模
低阶动态模型与学习型残差
非静态拓扑漂移
先验模型错误
多基准候选、模型失配检测
前两类很多时候并不是线性代数无法解决，而是当前物理模型没有正确覆盖。
因此，不能因为基准模型在动态负荷下失效，就直接得出必须使用深度学习的结论。
C1.1 真正需要学习的硬骨头
最值得投入的是：
\[ \boxed{ \text{工频不可辨识，但宽带暂态仍然可辨识} } \]
的那部分工况。
可用条件互信息表示：
\[ I(C;X_{\rm wave}\mid Y_{\rm phasor},Y_0). \]
这里：
\(C\)：真实事件类别；
\(X_{\rm wave}\)：额外暂态波形信息；
\(Y_{\rm phasor}\)：已有工频特征；
\(Y_0\)：基准网架先验。
如果条件互信息为零，那么神经网络不能从波形中获得超越工频基线的类别信息。
如果它显著大于零，就有理由继续研究波形条件化辨识。
实际实验不必直接估计高维条件互信息，可以构造工频近乎相同、事件类别相反的物理匹配对，再测试波形方法的条件辨识准确率。
C2. 推荐的融合层级与研发顺序
Level 1 + Level 4
第一优先：保留解析基线，增补不确定性与物理认证
轻量 Level 3
第二优先：候选事件条件化的波形特征匹配
完整双向 Level 3
只有简单融合无法处理复杂候选歧义时才展开
Level 2
当前单事件闭式求解价值有限，动态联合反演时再提高优先级
纯端到端 ANN
仅作为对照基线，不作为主要保护架构
条形长度是针对当前研究条件给出的主观研发优先级，不是文献统计结果或性能预测。
从上述七个领域能够获得的可靠结论是：保留显式物理算子、学习未知部分、针对模型失配验证泛化，并对输出进行独立核验，具有较充分的方法论依据。
但不存在已经被这七个领域共同实验证明的固定 Level 1–4 性能排名。
C3. 最适合你的具体架构：候选事件条件化暂态辨识
我不建议现在直接训练完整的双向 Wave ↔ Graph Transformer，而建议先构建下面这个最小架构。
C3.1 每个物理 Token 应当包含什么？
对于候选事件 \(e\)，构造：
\[ T_e= [ s_e,\, r_e,\, \hat R_{f,e},\, Z_{kk},\, Z_{pk},\, J_e,\, \delta_e,\, b_e ]. \]
其中可以包括：
Token 信息
物理意义
\(s_e\)
当前端口预测的事件增量
\(r_e\)
对实际测量的竞争残差
\(\hat R_{f,e}\)
候选短路反演出的弧阻
\(Z_{kk},Z_{pk}\)
自阻抗与转移阻抗
\(J_e\)
对负荷、出力等运行变量的灵敏度
\(\delta_e\)
可行集合或模型不确定范围
\(b_e\)
线路关联与其他必要的物理拓扑描述
不需要输入端口 ID 或 One-Hot 编码。物理关系本身已经足以提供候选与测点的相对位置描述。
C3.2 从候选级共享评分开始，而不是直接上复杂 Attention
最简单的融合网络可以是：
\[ h_w=E_\theta(x_{\rm wave}), \]
\[ \ell_e=g_\theta(h_w,T_e). \]
对所有候选事件使用同一组参数。
然后根据物理残差和候选波形兼容性进行排序：
\[ \operatorname{score}_e= -r_e^2+\lambda\ell_e. \]
这天然可以接受不同数量的候选事件。只要不依赖固定边编号和固定长度全连接层，计划检修后就可以更新物理字典而不必改变网络尺寸。
完整双向 Cross-Attention 可以作为后续增强模型，但它必须超过这个共享评分基线，才能证明复杂耦合的必要性。
C3.3 波形部分首先学习哪些信息？
波形特征
对应物理问题
亚周波电压与电流突变顺序
开关投入与并联短路区别
非周期分量衰减
故障初始角、等值 R/X、次暂态状态
多频率 V/I 传递关系
工频共线事件在其他频率的差异
短时电磁能量变化
开关冲击、故障燃弧与传播特征
不对称量出现及消失
单相开断、故障投入、重合闸
故障后电流恢复趋势
电机再加速、动态复合负荷
必须明确：燃弧不是所有短路的必备特征，理想金属性短路可能没有相应燃弧指纹；健康开关也可能产生强烈高频暂态。
另外，32 kHz 的仿真采样率不意味着现场测量具备相同的有效带宽。应将 CT、CVT、抗混叠滤波及采集链路纳入模型。
板块 D：最终收敛为两条论文主线
主线一：面向单端远后备保护的复合事件集合证伪与可辨识性边界
推荐作为第一篇主论文：纯解析、控制理论强化。
建议中文题目：
《受控运行方式先验下距离远后备保护的单端事件集合辨识与可认证判据》
建议英文题目：
Certified Single-Terminal Event Discrimination for Remote Backup Protection Under Bounded Network Operating Uncertainty
核心贡献设计
第一，建立统一的健康切换与短路事件低秩反事实模型。
第二，使用事件相关不确定集合及认证外包络替代有限健康字典点。
第三，给出单端观测条件下跨类别不可辨识等价类、最小集合间距及误差鲁棒性定理。
第四，将集合排除结果映射为远后备保护的安全性、灵敏性与拒识约束，而非仅给出最高 F1。
最终判决可以表示为：
故障集合可行
健康集合可行
解释
是
否
故障类别得到模型条件下认证
否
是
健康切换类别得到模型条件下认证
是
是
两类均可能，保持歧义
否
否
超出模型覆盖范围，OOD
后两种情形均不能简单视为健康切换而闭锁保护。必须进入预先审定的保护后备逻辑。
Kill Test 1：寻找真实的物理双胞胎
不要首先扩大随机仿真规模。直接求解：
\[ \begin{aligned} \min_{\omega_F,\omega_H,R_f} &\quad \|s_F(\omega_F,R_f) -s_H(\omega_H)\|_W^2\\ \text{s.t.} &\quad \omega_F,\omega_H\in\Omega,\\ &\quad R_f\in[0,25],\\ &\quad h_p^{\rm pre}(\omega_F) \approx h_p^{\rm pre}(\omega_H). \end{aligned} \]
随后将最危险的匹配对送回 EMT 仿真器重新验证。
纯解析路线最低证伪清单
0/5
找到或严格排除近区 L0/L1/L2 跨类别精确双胞胎
计算 L3+ 真实可分辨裕度，而非只比较余弦相似度
将运行点、拓扑与量测链误差纳入认证外包络
在未采样运行点验证健康与故障集合覆盖性
在相同误闭锁约束下优于传统保护判据和离散字典基线
什么情况下应该否定这条路线的强主张？
如果在合理工程误差下，近区大部分健康与故障外包络都发生重叠，那么不能再声称该方法能以工频信息提供广覆盖认证。
但即使这样，能够严格证明哪些端口、哪些运行方式不可能实现单端可靠辨识，本身仍然具有理论价值。论文应转向可辨识性边界及部分覆盖认证。
主线二：面向工频歧义事件的物理字典条件化宽带暂态辨识
推荐作为第二篇主论文：物理字典 + 轻量学习。
建议中文题目：
《面向距离远后备工频歧义工况的物理候选条件化暂态辨识方法》
建议英文题目：
Physics-Dictionary-Conditioned Transient Discrimination of Phasor-Ambiguous Events for Remote Backup Protection
这条论文线的创新重点
不是证明 ANN 可以实现 99.5% 分类准确率，而是证明：
\[ \boxed{ \text{在工频观测等价类内部，宽带暂态提供可迁移的新信息} } \]
然后设计能够使用这些新信息的轻量网络，并且在检修刷新字典后保持有效。
Kill Test 2：构造工频等价、波形不同的成对数据集
针对每个高风险端口，构建：
\[ (x_F,x_H) \]
满足：
\[ \|\phi_p(x_F)-\phi_p(x_H)\| \le\epsilon. \]
其中 \(\phi_p\) 必须包含当前解析基线真正使用的全部输入，包括预故障条件和不对称度信息，而不仅仅是四个正序增量。
建议首先尝试构造约 200–500 对高质量匹配样本。这是实验设计建议，不是统计学上已经确定的最小样本量。
然后进行严格的频带消融。
对照组
验证目的
B0：原工频物理字典
当前实证基线
B1：集合成员 + GLRT
解析方法强化后的公平基线
B2：工频量 + 简单多频率匹配
检查解析宽带方法是否已足够
B3：工频残差 + 轻量波形 CNN
最简单的 Level 1 学习融合
B4：候选级共享评分
检验物理候选条件化价值
B5：完整 Wave ↔ Graph 双向 Attention
检验复杂耦合是否必要
B6：B4/B5 + 独立认证
测试保护安全性与拒识能力
物理—神经路线最低证伪清单
0/6
工频匹配对中，工频模型接近随机选择或明确拒识
加入宽带波形后在匹配对上显著提高可辨识性
按原始仿真事件分组划分，避免 68 个端口之间数据泄漏
冻结网络，仅刷新 Ybus 和候选字典，测试计划检修后的新拓扑
验证 4 kHz 与 32 kHz、不同仿真器及实际量测链差异
在相同误动作与误闭锁约束下，证明认证覆盖率或可靠性提升
如果 B2 已经能够解决绝大部分匹配对，那么不必为了发表神经网络论文强行增加深度学习。
如果 B4 与 B5 表现相当，应选择 B4。
如果 B4/B5 只在同一个 EMT 仿真器、同一个固定拓扑中有效，刷新字典后性能崩溃，那么“物理字典条件化泛化”的核心主张被证伪。
板块 E：Google Drive Research 文献核查
本轮实际访问了你的 [Google Drive Research 文件夹](https://drive.google.com/drive/folders/1LG8TuBNmpUHxUpbnYGQrZFiNxrKbL6Bb?utm_source=chatgpt.com)，包括 Protection、General、Unsorted、Power System Stability、GFM_GFL 等分类目录。
Unsorted 目录分页检查返回了约 600 条文件记录，但 Google Drive 提示列表可能不完整。因此以下状态严格区分已找到、相关材料和未匹配，不将未匹配解释为确定不存在。
E1. 已经确认存在的文献原文文件
Active Fault Detection in Static Systems
Taylor & Domínguez-García，2025 · Research/Papers/Protection 已有 PDF 文件
外部原文链接
站域距离保护 III 段的事故过负荷闭锁方法
CN104578006B · Research/Papers/Unsorted 已有 PDF 文件
外部原文链接
不受潮流转移影响的距离后备保护动作特性自适应调节研究
2011 年 · Research/Papers/Unsorted 已有 PDF 文件
应对潮流转移过负荷的距离保护Ⅲ段自适应双曲线动作特性研究
2026 年 · Research/Papers/Unsorted 已有 PDF 文件
Secured Zone 3 Operation Against Fault Induced Delayed Voltage Recovery Event
2022 年 · Research/Papers/Unsorted 已有 PDF 文件
一种输电线路中通过识别过负荷与故障的距离保护方法
CN104269831B · Research/Papers/Unsorted 已有 PDF 文件
外部原文链接
Geometry of Distance Protection
与距离保护几何判据直接相关 · Research/Papers/Protection 已有 PDF 文件
这里的「已有 PDF」表示已核查到相应文件名及文件记录，并非本轮已逐页读取和审计该 PDF。
E2. 优先补入文献库的文献
以下文献在本轮可见的 Research 文件记录中没有匹配到明确原文文件。
优先级
建议补入
用途
P0
[Ponce & Bindel 2017, FLiER](https://arxiv.org/abs/1409.6644?utm_source=chatgpt.com)
健康事件字典撞车
P0
[Pereira & Zanetta 2007](https://doi.org/10.1016/j.ijepes.2006.01.008?utm_source=chatgpt.com)
全网阻抗与单端故障反演
P0
[Barman & Roy 2018](https://doi.org/10.1049/iet-gtd.2017.1067?utm_source=chatgpt.com)
单 PMU 可辨识边界
P0
[Ananthan 等 2021](https://doi.org/10.1049/gtd2.12109?utm_source=chatgpt.com)
模型候选匹配与故障多解
P0
[Scott 等 2016](https://doi.org/10.1016/j.automatica.2016.02.036?utm_source=chatgpt.com)
约束 zonotope
P0
[Harirchi & Ozay 2018](https://doi.org/10.1016/j.automatica.2018.03.040?utm_source=chatgpt.com)
模型证伪
P0
[Scharf & Friedlander 1994](https://doi.org/10.1109/78.301849?utm_source=chatgpt.com)
复合假设检验
P1
[Aboshady 等 2019](https://doi.org/10.1016/j.epsr.2019.04.034?utm_source=chatgpt.com)
单端多频率阻抗反演
P1
[Chi 等 2011](https://doi.org/10.1109/TSP.2011.2112650?utm_source=chatgpt.com)
字典失配
P1
[Herzberg 等 2021](https://doi.org/10.1109/TCI.2021.3132190?utm_source=chatgpt.com)
可替换物理算子与 GNN
P1
[Schwab 等 2019](https://doi.org/10.1088/1361-6420/aaf14a?utm_source=chatgpt.com)
零空间学习
P1
[Antun 等 2020](https://doi.org/10.1073/pnas.1907377117?utm_source=chatgpt.com)
深度逆成像失稳反例
你现有的地震学文献库中还已经包含 SeismoDual、PhaseMamba、SeisT、单台站前三秒地震预警及地震模型泛化等相关原文。不过它们不能替代本轮重点推荐的震源机制反演与格林函数类文献。
最终裁定
1. 你的单端 Woodbury 反事实方法是不是已经有人做过？
组成部分几乎都已经有人做过，且有非常接近的直接先驱。
尤其是：
FLiER 已经覆盖健康事件模型指纹；
Pereira 等已经覆盖全网阻抗模型与单端故障反演；
Barman 等已经讨论特定网络条件下的单 PMU 故障定位；
Ananthan 等已经覆盖故障候选模型匹配及等值多解问题；
国内距离远后备研究已经广泛研究事故过负荷闭锁，且存在事故集合枚举相关的既有技术。
本轮尚未核实一篇完全覆盖你当前全部信息条件、连续物理弧阻约束、全网跨类别反事实竞争和保护认证目标的论文。
所以当前判断是：组合创新有潜力，但尚不足以宣称完整方法的历史首创。
2. 哪一部分最有希望形成理论创新？
不是 Woodbury，也不是再提出一个新的残差阈值，而是：
\[ \boxed{ \text{受控电网先验究竟能够为单端保护恢复多少可辨识性？} } \]
进一步量化：
\[ \text{运行方式约束} \rightarrow \text{事件可行集合收缩} \rightarrow \text{可辨识裕度增加} \rightarrow \text{远后备保护覆盖率提升}. \]
这也使你此前关注的远后备整定集合收缩，与当前突变辨识路线能够在数学层面汇合。
3. 神经网络究竟应该解决什么？
不是重新解决已经被工频线性代数解决的 99%，而是处理那些在工频观测空间内存在真实歧义、但在额外暂态信息中仍然可以分离的事件。
对于即便完整带宽的单端录波也无法区分的事件，最终结果应当是诚实的不可辨识结论，而不是神经网络给出的高置信度猜测。
本轮查新的证据局限
本报告完成了四条本领域脉络和七个跨领域方向的针对性检索、代表文献定位及数学迁移分析，但尚不能视为完整的正式科技查新报告。
部分早期文献只核到了书目信息或摘要；葛耀中、Eriksson、Benmouyal、Puig、Milanese 的完整历史引用链尚未逐式核验；CN115411705B 授权正文访问失败。IEEE Xplore、CNKI、专利引用链及截至 2026 年底所有新发表文献尚未穷尽。文中的统一数学推导、集合分离判据与架构设计是针对你当前问题所做的综合推导，并非全部来自某篇原文。
Google Drive 中的 literature_index 路径本轮未能成功解析，Unsorted 列表存在不完整提示，部分文件只能依据文件名确认。没有修改你的 Research 文献库。
从实际研发顺序上，我建议下一轮实验先不增加神经网络规模，甚至暂时不增加大规模随机工况。先用纯解析优化主动寻找跨类别物理双胞胎，再针对这些双胞胎研究宽带信息究竟能够消除多少歧义。 这是连接两篇论文、检验研究原创性，并避免在已经接近性能饱和的问题上重复造轮子的最有效路径。*这个agent 当时drive出故障了 然后下载不好