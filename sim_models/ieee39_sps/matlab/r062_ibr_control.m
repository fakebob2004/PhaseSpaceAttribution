function r062_ibr_control(block)
% Discrete Level-2 MATLAB S-Function for pluggable native SPS IBR control.
% Supports two standard modes on a unified 20 us discrete electrical interface:
%   1) 'gfl_tb736': 60 Hz DSOGI-PLL + DC-link/chopper + dq current loop + LVRT
%      reactive priority (U+ < 0.90 pu, Kq = 2.0) + neg_seq_mode ('suppress'|'inject').
%   2) 'gfm_c1': 60 Hz P-f / Q-V droop + MYVSC anti-latching supervisor/Pr pullback
%      + cascaded V-I control with limiter_mode ('dynamic_vi'|'circular').
%
% Inputs:
%   port 1: V_pcc_abc [3] (SI V, phase-to-ground at LV PCC)
%   port 2: I_pcc_abc [3] (SI A, positive from LCL into step-up transformer)
% Outputs:
%   port 1: V_conv_abc [3] (SI V, phase-to-ground converter terminal reference)
%   port 2: telemetry  [8] ([P_pu, Q_pu, V_pos_pu, I_mag_pu, Vdc_pu, Z_VI_pu, limit_ratio, freq_pu])
setup(block);
end

function setup(block)
block.NumDialogPrms = 1;
block.NumInputPorts = 2;
block.NumOutputPorts = 2;
for k = 1:2
    block.InputPort(k).Dimensions = 3;
    block.InputPort(k).DatatypeID = 0;
    block.InputPort(k).Complexity = 'Real';
    block.InputPort(k).DirectFeedthrough = false;
end
block.OutputPort(1).Dimensions = 3;
block.OutputPort(1).DatatypeID = 0;
block.OutputPort(1).Complexity = 'Real';
block.OutputPort(2).Dimensions = 8;
block.OutputPort(2).DatatypeID = 0;
block.OutputPort(2).Complexity = 'Real';

cfg = block.DialogPrm(1).Data;
block.SampleTimes = [cfg.dt 0];
block.SimStateCompliance = 'DefaultSimState';
block.RegBlockMethod('PostPropagationSetup',@storage);
block.RegBlockMethod('InitializeConditions',@initialize);
block.RegBlockMethod('Outputs',@outputs);
block.RegBlockMethod('Update',@update);
end

function storage(block)
block.NumDworks = 1;
block.Dwork(1).Name = 'state';
block.Dwork(1).Dimensions = 40;
block.Dwork(1).DatatypeID = 0;
block.Dwork(1).Complexity = 'Real';
block.Dwork(1).UsedAsDiscState = true;
end

function initialize(block)
c = block.DialogPrm(1).Data;
% State layout (40 reals):
%  1..3   : V_conv_abc output (SI V)
%  4..11  : telemetry [P_pu, Q_pu, V_pos_pu, I_mag_pu, Vdc_pu, Z_VI_pu, limit_ratio, freq_pu]
% 12..15  : SOGI voltage states [va_p, qva_p, vb_p, qvb_p] (pu)
% 16..19  : SOGI current states [ia_p, qia_p, ib_p, qib_p] (pu)
% 20..21  : PLL [theta_rad, pll_int_rad_s]
% 22..25  : Inner current PI integrators [int_id1, int_iq1, int_id2, int_iq2] (pu)
% 26..27  : Outer GFL / GFM states [vdc2_pu2, int_q_or_vq]
% 28..30  : Filtered [P_filt_pu, Q_filt_pu, V_mag_filt_pu]
% 31..32  : [gfm_fault_flag_and_dwell / p_r_pu, vi_state_pu / p_rec_pu]
% 33..36  : Fast 1.2 ms LPF dq states [vd_fast, vq_fast, id_fast, iq_fast]
% 37..38 : 10 ms LPF negative-sequence voltage feedforward [vd_n_lpf, vq_n_lpf]
% 39     : Fast downward-tracking voltage envelope v_env (GFM dynamic ceiling)
% 40     : normalized GFM DC energy (Vdc^2)
x = zeros(40,1);
x(40) = 1.0;

