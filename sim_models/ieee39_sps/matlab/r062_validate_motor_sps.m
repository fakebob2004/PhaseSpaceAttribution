function report = r062_validate_motor_sps(reuse_cached, output_dir, gate_json_path)
% Validate Submodule B (r062_add_motor_sps.m) across hard gates G-MOT-1..3
% Emit native traces and a preliminary MATLAB check. The independent Python
% scorer publishes r062_motor_gate.json from the retained native recordings.
arguments
    reuse_cached (1,1) logical = false
    output_dir char = fullfile(fileparts(fileparts(mfilename('fullpath'))), 'outputs_gates')
    gate_json_path char = ''
end

here = fileparts(mfilename('fullpath'));
r062_dir = fileparts(here);
addpath(here);
if isempty(gate_json_path)
    gate_json_path = fullfile(output_dir, 'matlab_motor_screening.json');
end
if ~isfolder(output_dir), mkdir(output_dir); end

p = jsondecode(fileread(fullfile(r062_dir, 'tb736_parameters.json')));
ac = jsondecode(fileread(fullfile(r062_dir, 'tb736_ac_result.json')));
f_hz = p.frequency_hz;
dt = 20e-6;
motor_buses = [3 4 8 15 16 20 25 26];

fprintf('=== Running G-MOT-1: Full-Grid 8-Motor Unperturbed Steady State (0.50 s) ===\n');
spec_m1 = struct('mode','steady','stop_s',0.50,'dt',dt, ...
    'model_name','R062_MOT_G1', ...
    'motor_loads',struct('buses',motor_buses,'gamma',0.50,'H_s',0.50,'torque_mode','quadratic'));
m1_dest = fullfile(output_dir, 'mot_g1_steady_raw.mat');
if reuse_cached && isfile(m1_dest)
    tmp_m1 = load(m1_dest, 'res');
    res_m1 = tmp_m1.res;
else
    res_m1 = run_grid_case(p, ac, spec_m1, m1_dest);
end
m1 = eval_mot1(res_m1, p, motor_buses, f_hz);
fprintf('G-MOT-1: pass=%d | V_drift=%.2e pu | w0=[%.4f, %.4f] pu | w_ptp=%.2e pu\n', ...
    m1.passed, m1.max_v_drift_pu, m1.min_w0_pu, m1.max_w0_pu, m1.max_w_ptp_pu);

fprintf('=== Running G-MOT-2: Saddle-Node Bifurcation Pair (15-16 ABCG 0.01 ohm) ===\n');
% Both arms use the same topology, inception and stop clock.
spec_fast = make_15_16_spec('R062_MOT_G2_FAST', motor_buses, 0.55, 0.35, 0.28, false, dt);
res_fast = run_grid_case(p, ac, spec_fast, fullfile(output_dir, 'mot_g2_fast80_raw.mat'));
m2_fast = eval_mot_event(res_fast, p, motor_buses, 0.20, 0.28, f_hz);
fprintf('  Fast (80 ms): w_min=%.4f, w_end_min=%.4f, V_end_min=%.4f, stalled=%d\n', ...
    m2_fast.min_speed_pu, m2_fast.min_end_speed_pu, m2_fast.min_end_v_pu, m2_fast.stalled_count);

% Slow clearing (220 ms: 0.20 -> 0.42 s, matches PSCAD V01)
spec_slow = make_15_16_spec('R062_MOT_G2_SLOW', motor_buses, 0.55, 0.35, 0.42, false, dt);
m2_slow_dest = fullfile(output_dir, 'mot_g2_slow220_raw.mat');
res_slow = run_grid_case(p, ac, spec_slow, m2_slow_dest);
m2_slow = eval_mot_event(res_slow, p, motor_buses, 0.20, 0.42, f_hz);
fprintf('  Slow (220 ms): w_min=%.4f, w_end_min=%.4f, V_end_min=%.4f, fidvr_dur=%.3f s, stalled=%d\n', ...
    m2_slow.min_speed_pu, m2_slow.min_end_speed_pu, m2_slow.min_end_v_pu, m2_slow.fidvr_below_090_s, m2_slow.stalled_count);

