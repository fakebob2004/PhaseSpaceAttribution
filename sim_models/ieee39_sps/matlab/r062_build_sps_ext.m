function [model,meta] = r062_build_sps_ext(p,ac,spec)
% Derived phase-domain SPS builder extending r062_build_sps.m with pluggable
% native SPS IBR plants (spec.ibr_plants) and composite induction motors
% (spec.motor_loads), leaving frozen r062_build_sps.m untouched.
arguments
    p struct
    ac struct
    spec struct = struct()
end
% Keep the historical measurement contract without depending on the archive mount.
addpath(fullfile(fileparts(mfilename('fullpath')), 'sps_measurement'), '-end');
if ~isfield(spec,'mode'), spec.mode = 'steady'; end
if ~isfield(spec,'stop_s'), spec.stop_s = .25; end
if ~isfield(spec,'dt')
    spec.dt = 20e-6;
    if isfield(spec,'corridor') && isfield(spec,'fault_type') && ~isempty(spec.fault_type)
        edges = sort([[p.lines.from_bus]' [p.lines.to_bus]'],2);
        target = p.lines(ismember(edges,sort(spec.corridor(:))','rows'));
        assert(isscalar(target),'Fault corridor must be a unique CP line.');
        assert(isscalar(spec.fraction) && spec.fraction>0 && spec.fraction<1);
        modal_min = min(sqrt([target.x1_ohm_km target.x0_ohm_km].* ...
            [target.b1_us_km target.b0_us_km]*1e-6))/(2*pi*p.frequency_hz);
        max_dt = .8*target.length_km*min(spec.fraction,1-spec.fraction)*modal_min;
        spec.dt = spec.dt/max(1,ceil(spec.dt/max_dt));
    end
end
if ~isfield(spec,'saturation'), spec.saturation = false; end
if ~isfield(spec,'saturation_flux_init'), spec.saturation_flux_init = 'ac_midpoint'; end
if ~isfield(spec,'load_model'), spec.load_model = 'pq_initialized_rlc'; end
if ~isfield(spec,'load_filter_s'), spec.load_filter_s = 1e-4; end
if ~isfield(spec,'phase_reference_deg'), spec.phase_reference_deg = 90; end
if ~isfield(spec,'model_name') || isempty(spec.model_name)
    spec.model_name = 'R062_IEEE39_SPS_EXT';
end
assert(isscalar(spec.phase_reference_deg) && isfinite(spec.phase_reference_deg));

ibr_list = struct([]);
if isfield(spec,'ibr_plants') && ~isempty(spec.ibr_plants)
    ibr_list = spec.ibr_plants;
    if iscell(ibr_list), ibr_list = [ibr_list{:}]; end
    for idx = 1:numel(ibr_list)
        assert(ibr_list(idx).gen_bus ~= 39, 'B39 external equivalent must never be replaced with IBR.');
        assert(ibr_list(idx).alpha >= 0 && ibr_list(idx).alpha <= 1, 'IBR alpha must lie in [0, 1].');
    end
end

motor_cfg = [];
motor_buses = [];
if isfield(spec,'motor_loads') && ~isempty(spec.motor_loads)
    motor_cfg = spec.motor_loads;
    if isfield(motor_cfg,'buses') && ~isempty(motor_cfg.buses)
        motor_buses = double(motor_cfg.buses(:))';
    else
        motor_buses = [3 4 8 15 16 20 25 26];
    end
    assert(~any(ismember(motor_buses,[12 31])),'Motor buses must be transformed 25 kV LV load ports (not 12/31).');
end

f = p.frequency_hz;
sat_curve = [0 0; p.saturation.imag_pu(:) p.saturation.flux_pu(:)];
model = char(spec.model_name);
if bdIsLoaded(model), close_system(model,0); end
new_system(model);
set_param(model,'SolverType','Fixed-step','Solver','FixedStepDiscrete', ...
    'FixedStep',n(spec.dt),'StopTime',n(spec.stop_s),'ReturnWorkspaceOutputs','on', ...
    'SaveTime','off','SaveOutput','off');
meta = struct('time_step_s',spec.dt,'mode',spec.mode,'voltage_base_kv',[p.buses.kv], ...
    'saturation_enabled',spec.saturation,'load_model',spec.load_model, ...
    'load_filter_s',spec.load_filter_s,'machine_solver','Trapezoidal robust', ...
    'phase_reference_deg',spec.phase_reference_deg,'saturation_flux_init',spec.saturation_flux_init, ...
    'model_name',model);
libs = struct( ...
    'cp',r062_entry('spsDistributedParametersLineLib'), ...
    'two',r062_entry('spsThreePhaseTransformerTwoWindingsLib'), ...
    'three',r062_entry('spsThreePhaseTransformerThreeWindingsLib'), ...
    'dynamic_load',r062_entry('spsThreePhaseDynamicLoadLib'), ...
    'shunt',r062_entry('spsThreePhaseParallelRLCLoadLib'), ...
    'machine',r062_entry('spsSynchronousMachinepuStandardLib'), ...
    'breaker',r062_entry('spsThreePhaseBreakerLib'), ...
    'fault',r062_entry('spsThreePhaseFaultLib'), ...
    'voltage',r062_entry('spsVoltageMeasurementLib'));
add_block(r062_entry('spspowerguiLib'),[model '/powergui'], ...
    'Position',[40 25 140 70],'SimulationMode','Discrete','SampleTime',n(spec.dt), ...
    'frequency',n(f),'frequencyindice',n(f));
buses = cell(1,39);
for k = 1:numel(p.lines)
    row = p.lines(k);
    pair = sort([row.from_bus row.to_bus]);
    if isfield(ac.mode,'line_preopen') && ~isempty(ac.mode.line_preopen) && ...
            ismember(pair,sort(ac.mode.line_preopen,2),'rows')
        reconnect = isfield(spec,'corridor') && isequal(sort(spec.corridor(:))',pair) && ...
            isfield(spec,'terminal_switches');
        if ~reconnect, continue; end
    end
    pos = placement(k,1);
    if all([row.from_bus row.to_bus]==[26 28])
        audit = p.author_reference.cp_line_audit;
        correction = audit([audit.from_bus]==26 & [audit.to_bus]==28).derived;
        row.r0_ohm_km = correction.r0_ohm_km;
        row.x0_ohm_km = correction.x0_ohm_km;
        row.b0_us_km = correction.b0_us_km;
    end
    row.r1 = row.r1_ohm_km;
    row.x1 = row.x1_ohm_km;
    row.b1 = row.b1_us_km;
    row.r0 = row.r0_ohm_km;
    row.x0 = row.x0_ohm_km;
    row.b0 = row.b0_us_km;
    ends = r062_add_corridor(model,spec,row,libs,pos);
    nodes = [row.from_bus,row.to_bus];
    for e = 1:2
        ep = ends{e};
        if strcmp(spec.mode,'b3_fault') && nodes(e)==3
            ep = b3_breaker(ep,sprintf('B3_%d',nodes(3-e)),pos+[120 0 120 0]);
        end
        connect(nodes(e),ep);
    end
end

grid = p.grid_transformer;
awg = p.author_reference.grid_transformer_winding;
z = complex([awg.r12_pu awg.r13_pu awg.r23_pu], ...
    [awg.x12_pu awg.x13_pu awg.x23_pu]);
w = [z(1)+z(2)-z(3), z(1)+z(3)-z(2), z(2)+z(3)-z(1)]/2;
name = [model '/GridTransformer_19_20'];
add_block(libs.three,name,'Position',placement(1,2), ...
    'Winding1Connection','Yg','Winding2Connection','Yg','Winding3Connection','Delta (D1)', ...
    'CoreType','Three single-phase transformers','UNITS','pu','NominalPower',n([awg.mva*1e6 f]), ...
    'Winding1',n([awg.hv_operating_kv*1e3 real(w(1)) imag(w(1))]), ...
    'Winding2',n([awg.lv_operating_kv*1e3 real(w(2)) imag(w(2))]), ...
    'Winding3',n([awg.tertiary_kv*1e3 real(w(3)) imag(w(3))]), ...
    'Rm',n(awg.rm_pu),'Lm','1000','SetSaturation','off');
if spec.saturation
    configure_saturation(name,grid.from_bus,grid.to_bus,'grid_transformer', ...
        awg.hv_operating_kv,complex(awg.r1_phase_ohm,2*pi*f*awg.l1_phase_h),0);
end
h = get_param(name,'PortHandles');
connect(grid.from_bus,h.LConn(1:3));
connect(grid.to_bus,h.RConn(1:3));

load_tr = p.load_transformers;
load_tr(14).from_bus = p.author_reference.table_2_6_row14_from_bus;
load_tr = [load_tr(:); p.author_reference.load_transformer_missing_rows(:)];
for k = 1:numel(load_tr)
    if isempty(load_tr(k).to_bus), load_tr(k).to_bus = NaN; end
end
for k = 1:numel(load_tr)
    row = load_tr(k);
    if ~isnan(row.to_bus)
        [high,low] = transformer(row,sprintf('LoadTransformer_%d_%d',row.to_bus,row.from_bus), ...
            sprintf('xfo12_%d',row.to_bus),placement(k,3),1.0);
        connect(row.to_bus,high);
        connect(row.from_bus,low);
    end
end

motor_ledger = cell(1,numel(p.loads));
for k = 1:numel(p.loads)
    row = p.loads(k);
    bus = row.bus;
    points = ac.load_ports;
    if ~iscell(points), points = num2cell(points); end
    match = cellfun(@(x) x.load_bus==bus,points);
    assert(nnz(match)==1,'Missing unique AC load port at B%d.',bus);
    point = points{match};
    row.p_mw = point.p_mw;
    row.q_mvar = point.q_mvar;
    vnom = [p.buses([p.buses.bus]==bus).kv]*1e3;
    terminal = buses{bus};
    tr = [];
    if any(bus==[3 4 7 8 15 16 18 20 21 23 24 25 26 27 28 29 39])
        candidates = load_tr([load_tr.from_bus]==bus & isnan([load_tr.to_bus]));
        assert(numel(candidates)==1,'Missing audited load transformer for B%d.',bus);
        tr = candidates;
        [high,terminal] = transformer(tr,sprintf('LoadTransformer_%d',bus), ...
            sprintf('L%d',bus),placement(k,4),1.0);
        if strcmp(spec.mode,'b3_fault') && bus==3
            high = b3_breaker(high,'B3_Load',placement(k,7));
        end
        connect(bus,high);
        vnom = tr.kv2*1e3;
    end
    if ~isempty(motor_cfg) && ismember(bus,motor_buses)
        assert(~isempty(tr),'Motor load bus %d must have a load transformer.',bus);
        motor_ledger{k} = r062_add_motor_sps(model,bus,point,tr,motor_cfg,f,spec.dt, ...
            spec.phase_reference_deg,terminal,placement(k,5));
        continue;
    end
    initial = point.v_pu*exp(1i*deg2rad(point.angle_deg+spec.phase_reference_deg));
    fraction = 1;
    if isfield(spec,'device_switches') && ~isempty(spec.device_switches)
        schedules = spec.device_switches;
        if iscell(schedules), schedules = [schedules{:}]; end
        this = schedules(strcmp({schedules.kind},'load') & [schedules.bus]==bus);
        if ~isempty(this) && isfield(this,'fraction') && ~isempty(this.fraction)
            fraction = this.fraction;
        end
    end
    assert(isscalar(fraction) && fraction>0 && fraction<=1);
    if fraction<1
        retained = load_branch(row,initial,vnom,1-fraction, ...
            sprintf('Load_%d_Retained',bus),placement(k,5)+[0 35 0 35]);
    end
    ep = load_branch(row,initial,vnom,fraction,sprintf('Load_%d',bus),placement(k,5));
    ep = r062_device_contact(model,ep,spec,'load',bus,placement(k,7));
    if isempty(terminal)
        connect(bus,ep);
    else
        r062_wire(model,terminal,ep);
    end
    if fraction<1
        r062_wire(model,terminal,retained);
    end
end
motor_ledger = motor_ledger(~cellfun(@isempty,motor_ledger));
if ~isempty(motor_ledger)
    meta.motor_loads = [motor_ledger{:}];
end

name = sprintf('%s/Shunt_%d',model,p.shunt.bus);
add_block(libs.shunt,name,'Position',placement(2,2), ...
    'NominalVoltage',n(1e3*[p.buses([p.buses.bus]==p.shunt.bus).kv]),'NominalFrequency',n(f), ...
    'LoadType','constant Z','ActivePower','0','InductivePower','0', ...
    'CapacitivePower',n(p.shunt.fig_2_1_susceptance_us*1e-6*(345e3)^2));
h = get_param(name,'PortHandles');
connect(p.shunt.bus,h.LConn);

ibr_ledger = cell(1,numel(p.generators));
for k = 1:numel(p.generators)
    g = p.generators(k);
    tr = p.generator_transformers(k);
    pos = placement(k,8);
    state = ac.generators([ac.generators.bus]==g.bus);
    if ~state.online
        assert(g.bus<39,'B39 equivalent must remain online.');
        continue;
    end
    if g.bus==39
        assert(tr.from_bus==39 && tr.r_pu==0 && tr.x_pu==0);
    else
        assert(tr.to_bus==g.bus);
    end

    alpha = 0.0;
    ibr_entry = [];
    if ~isempty(ibr_list)
        hit = find([ibr_list.gen_bus]==g.bus);
        if ~isempty(hit)
            assert(isscalar(hit),'Duplicate spec.ibr_plants entry for gen_bus %d.',g.bus);
            ibr_entry = ibr_list(hit);
            alpha = ibr_entry.alpha;
        end
    end

    if alpha < 1.0
        sg_scale = 1.0 - alpha;
        g_sg = g;
        g_sg.mva = sg_scale * g.mva;
        tr_sg = tr;
        tr_sg.mva = sg_scale * tr.mva;
        state_sg = state;
        state_sg.p_mw = sg_scale * state.p_mw;
        state_sg.q_mvar = sg_scale * state.q_mvar;

        [high,low] = transformer(tr_sg,sprintf('GeneratorTransformer_%d',g.bus), ...
            sprintf('G%d',g.bus),pos,sg_scale);
        if g.bus==39
            set_param([model '/GeneratorTransformer_39'],'Rm','inf','Lm','inf', ...
                'Winding2','[345000 1e-7 0]');
        end
        if g.bus==30 && isfield(spec,'record_b30_hv') && spec.record_b30_hv
            meter = add_t0_port_meter(model,buses{tr.from_bus},'G30_HV',pos+[90 70 90 70]);
            r062_wire(model,high,meter);
        else
            connect(tr.from_bus,high);
        end
        if g.bus~=39
            connect(g.bus,low);
        end
        low = r062_device_contact(model,low,spec,'generator',g.bus,pos+[-65 0 -65 0]);
        state_sg.angle_deg = state_sg.angle_deg+spec.phase_reference_deg;
        pss = p.pss([p.pss.bus]==g.bus);
        r062_add_machine(model,g_sg,state_sg,pss,libs.machine,low,f,spec.dt,pos+[-145 0 -145 0]);
    end

    if alpha > 0.0
        state_ibr = state;
        state_ibr.angle_deg = state_ibr.angle_deg + spec.phase_reference_deg;
        tr_audit = p.author_reference.transformer_winding_audit.(sprintf('G%d',g.bus));
        [hv_ibr,ibr_meta] = r062_add_ibr_sps(model,g,tr,tr_audit,state_ibr,ibr_entry,f,spec.dt,pos+[0 180 0 180]);
        connect(tr.from_bus,hv_ibr);
        ibr_ledger{k} = ibr_meta;
    end
end
ibr_ledger = ibr_ledger(~cellfun(@isempty,ibr_ledger));
if ~isempty(ibr_ledger)
    meta.ibr_plants = [ibr_ledger{:}];
end

ref12 = [model '/Reference_B12'];
add_block(libs.shunt,ref12,'Position',placement(3,2),'NominalVoltage','25e3', ...
    'NominalFrequency',n(f),'LoadType','constant Z','ActivePower','100', ...
    'InductivePower','0','CapacitivePower','0');
h = get_param(ref12,'PortHandles');
connect(12,h.LConn);

inspection_buses = 1:39;
if isfield(spec,'inspection_buses')
    inspection_buses = spec.inspection_buses;
elseif any(strcmp(spec.mode,{'switching','template'}))
    inspection_buses = [];
end
for bus = inspection_buses
    if isempty(buses{bus}), continue; end
    for phase = 1:3
        name = sprintf('%s/V_B%d_%d',model,bus,phase);
        pos = placement(3*(bus-1)+phase,9);
        add_block(libs.voltage,name,'Position',pos);
        h = get_param(name,'PortHandles');
        r062_wire(model,buses{bus}(phase),h.LConn(1));
        ground = sprintf('%s/Ground_B%d_%d',model,bus,phase);
        add_block(r062_entry('spsGroundLib'),ground,'Position',pos+[0 53 0 53]);
        gp = get_param(ground,'PortHandles');
        r062_wire(model,h.LConn(2),gp.LConn);
        r062_log_signal(model,h.Outport,sprintf('v_bus_%d_%d',bus,phase),pos+[70 0 70 0]);
    end
end
if strcmp(spec.mode,'b3_fault')
    meter_bus = add_t0_port_meter(model,b3_fault(),'B3_fault',placement(4,2));
    r062_wire(model,buses{3},meter_bus);
end
r062_add_case(model,spec,p,buses,libs);

    function connect(bus,ends)
        if isempty(buses{bus})
            buses{bus} = ends;
        else
            r062_wire(model,buses{bus},ends);
        end
    end

    function [ports1,ports2] = transformer(tr,tag,key,pos,mva_scale)
        name = [model '/' tag];
        a = p.author_reference.transformer_winding_audit.(key);
        if strcmp(key,'L8'), tr.mva = 650*mva_scale; end
        if strcmp(key,'G39')
            w1 = [345000 0 0];
            w2 = [345000 1e-7 1e-5];
            rm = 1e6;
            lm = Inf;
        else
            orig_mva = tr.mva / mva_scale;
            z1 = a.hv_operating_kv^2/orig_mva;
            z2 = a.lv_rated_kv^2/orig_mva;
            w1 = [a.hv_operating_kv*1e3 [a.r1_phase_ohm a.x1_phase_ohm]/z1];
            w2 = [a.lv_rated_kv*1e3 [a.r2_phase_ohm a.x2_phase_ohm]/z2];
            rm = a.rm_phase_ohm/z1;
            lm = 2*rm;
        end
        connection = {'Yg','Delta (D1)'};
        if strcmp(a.circuit_kind,'DY_m30'), connection = {'Delta (D11)','Yg'}; end
        add_block(libs.two,name,'Position',pos,'Winding1Connection',connection{1}, ...
            'Winding2Connection',connection{2},'CoreType','Three single-phase transformers', ...
            'UNITS','pu','NominalPower',n([tr.mva*1e6 f]),'Winding1',n(w1),'Winding2',n(w2), ...
            'Rm',n(rm),'Lm',n(lm),'SetSaturation','off');
        if spec.saturation && ~strcmp(key,'G39')
            if startsWith(key,'G')
                high_bus = tr.from_bus;
                low_bus = tr.to_bus;
                kind = 'gen_transformer';
            elseif startsWith(key,'xfo12')
                high_bus = tr.to_bus;
                low_bus = tr.from_bus;
                kind = 'load_transformer';
            else
                high_bus = tr.from_bus;
                low_bus = key;
                kind = 'load_transformer';
            end
            winding_phase_deg = -30*strcmp(a.circuit_kind,'DY_m30');
            configure_saturation(name,high_bus,low_bus,kind,a.hv_operating_kv, ...
                complex(a.r1_phase_ohm,a.x1_phase_ohm),winding_phase_deg);
        end
        handles = get_param(name,'PortHandles');
        ports1 = handles.LConn;
        ports2 = handles.RConn;
    end

    function configure_saturation(name,from,to,kind,v_rated,z1,phase_shift_deg)
        set_param(name,'SetSaturation','on','Saturation',n(sat_curve), ...
            'DiscreteSolver','Trapezoidal robust');
        if strcmp(spec.saturation_flux_init,'automatic'), return; end
        assert(strcmp(spec.saturation_flux_init,'ac_midpoint'));
        solved_bus = item(ac.buses,from);
        voltage = solved_bus.v_pu*solved_bus.kv*exp(1i*deg2rad(solved_bus.angle_deg+spec.phase_reference_deg-90));
        if isfield(solved_bus,'network_angle_deg')
            voltage = abs(voltage)*exp(1i*deg2rad(solved_bus.network_angle_deg+spec.phase_reference_deg-90));
        end
        ports = ac.ports;
        if ~iscell(ports), ports = num2cell(ports); end
        match = cellfun(@(x) strcmp(x.kind,kind) && isequal(x.bus,from) && isequal(x.remote_bus,to),ports);
        assert(nnz(match)==1,'Missing solved winding current for %s.',name);
        branch = ports{match};
        current = conj(complex(branch.p_mw,branch.q_mvar)/voltage);
        midpoint = (voltage-z1*current)/v_rated;
        flux = imag(midpoint*exp(1i*deg2rad(phase_shift_deg+[0 -120 120])));
        set_param(name,'SetInitialFlux','on','InitialFluxes',n(flux));
    end

    function ep = load_branch(row,initial,vnom,share,tag,pos)
        name = [model '/' tag];
        if strcmp(spec.load_model,'pq_initialized_rlc')
            add_block(libs.shunt,name,'Position',pos,'Configuration','Y (grounded)', ...
                'NominalVoltage',n(abs(initial)*vnom),'NominalFrequency',n(f), ...
                'LoadType','constant Z','ActivePower',n(share*row.p_mw*1e6), ...
                'InductivePower',n(share*max(row.q_mvar,0)*1e6), ...
                'CapacitivePower',n(share*max(-row.q_mvar,0)*1e6));
        else
            assert(strcmp(spec.load_model,'constant_pq_diagnostic'),'Unknown load model.');
            add_block(libs.dynamic_load,name,'Position',pos, ...
                'NominalVoltage',n([vnom f]), ...
                'ActiveReactivePowers',n(share*[row.p_mw row.q_mvar]*1e6), ...
                'PositiveSequence',n([abs(initial) rad2deg(angle(initial))]), ...
                'NpNq','[0 0]','TimeConstants','[0 0 0 0]','Tfilter',n(spec.load_filter_s));
        end
        h = get_param(name,'PortHandles');
        ep = h.LConn;
        if strcmp(spec.load_model,'constant_pq_diagnostic')
            r062_reference(model,ep,vnom^2/(share*max([100,row.mva])), ...
                ['Reference_' tag],pos+[75 0 75 0]);
        end
    end

    function port = b3_breaker(line_end,tag,pos)
        name = [model '/Breaker_' tag];
        add_block(libs.breaker,name,'Position',pos,'InitialState','closed', ...
            'SwitchA','on','SwitchB','on','SwitchC','on','SwitchTimes','0.3', ...
            'External','off','BreakerResistance','1e-4','SnubberResistance','1e8', ...
            'SnubberCapacitance','inf');
        h = get_param(name,'PortHandles');
        r062_wire(model,h.RConn,line_end);
        port = add_t0_port_meter(model,h.LConn,tag,pos+[-80 0 -80 0]);
        add_t0_breaker_voltage(model,h.LConn,h.RConn,tag,pos+[135 0 135 0]);
    end

    function port = b3_fault()
        name = [model '/Fault_B3'];
        add_block(libs.fault,name,'Position',placement(5,2), ...
            'InitialStates','0','FaultA','on','FaultB','on','FaultC','off','GroundFault','off', ...
            'SwitchTimes','0.2','External','off','FaultResistance','1e-3','GroundResistance','1e-3', ...
            'SnubberResistance','1e8','SnubberCapacitance','inf');
        h = get_param(name,'PortHandles');
        port = h.LConn;
    end
end

function p = placement(k,column)
p = [120*column 72*k 70+120*column 48+72*k];
end

function t = n(v)
t = mat2str(v,17);
end

function row = item(rows,k)
if iscell(rows), row = rows{k}; else, row = rows(k); end
end