theta0 = deg2rad(c.v_angle_deg);
vpk0 = c.v_pu;
va0 = vpk0 * sin(theta0);
vb0 = -vpk0 * cos(theta0);
ipk0 = c.i_pcc0_pu;
ia0 = abs(ipk0) * sin(angle(ipk0));
ib0 = -abs(ipk0) * cos(angle(ipk0));

e0 = c.e_conv0_pu;
e_pk = abs(e0);
e_ang = angle(e0);
x(1:3) = e_pk * c.v_pk_base * sin(e_ang + [0; -2*pi/3; 2*pi/3]);

% Compute initial dq quantities in frame aligned with theta0
i_dq0 = ipk0 * exp(-1j * theta0);
e_dq0 = e0 * exp(-1j * theta0);
v_dq0 = vpk0; % aligned to d-axis

x(4:11) = [c.p0_pu; c.q0_pu; c.v_pu; abs(ipk0); 1.0; 0.0; 1.0; 1.0];
x(12:15) = [va0; -vb0; vb0; -va0];
% Check: qv_a = -vpk*cos(theta0) = vb0, qv_b = -vpk*sin(theta0) = -va0
x(12:15) = [va0; vb0; vb0; -va0];
x(16:19) = [ia0; ib0; ib0; -ia0];
x(20:21) = [mod(theta0, 2*pi); 0.0];

if strcmp(c.mode, 'gfl_tb736')
    % Feedforward uses V_pcc + R_eq*I -/+ w*L_eq*I so steady-state PI integrator starts at 0
    % (except small capacitor/LCL mismatch absorbed cleanly by integrator)
    x(22) = real(e_dq0) - (real(v_dq0) + c.r_eq_pu*real(i_dq0) - c.x_eq_pu*imag(i_dq0));
    x(23) = imag(e_dq0) - (imag(v_dq0) + c.r_eq_pu*imag(i_dq0) + c.x_eq_pu*real(i_dq0));
    x(24:25) = [0; 0];
    x(26) = 1.0; % Vdc^2
    x(27) = imag(i_dq0); % Q-loop integral starts at iq0
    x(28:30) = [c.p0_pu; c.q0_pu; c.v_pu];
    x(31) = c.p0_pu; % p_ref_ramp
    x(32) = 0.0;     % lvrt_active
    x(33:36) = [real(v_dq0); imag(v_dq0); real(i_dq0); imag(i_dq0)];
    x(39) = c.v_pu;
else
    % 'gfm_c1': Virtual Admittance GFM + MYVSC supervisor/Pr pullback + Dynamic VI / Circular limiter
    % Compute initial virtual EMF E_gfm0 = V_dq0 + Z_v * I_dq0 in grid-aligned frame
    z_v = complex(c.r_v_pu, c.x_v_pu);
    e_gfm_dq0 = v_dq0 + z_v * i_dq0;
    delta_rel0 = angle(e_gfm_dq0);
    x(20) = mod(theta0 + delta_rel0, 2*pi); % theta_gfm = angle of internal EMF
    x(21) = abs(e_gfm_dq0);                 % E_mag_0 (nominal internal EMF magnitude)
    x(22:23) = [0; 0];                      % unused voltage loop states
    x(24) = real((e_dq0 - (v_dq0 + complex(c.r_eq_pu, c.x_eq_pu)*i_dq0)) * exp(-1j * delta_rel0));
    x(25) = imag((e_dq0 - (v_dq0 + complex(c.r_eq_pu, c.x_eq_pu)*i_dq0)) * exp(-1j * delta_rel0));
    x(26) = 0.0; % supervisor fault state (0=normal, 1=fault)
    x(27) = 0.0; % clear dwell timer (s)
    x(28:30) = [c.p0_pu; c.q0_pu; c.v_pu];
    x(31) = c.p0_pu; % P_r
    x(32) = 0.0;     % vi_scale in [0, 1]
    v_gfm0 = v_dq0 * exp(-1j * delta_rel0);
    i_gfm0 = i_dq0 * exp(-1j * delta_rel0);
    x(33:36) = [real(v_gfm0); imag(v_gfm0); real(i_gfm0); imag(i_gfm0)];
    x(39) = c.v_pu;
end
block.Dwork(1).Data = x;
end