% UV Contactor Shed interface test (220 ms fault + UV trip at <0.78 pu for 150 ms)
spec_uv = make_15_16_spec('R062_MOT_G2_UV', motor_buses, 0.55, 0.35, 0.42, true, dt);
m2_uv_dest = fullfile(output_dir, 'mot_g2_uv_shed_raw.mat');
if reuse_cached && isfile(m2_uv_dest)
    tmp_uv = load(m2_uv_dest, 'res');
    res_uv = tmp_uv.res;
else
    res_uv = run_grid_case(p, ac, spec_uv, m2_uv_dest);
end
m2_uv = eval_mot_uv(res_uv, p, motor_buses, 0.42, f_hz);
fprintf('  UV shed: tripped_buses=%d, V_end_min=%.4f (vs no-shed %.4f)\n', ...
    m2_uv.tripped_count, m2_uv.min_end_v_pu, m2_slow.min_end_v_pu);

spec_healthy = spec_fast;
spec_healthy.model_name = 'R062_MOT_G2_HEALTHY';
spec_healthy.fault_type = '';
spec_healthy.fault_times_s = [];
res_healthy = run_grid_case(p, ac, spec_healthy, fullfile(output_dir, 'mot_g2_healthy80_raw.mat'));
m2_healthy = eval_mot_event(res_healthy, p, motor_buses, 0.20, 0.28, f_hz);

g2_fast_ok = (m2_fast.min_end_speed_pu > 0.95) && (m2_fast.min_end_v_pu > 0.94);
g2_slow_ok = (m2_slow.stalled_count >= 2 && m2_slow.stalled_count <= 6) && ...
    (m2_slow.fidvr_below_090_s > 0.50);
g2_uv_ok   = (m2_uv.tripped_count >= 1) && (m2_uv.min_end_v_pu > m2_slow.min_end_v_pu);
g2_pass = g2_fast_ok && g2_slow_ok && g2_uv_ok;

fprintf('=== Running G-MOT-3: Cross-Simulator Alignment vs PSCAD V01 ===\n');
pscad_ref_path = fullfile(fileparts(r062_dir), '..', 'pscad', 'val_motor_closure_qa.json');
pscad = jsondecode(fileread(pscad_ref_path));
v01 = pscad.cases(1);
assert(strcmp(v01.case_id, 'V01_motor_stall_15_16_ABCG_220ms'));
pscad_w0 = mean([v01.motor_response.motors.prefault_mean_pu]);
sps_w0 = m2_slow.prefault_mean_speed_pu;
slip_dev = abs(sps_w0 - pscad_w0);
m3_pass = (slip_dev < 0.005) && (m2_slow.stalled_count >= 2) && (m2_slow.min_speed_pu < 0.60);
fprintf('G-MOT-3: pass=%d | SPS w0=%.4f vs PSCAD %.4f (diff=%.5f) | SPS min_w=%.4f (stalled=%d) vs PSCAD %.4f (stalled=%d)\n', ...
    m3_pass, sps_w0, pscad_w0, slip_dev, m2_slow.min_speed_pu, m2_slow.stalled_count, ...
    v01.motor_response.min_speed_pu, v01.motor_response.stalled_count);