function outputs(block)
x = block.Dwork(1).Data;
block.OutputPort(1).Data = x(1:3);
block.OutputPort(2).Data = x(4:11);
end

function update(block)
c = block.DialogPrm(1).Data;
x = block.Dwork(1).Data;
dt = c.dt;
w0 = 2 * pi * c.f_hz;

v_abc = block.InputPort(1).Data / c.v_pk_base;
i_abc = block.InputPort(2).Data / c.i_pk_base;

% Amplitude-invariant Clarke transform
c_a = (2/3) * [1, -0.5, -0.5];
c_b = (2/3) * [0, sqrt(3)/2, -sqrt(3)/2];
va = c_a * v_abc;  vb = c_b * v_abc;
ia = c_a * i_abc;  ib = c_b * i_abc;

% Update DSOGI filters (Tustin trapezoidal integration)
[va_s, qva_s] = sogi_step(va, x(12), x(13), w0, 1.414213562373095, dt);
[vb_s, qvb_s] = sogi_step(vb, x(14), x(15), w0, 1.414213562373095, dt);
[ia_s, qia_s] = sogi_step(ia, x(16), x(17), w0, 1.414213562373095, dt);
[ib_s, qib_s] = sogi_step(ib, x(18), x(19), w0, 1.414213562373095, dt);
x(12:15) = [va_s; qva_s; vb_s; qvb_s];
x(16:19) = [ia_s; qia_s; ib_s; qib_s];

% Positive and negative sequence alpha-beta components
va_p = 0.5 * (va_s - qvb_s);  vb_p = 0.5 * (qva_s + vb_s);
va_n = 0.5 * (va_s + qvb_s);  vb_n = 0.5 * (-qva_s + vb_s);
ia_p = 0.5 * (ia_s - qib_s);  ib_p = 0.5 * (qia_s + ib_s);
ia_n = 0.5 * (ia_s + qib_s);  ib_n = 0.5 * (-qia_s + ib_s);

u_pos_mag = hypot(va_p, vb_p);
i_pos_mag = hypot(ia_p, ib_p);

% Fast 0.35 ms LPF positive-sequence dq components at current theta
% Subtracting DSOGI negative sequence (ia_n, ib_n) removes 120 Hz ripple during unbalanced
% faults while keeping zero DSOGI delay on balanced/3-phase steps.
theta = x(20);
st = sin(theta); ct = cos(theta);
if hypot(va_n, vb_n) > 0.05
    va_pos_inst = va - va_n; vb_pos_inst = vb - vb_n;
    ia_pos_inst = ia - ia_n; ib_pos_inst = ib - ib_n;
else
    va_pos_inst = va; vb_pos_inst = vb;
    ia_pos_inst = ia; ib_pos_inst = ib;
end
vd_raw =  va_pos_inst * st - vb_pos_inst * ct;
vq_raw =  va_pos_inst * ct + vb_pos_inst * st;
id_raw =  ia_pos_inst * st - ib_pos_inst * ct;
iq_raw =  ia_pos_inst * ct + ib_pos_inst * st;
if strcmp(c.mode, 'gfl_tb736')
    tau_fast = 0.0008;
    tau_v = tau_fast;
else
    tau_fast = 0.0012;
    if hypot(vd_raw, vq_raw) < 0.50
        tau_v = 0.00025;
    else
        tau_v = tau_fast;
    end
end
a_vfast = dt / (tau_v + dt);
a_fast = dt / (tau_fast + dt);
x(33) = x(33) + a_vfast * (vd_raw - x(33));
x(34) = x(34) + a_vfast * (vq_raw - x(34));
x(35) = x(35) + a_fast * (id_raw - x(35));
x(36) = x(36) + a_fast * (iq_raw - x(36));
vd_inst = x(33); vq_inst = x(34);
id_inst = x(35); iq_inst = x(36);

% Positive/negative-sequence dq components from DSOGI (for PLL, U+, power, neg-seq outer)
vd_p =  va_p * st - vb_p * ct;
vq_p =  va_p * ct + vb_p * st;
id_p =  ia_p * st - ib_p * ct;
iq_p =  ia_p * ct + ib_p * st;

vd_n =  va_n * st + vb_n * ct;
vq_n =  va_n * ct - vb_n * st;
id_n =  ia_n * st + ib_n * ct;
iq_n =  ia_n * ct - ib_n * st;
a_vff2 = dt / (0.010 + dt);
x(37) = x(37) + a_vff2 * (vd_n - x(37));
x(38) = x(38) + a_vff2 * (vq_n - x(38));

% Instantaneous power (positive-sequence smoothed for outer loop)
p_inst = vd_p * id_p + vq_p * iq_p;
q_inst = vq_p * id_p - vd_p * iq_p;
a_pq = dt / (0.005 + dt);
x(28) = x(28) + a_pq * (p_inst - x(28));
x(29) = x(29) + a_pq * (q_inst - x(29));
a_v = dt / (0.001 + dt);
x(30) = x(30) + a_v * (hypot(vd_inst, vq_inst) - x(30));

i_mag_total = hypot(id_p, iq_p) + hypot(id_n, iq_n);

if strcmp(c.mode, 'gfl_tb736')
    % --- DSOGI-PLL (with deep-sag freeze < 0.15 pu to avoid frequency runaway) ---
    if u_pos_mag > 0.15
        err_pll = vq_p / max(u_pos_mag, 0.15);
        kp_pll = 10.0;
        ki_pll = 50.0;
        pll_int = min(max(x(21) + ki_pll * dt * err_pll, -2*pi*5), 2*pi*5);
        dw_pll = min(max(kp_pll * err_pll + pll_int, -2*pi*5), 2*pi*5);
    else
        pll_int = x(21);
        dw_pll = 0.0;
    end
    w_est = w0 + dw_pll;
    x(20) = mod(theta + w_est * dt, 2*pi);
    x(21) = pll_int;

    % --- DC-link dynamics + Braking Chopper ---
    vdc2 = max(0.25, x(26));
    vdc = sqrt(vdc2);
    % DC-link receives P_ref (clamped or backed off slightly during deep fault) + chopper protects overvoltage
    p_chop = 0.0;
    if vdc > 1.06
        p_chop = 25.0 * (vdc - 1.06);
    end
    p_in = c.p0_pu;
    h_dc = 0.04;
    vdc2_next = min(max(vdc2 + (dt / h_dc) * (p_in - p_inst - p_chop), 0.36), 1.44);
    x(26) = vdc2_next;
    vdc_next = sqrt(vdc2_next);

    % --- Outer Power / LVRT Reference ---
    i_max = c.i_max_pu; % e.g. 1.18 pu
    lvrt_prev = x(32) > 0.5;
    if lvrt_prev
        lvrt = u_pos_mag < 0.92;
    else
        lvrt = u_pos_mag < 0.90;
    end
    x(32) = double(lvrt);

    if lvrt
        % Reactive priority: dIq = -Kq * (0.90 - U+) (inductive Q injection -> negative iq)
        iq_pre = -c.q0_pu / max(c.v_pu, 0.8);
        iq1_ref = iq_pre - c.kq_lvrt * (0.90 - u_pos_mag);
        iq1_ref = min(max(iq1_ref, -i_max), i_max);
        id1_max = sqrt(max(0.0, i_max^2 - iq1_ref^2));
        % Active current during LVRT tracks P_ref / max(U+, 0.2), clamped to id1_max
        id1_want = c.p0_pu / max(u_pos_mag, 0.25);
        id1_ref = min(max(id1_want, -id1_max), id1_max);
        x(27) = iq1_ref;
        x(31) = max(0.0, p_inst);
    else
        % Smooth post-fault P recovery ramp (tau ~ 25 ms)
        a_rec = dt / (0.025 + dt);
        x(31) = x(31) + a_rec * (c.p0_pu - x(31));
        % P/Q PI outer loops in normal operation (cleanly damped)
        p_err = (x(31) + 1.2 * (vdc_next - 1.0)) - x(28);
        id1_ref = (x(31) + 1.2 * (vdc_next - 1.0) + 0.3 * p_err) / max(u_pos_mag, 0.80);
        % Q PI outer loop
        q_err = c.q0_pu - x(29);
        % At a 1 pu PCC the Q-loop integral corner is about 25 s^-1.
        % Settle the initialization error ahead of the 0.20 s acceptance window.
        kp_q = 0.30; ki_q = 25.0;
        iq_int = min(max(x(27) - ki_q * dt * q_err, -i_max), i_max);
        iq1_ref = min(max(iq_int - kp_q * q_err, -i_max), i_max);
        x(27) = iq_int;
        % Circular limit on positive sequence first
        imag1 = hypot(id1_ref, iq1_ref);
        if imag1 > i_max
            scale1 = i_max / imag1;
            id1_ref = id1_ref * scale1;
            iq1_ref = iq1_ref * scale1;
        end
    end

    % --- Negative Sequence Current Reference ---
    if strcmp(c.neg_seq_mode, 'inject')
        % I2* = -j * K2 * U2 -> id2* = K2 * vq_n, iq2* = -K2 * vd_n
        id2_ref =  c.k2_neg * vq_n;
        iq2_ref = -c.k2_neg * vd_n;
    else
        id2_ref = 0.0;
        iq2_ref = 0.0;
    end
    % Respect combined peak budget I_1 + I_2 <= I_max (cap I_2 at 0.55*I_max to prevent converter clipping)
    imag1 = hypot(id1_ref, iq1_ref);
    imag2 = hypot(id2_ref, iq2_ref);
    if strcmp(c.neg_seq_mode, 'inject') && imag2 > 0
        avail2 = 0.45 * i_max;
        if imag2 > avail2
            s2 = avail2 / imag2;
            id2_ref = id2_ref * s2;
            iq2_ref = iq2_ref * s2;
            imag2 = avail2;
        end
        avail1 = max(0.0, i_max - imag2);
        if imag1 > avail1 && imag1 > 0
            s1 = avail1 / imag1;
            id1_ref = id1_ref * s1;
            iq1_ref = iq1_ref * s1;
        end
    end

    % --- Decoupled Positive & Negative Sequence Inner Current Controllers ---
    kp_i = 0.25;
    ki_i = 25.0;
    err_d = id1_ref - id_inst;
    err_q = iq1_ref - iq_inst;
    ed1_raw = vd_inst + c.r_eq_pu * id_inst - c.x_eq_pu * iq_inst + kp_i * err_d + x(22);
    eq1_raw = vq_inst + c.r_eq_pu * iq_inst + c.x_eq_pu * id_inst + kp_i * err_q + x(23);

    u_neg_mag = hypot(vd_n, vq_n);
    if u_neg_mag > 0.03
        kp_i2 = 0.35;
        ki_i2 = 25.0;
        err_d2 = id2_ref - id_n;
        err_q2 = iq2_ref - iq_n;
        ed2_raw = x(37) + c.r_eq_pu * id_n - c.x_eq_pu * iq_n + kp_i2 * err_d2 + x(24);
        eq2_raw = x(38) + c.r_eq_pu * iq_n + c.x_eq_pu * id_n + kp_i2 * err_q2 + x(25);
    else
        ki_i2 = 25.0;
        err_d2 = 0.0;
        err_q2 = 0.0;
        ed2_raw = 0.0;
        eq2_raw = 0.0;
        x(24) = 0.99 * x(24);
        x(25) = 0.99 * x(25);
    end

    % Anti-windup clamping at converter ceiling (1.35 pu)
    emag = hypot(ed1_raw, eq1_raw) + hypot(ed2_raw, eq2_raw);
    e_ceil = 1.35;
    if emag > e_ceil
        sc = e_ceil / emag;
        ed1 = ed1_raw * sc; eq1 = eq1_raw * sc;
        ed2 = ed2_raw * sc; eq2 = eq2_raw * sc;
    else
        ed1 = ed1_raw; eq1 = eq1_raw;
        ed2 = ed2_raw; eq2 = eq2_raw;
        x(22) = min(max(x(22) + ki_i * dt * err_d, -0.5), 0.5);
        x(23) = min(max(x(23) + ki_i * dt * err_q, -0.5), 0.5);
        if u_neg_mag > 0.03
            x(24) = min(max(x(24) + ki_i2 * dt * err_d2, -0.8), 0.8);
            x(25) = min(max(x(25) + ki_i2 * dt * err_q2, -0.8), 0.8);
        end
    end

    % Inverse Park to alpha-beta (pos + neg) then to abc
    theta_out = x(20);
    st_o = sin(theta_out); ct_o = cos(theta_out);
    ea_p =  ed1 * st_o + eq1 * ct_o;
    eb_p = -ed1 * ct_o + eq1 * st_o;
    ea_n =  ed2 * st_o + eq2 * ct_o;
    eb_n =  ed2 * ct_o - eq2 * st_o;
    ea = ea_p + ea_n;
    eb = eb_p + eb_n;
    v_conv_pu = [ea; -0.5*ea + (sqrt(3)/2)*eb; -0.5*ea - (sqrt(3)/2)*eb];

    x(1:3) = v_conv_pu * c.v_pk_base;
    limit_ratio = min(1.0, i_max / max(i_mag_total, 1e-6));
    x(4:11) = [x(28); x(29); u_pos_mag; i_mag_total; vdc_next; 0.0; limit_ratio; w_est / w0];