report = struct( ...
    'schema', 'r062.motor_gate.v1', ...
    'all_passed', m1.passed && g2_pass && m3_pass, ...
    'G_MOT_1', m1, ...
    'G_MOT_2', struct('passed', g2_pass, 'fast_ok', g2_fast_ok, 'slow_ok', g2_slow_ok, ...
        'uv_ok', g2_uv_ok, 'fast', m2_fast, 'slow', m2_slow, 'uv_shed', m2_uv, 'healthy', m2_healthy), ...
    'G_MOT_3', struct('passed', m3_pass, 'sps_prefault_w0_pu', sps_w0, ...
        'pscad_prefault_w0_pu', pscad_w0, 'slip_dev_pu', slip_dev, ...
        'sps_min_speed_pu', m2_slow.min_speed_pu, 'pscad_min_speed_pu', v01.motor_response.min_speed_pu, ...
        'sps_stalled_count', m2_slow.stalled_count, 'pscad_stalled_count', v01.motor_response.stalled_count, ...
        'sps_stalled_buses', m2_slow.stalled_buses, 'pscad_stalled_buses', v01.motor_response.stalled_buses'));

fid = fopen(gate_json_path, 'w');
assert(fid >= 0, 'Cannot open gate json: %s', gate_json_path);
fwrite(fid, jsonencode(report, 'PrettyPrint', true));
fclose(fid);
fprintf('Saved %s (all_passed=%d)\n', gate_json_path, report.all_passed);
end

function spec = make_15_16_spec(model_name, motor_buses, gamma, h_s, t_clear, uv_on, dt)
sw = [ ...
    struct('bus',15,'initial_state','closed','phases',[1 1 1],'times_s',t_clear), ...
    struct('bus',16,'initial_state','closed','phases',[1 1 1],'times_s',t_clear)];
uv_cfg = struct('enabled', uv_on, 'v_pickup_pu', 0.78, 'delay_s', 0.15);
spec = struct('mode','corridor_contact','stop_s',1.20,'dt',dt, ...
    'model_name',model_name,'corridor',[15 16],'fraction',0.50, ...
    'fault_type','ABCG','ohms',0.01,'fault_times_s',[0.20, t_clear + 0.05], ...
    'terminal_switches',sw,'monitored_ports',[15 16; 16 15], ...
    'inspection_buses',motor_buses, ...
    'motor_loads',struct('buses',motor_buses,'gamma',gamma,'H_s',h_s, ...
        'torque_mode','quadratic','uv_shed',uv_cfg));
end

function res = run_grid_case(p, ac, spec, dest)
[model, meta] = r062_build_sps_ext(p, ac, spec);
cleanup = onCleanup(@() close_system(model, 0));
out = sim(model);
keys = sort(out.who());
res = struct();
for k = 1:numel(keys)
    sig = out.get(keys{k});
    if isa(sig, 'timeseries')
        if ~isfield(res, 't_s'), res.t_s = sig.Time(:); end
        assert(isequal(sig.Time(:), res.t_s), 'Clock differs for %s.', keys{k});
        res.(keys{k}) = squeeze(sig.Data);
    end
end
res.meta = meta;
save(dest, 'res', 'spec', 'meta', '-v7');
end

function m = eval_mot1(res, p, motor_buses, f_hz)
t = res.t_s;
c1 = t < (1/f_hz - 1e-12);
early = t >= 0.10 & t < (0.10 + 1/f_hz - 1e-12);
late = t >= (t(end) - 1/f_hz - 1e-12);
max_v_drift = 0;
c1_drift = 0;
vbase_345 = 345e3 * sqrt(1/3);
for bus = 1:39
    if p.buses(bus).kv ~= 345, continue; end
    v1 = res.(sprintf('v_bus_%d_1', bus));
    v2 = res.(sprintf('v_bus_%d_2', bus));
    v3 = res.(sprintf('v_bus_%d_3', bus));
    rms_sq = (v1.^2 + v2.^2 + v3.^2) / 3.0;
    v_c1 = sqrt(mean(rms_sq(c1))) / vbase_345;
    v_e  = sqrt(mean(rms_sq(early))) / vbase_345;
    v_l  = sqrt(mean(rms_sq(late))) / vbase_345;
    max_v_drift = max(max_v_drift, abs(v_l - v_e));
    c1_drift    = max(c1_drift,    abs(v_l - v_c1));
end
w0s = zeros(1, numel(motor_buses));
ptps = zeros(1, numel(motor_buses));
for k = 1:numel(motor_buses)
    w = res.(sprintf('motor_speed_%d', motor_buses(k)));
    w0s(k) = mean(w);
    ptps(k) = max(w) - min(w);
end
passed = (max_v_drift < 1e-4) && all(w0s >= 0.985 & w0s <= 0.990) && (max(ptps) < 1e-4);
m = struct('passed', passed, 'max_v_drift_pu', max_v_drift, ...
    'c1_to_last_345kv_rms_drift_pu', c1_drift, ...
    'min_w0_pu', min(w0s), 'max_w0_pu', max(w0s), 'max_w_ptp_pu', max(ptps), ...
    'per_bus_w0_pu', w0s, 'per_bus_ptp_pu', ptps);
end

function m = eval_mot_event(res, p, motor_buses, t_fault, t_clear, f_hz)
t = res.t_s;
pre = t >= 0.05 & t < t_fault;
post_end = t >= t(end) - 0.10;
w0_list = zeros(1, numel(motor_buses));
w_min_list = zeros(1, numel(motor_buses));
w_end_list = zeros(1, numel(motor_buses));
for k = 1:numel(motor_buses)
    w = res.(sprintf('motor_speed_%d', motor_buses(k)));
    w0_list(k) = mean(w(pre));
    w_min_list(k) = min(w(t >= t_fault));
    w_end_list(k) = mean(w(post_end));
end
stalled_mask = w_min_list < 0.60 & w_end_list < 0.60;
stalled_buses = motor_buses(stalled_mask);

% Compute 1-cycle sliding RMS of rated bus voltages on motor_buses
v_end_list = zeros(1, numel(motor_buses));
step_samp = max(1, round(0.005 / mean(diff(t))));
win_samp = max(1, round((1/f_hz) / mean(diff(t))));
t_post_grid = (t_clear+1/f_hz:0.005:t(end));
v_rms_mat = zeros(numel(t_post_grid), numel(motor_buses));
for k = 1:numel(motor_buses)
    b = motor_buses(k);
    vbase = p.buses(b).kv * 1e3 * sqrt(1/3); % per-bus phase-to-ground RMS base
    v1 = res.(sprintf('v_bus_%d_1', b));
    v2 = res.(sprintf('v_bus_%d_2', b));
    v3 = res.(sprintf('v_bus_%d_3', b));
    v_end_list(k) = sqrt(mean((v1(post_end).^2 + v2(post_end).^2 + v3(post_end).^2)/3)) / vbase;
    for j = 1:numel(t_post_grid)
        idx_hi = find(t <= t_post_grid(j), 1, 'last');
        idx_lo = max(1, idx_hi - win_samp + 1);
        v_rms_mat(j, k) = sqrt(mean((v1(idx_lo:idx_hi).^2 + v2(idx_lo:idx_hi).^2 + v3(idx_lo:idx_hi).^2)/3)) / vbase;
    end
end
min_v_trace = min(v_rms_mat, [], 2);
% Longest continuous low-voltage period after a completely post-clear window.
below_spans = diff(find(diff([false; min_v_trace < 0.90; false]) ~= 0));
fidvr_s = max([0; below_spans(1:2:end) - 1]) * 0.005;

m = struct('prefault_mean_speed_pu', mean(w0_list), ...
    'min_speed_pu', min(w_min_list), ...
    'min_end_speed_pu', min(w_end_list), ...
    'min_end_v_pu', min(v_end_list), ...
    'fidvr_below_090_s', fidvr_s, ...
    'stalled_count', nnz(stalled_mask), ...
    'stalled_buses', stalled_buses, ...
    'per_bus_min_speed', w_min_list, ...
    'per_bus_end_speed', w_end_list, ...
    'per_bus_end_v_pu', v_end_list);
end

function m = eval_mot_uv(res, p, motor_buses, t_clear, ~)
t = res.t_s;
post_end = t >= t(end) - 0.10;
tripped = false(1, numel(motor_buses));
v_end_list = zeros(1, numel(motor_buses));
for k = 1:numel(motor_buses)
    b = motor_buses(k);
    vbase = p.buses(b).kv * 1e3 * sqrt(1/3);
    im = res.(sprintf('i_motor_B%d', b));
    if max(abs(im(post_end, :)), [], 'all') < 5.0
        tripped(k) = true;
    end
    v1 = res.(sprintf('v_bus_%d_1', b));
    v2 = res.(sprintf('v_bus_%d_2', b));
    v3 = res.(sprintf('v_bus_%d_3', b));
    v_end_list(k) = sqrt(mean((v1(post_end).^2 + v2(post_end).^2 + v3(post_end).^2)/3)) / vbase;
end
m = struct('tripped_count', nnz(tripped), 'tripped_buses', motor_buses(tripped), ...
    'min_end_v_pu', min(v_end_list), 'per_bus_end_v_pu', v_end_list);
end

function ph = fit_phasor_mat(t, y, f)
a = 2 * pi * f * t;
A = [cos(a), sin(a), ones(size(a))];
coef = A \ y;
ph = coef(1,:) - 1i * coef(2,:);
end