else
    % --- Mode 2: 'gfm_c1' (Droop + MYVSC Supervisor/Pr Pullback + DVI/Circular Limiter) ---
    % Note: in GFM mode, x(20) is the internal GFM angle theta_gfm!
    % Project measurements into GFM frame (already done above since theta = x(20)!)
    i_peak_approx = i_pos_mag; % amplitude-invariant Clarke peak = 1 pu at rated

    % 1) MYVSC Operating-State Supervisor (with 5 ms clear dwell)
    in_fault = x(26) > 0.5;
    dwell = x(27);
    fault_enter = (x(30) < 0.80) || (i_peak_approx > 0.95 * c.i_max_pu);
    fault_exit_cond = (x(30) > 0.90) && (i_peak_approx < 0.80 * c.i_max_pu);
    if ~in_fault
        if fault_enter
            in_fault = true;
            dwell = 0.0;
        end
    else
        if fault_exit_cond
            dwell = dwell + dt;
            if dwell >= 0.005
                in_fault = false;
                dwell = 0.0;
            end
        else
            dwell = 0.0;
        end
    end
    x(26) = double(in_fault);
    x(27) = dwell;

    % 2) Slow Active-Power Reference Pullback (MYVSC P_r)
    if in_fault
        p_target = 0.20 * c.p0_pu;
        tau_pr = 0.005;
    else
        p_target = c.p0_pu;
        tau_pr = 0.060;
    end
    p_r = x(31) + (dt / (tau_pr + dt)) * (p_target - x(31));
    x(31) = p_r;

    % 3) P-f and Q-V Droop (generates internal frequency w_gfm and internal EMF E_mag_ref)
    m_p = 0.03;
    m_q = 0.05;
    w_gfm = w0 * (1.0 + min(max(m_p * (p_r - x(28)), -0.05), 0.05));
    x(20) = mod(theta + w_gfm * dt, 2*pi);
    e_mag_ref = min(max(x(21) + m_q * (c.q0_pu - x(29)), 0.85), 1.20);

    % 4) Feedforward Dynamic Virtual Impedance (or disabled if limiter_mode == 'circular')
    vi_scale = x(32);
    dv_d = e_mag_ref - vd_inst;
    dv_q = 0.0       - vq_inst;
    i_base_mag = hypot(dv_d, dv_q) / hypot(c.r_v_pu, c.x_v_pu);
    if strcmp(c.limiter_mode, 'dynamic_vi')
        i_th = 0.95 * c.i_max_pu;
        i_full = 2.00 * c.i_max_pu;
        if i_base_mag > i_th
            vi_target = min(1.0, (i_base_mag - i_th) / max(i_full - i_th, 1e-3));
            tau_vi = 0.0005;
        else
            vi_target = 0.0;
            tau_vi = 0.020;
        end
        vi_scale = vi_scale + (dt / (tau_vi + dt)) * (vi_target - vi_scale);
        r_vi = vi_scale * c.r_vi_max_pu;
        x_vi = vi_scale * c.x_vi_max_pu;
        z_vi_pu = hypot(r_vi, x_vi);
    else
        vi_scale = 0.0;
        r_vi = 0.0;
        x_vi = 0.0;
        z_vi_pu = 0.0;
    end
    x(32) = vi_scale;

    % 5) Virtual Admittance Current Reference: I_ref = (E_gfm - V_pcc) / (Z_v + Z_vi)
    r_tot = c.r_v_pu + r_vi;
    x_tot = c.x_v_pu + x_vi;
    z2_tot = r_tot^2 + x_tot^2;
    id_ref_raw = ( r_tot * dv_d + x_tot * dv_q) / z2_tot;
    iq_ref_raw = (-x_tot * dv_d + r_tot * dv_q) / z2_tot;

    % Last-resort circular current limiter (primary limiter in 'circular' mode)
    i_ref_mag = hypot(id_ref_raw, iq_ref_raw);
    i_max = c.i_max_pu;
    if i_ref_mag > i_max
        limit_ratio = i_max / i_ref_mag;
        id_ref = id_ref_raw * limit_ratio;
        iq_ref = iq_ref_raw * limit_ratio;
    else
        limit_ratio = 1.0;
        id_ref = id_ref_raw;
        iq_ref = iq_ref_raw;
    end

    % DC energy on converter MVA base. Use measured PCC power as the
    % AC-side energy proxy, neglecting short LCL storage and losses.
    h_dc = 0.04;
    vdc = sqrt(max(0.0, x(40)));
    p_chop = 25.0 * max(0.0, vdc - 1.06);
    x(40) = max(0.0, x(40) + (dt / h_dc) * (c.p0_pu - p_inst - p_chop));
    vdc = sqrt(x(40));
    e_ceil = 1.35 * min(1.0, vdc);

    % 6) Instantaneous Inner Current Loop + Passive Zero-Vector Overcurrent Braking
    kp_i = 0.40;
    ki_i = 45.0;
    ei_d = id_ref - id_inst;
    ei_q = iq_ref - iq_inst;
    ed1_raw = vd_inst + c.r_eq_pu * id_inst - c.x_eq_pu * iq_inst + kp_i * ei_d + x(24);
    eq1_raw = vq_inst + c.r_eq_pu * iq_inst + c.x_eq_pu * id_inst + kp_i * ei_q + x(25);
    emag = hypot(ed1_raw, eq1_raw);
    i_raw_mag = hypot(id_raw, iq_raw);
    scale_brk = max(0.0, 1.0 - 2.5 * max(0.0, i_raw_mag - 1.15 * i_max));
    if emag > e_ceil
        sc = e_ceil / emag;
        ed1 = ed1_raw * sc * scale_brk; eq1 = eq1_raw * sc * scale_brk;
    else
        ed1 = ed1_raw * scale_brk; eq1 = eq1_raw * scale_brk;
        if scale_brk > 0.99
            x(24) = min(max(x(24) + ki_i * dt * (id_ref - id_inst), -0.5), 0.5);
            x(25) = min(max(x(25) + ki_i * dt * (iq_ref - iq_inst), -0.5), 0.5);
        end
    end

    theta_out = x(20);
    st_o = sin(theta_out); ct_o = cos(theta_out);
    ea =  ed1 * st_o + eq1 * ct_o;
    eb = -ed1 * ct_o + eq1 * st_o;
    v_conv_pu = [ea; -0.5*ea + (sqrt(3)/2)*eb; -0.5*ea - (sqrt(3)/2)*eb];

    x(1:3) = v_conv_pu * c.v_pk_base;
    x(4:11) = [x(28); x(29); u_pos_mag; i_mag_total; vdc; z_vi_pu; limit_ratio; w_gfm / w0];
end

block.Dwork(1).Data = x;
end

function [xp, qx] = sogi_step(u, xp0, qx0, w0, k, dt)
% Exact trapezoidal (Tustin) discretization of SOGI:
%   dxp/dt = w0*k*(u - xp) - w0*qx
%   dqx/dt = w0*xp
% Let h = 0.5*w0*dt.
h = 0.5 * w0 * dt;
rhs1 = xp0 + h * (k * (2*u - xp0) - qx0);
rhs2 = qx0 + h * xp0;
den = 1 + h * k + h^2;
xp = (rhs1 - h * rhs2) / den;
qx = rhs2 + h * xp;
end
