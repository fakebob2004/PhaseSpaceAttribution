function report = r062_validate_grid_fast(phase_dir, mex_dir, output_dir)
% Compare optional compiled control in the full IEEE 39 SPS network at 20 us.
% The two reruns use each frozen phase90 case specification and the same
% builder/parameters. Also compare both reruns directly to the saved raw.
arguments
    phase_dir char
    mex_dir char
    output_dir char
end
here = fileparts(mfilename('fullpath'));
addpath(fullfile(here,'..','..','..','tgrid'));
assert(isempty(which('r062_plant_control_fast')), ...
    'Start full-grid verification in a new MATLAB session without the MEX path.');
receipt = r062_build_plant_control_fast(mex_dir);
if ~isfolder(output_dir), mkdir(output_dir); end
parameter_path = fullfile(fileparts(phase_dir),'tb736_parameters.json');
ac_path = fullfile(fileparts(phase_dir),'tb736_ac_result.json');
p = jsondecode(fileread(parameter_path));
ac = jsondecode(fileread(ac_path));
cases = {'steady','b3_fault'};
tests = cell(size(cases));
for j = 1:numel(cases)
    mode = cases{j};
    baseline_path = fullfile(phase_dir,[mode '_raw.mat']);
    frozen = load(baseline_path,'result','spec');
    spec = frozen.spec;
    assert(strcmp(spec.mode,mode) && spec.dt==20e-6 && spec.phase_reference_deg==90);
    fprintf('R062 %s reference (Level-2 MATLAB)\n',mode);
    [reference,ref_meta,ref_cost] = simulate(p,ac,spec,false,output_dir);
    fprintf('R062 %s opt-in C MEX\n',mode);
    addpath(mex_dir);
    cleanup = onCleanup(@() rmpath(mex_dir));
    [result,meta,fast_cost] = simulate(p,ac,spec,true,output_dir);
    clear cleanup;
    clear r062_plant_control_fast;

    pair = differences(reference,result,false);
    reference_to_frozen = differences(frozen.result,reference,true);
    fast_to_frozen = differences(frozen.result,result,true);
    timing = struct('matlab',ref_cost,'mex',fast_cost, ...
        'simulation_speedup_ratio',ref_cost.simulation_wall_s/fast_cost.simulation_wall_s);
    tests{j} = struct('mode',mode,'baseline_raw',baseline_path,'samples',numel(result.t_s), ...
        'duration_s',result.t_s(end),'step_s',spec.dt,'same_builder_pair',pair, ...
        'matlab_vs_frozen_raw',reference_to_frozen,'mex_vs_frozen_raw',fast_to_frozen, ...
        'timing',timing,'reference_model',ref_meta,'compiled_model',meta, ...
        'b3_first_electrical_open_samples_s',[]);
    if strcmp(mode,'b3_fault')
        original = r062_analyze_sps(frozen.result,p,spec,ref_meta);
        electrical = r062_analyze_sps(reference,p,spec,ref_meta);
        compiled = r062_analyze_sps(result,p,spec,meta);
        a = [original.b3_contact_evidence.sample_open_s];
        b = [electrical.b3_contact_evidence.sample_open_s];
        c = [compiled.b3_contact_evidence.sample_open_s];
        tests{j}.b3_first_electrical_open_samples_s = struct('baseline',a,'matlab',b,'mex',c, ...
            'same_builder_exact',isequaln(b,c),'frozen_exact',isequaln(a,c));
    end
    save(fullfile(output_dir,[mode '_raw.mat']),'result','spec','meta','-v7');
    fprintf('R062 %s complete: MATLAB %.3f s, MEX %.3f s, pair relative max %.3g\n', ...
        mode,ref_cost.simulation_wall_s,fast_cost.simulation_wall_s,pair.worst_peak_scaled_error);
end
report = struct('purpose','IEEE 39 exact-grid phase90 optional controller equivalence', ...
    'parameter_source',parameter_path,'ac_source',ac_path,'control_mex',receipt, ...
    'cases',[tests{:}]);
write_report(fullfile(output_dir,'control_grid_equivalence.json'),report);
fprintf('R062 controller equivalence evidence: %s\n', ...
    fullfile(output_dir,'control_grid_equivalence.json'));
end

function [result,meta,timing] = simulate(p,ac,spec,fast,output_dir)
started = tic;
[model,meta] = r062_build_sps(p,ac,spec);
cleanup = onCleanup(@() close_system(model,0));
build_seconds = toc(started);
choice = 'r062_plant_control';
if fast, choice = 'r062_plant_control_fast'; end
blocks = find_system(model,'SearchDepth',1,'RegExp','on','Name','^PlantControl_\d+$');
assert(numel(blocks)==10 && all(strcmp(get_param(blocks,'FunctionName'),choice)), ...
    'Unexpected controller implementation for the full-grid comparison.');
meta.controller = choice;
meta.controller_count = numel(blocks);
started = tic;
out = sim(model);
simulation_seconds = toc(started);
timing = struct('build_wall_s',build_seconds,'simulation_wall_s',simulation_seconds);
keys = sort(out.who());
result = struct();
for k = 1:numel(keys)
    sig = out.get(keys{k});
    if isa(sig,'timeseries')
        if ~isfield(result,'t_s'), result.t_s = sig.Time(:); end
        assert(isequal(result.t_s,sig.Time(:)),'Mismatched native channel clock.');
        result.(keys{k}) = squeeze(sig.Data);
    end
end
if fast
    folder = fullfile(output_dir,spec.mode);
    if ~isfolder(folder), mkdir(folder); end
    save_system(model,fullfile(folder,[model '.slx']));
end
end

function audit = differences(reference,candidate,allow_new)
assert(isequal(reference.t_s,candidate.t_s),'Full-grid clocks must align exactly.');
fields = setdiff(fieldnames(reference),{'t_s'});
extra = setdiff(fieldnames(candidate),fieldnames(reference));
assert(all(isfield(candidate,fields)) && (allow_new || isempty(extra)), ...
    'One or more recorded channels differs between the two arms.');
channels = cell(size(fields));
for k = 1:numel(fields)
    key = fields{k};
    y = reference.(key);
    z = candidate.(key);
    assert(isequal(size(y),size(z)) && all(isfinite(y),'all') && all(isfinite(z),'all'), ...
        'Nonfinite or shape-mismatched channel %s.',key);
    e = abs(y-z);
    [peak,index] = max(e(:));
    sample = mod(index-1,size(y,1))+1;
    scale = max(1,max(abs(y(:))));
    channels{k} = struct('signal',key,'columns',size(y,2),'peak_abs_error',peak, ...
        'rms_abs_error',sqrt(mean(e(:).^2)),'reference_scale',scale, ...
        'peak_scaled_error',peak/scale,'time_of_peak_s',reference.t_s(sample));
end
channels = [channels{:}];
[max_relative,k] = max([channels.peak_scaled_error]);
audit = struct('signals_compared',numel(fields),'scalar_series_compared',sum([channels.columns]), ...
    'additional_candidate_signals',{extra},'worst_peak_scaled_error',max_relative, ...
    'worst_peak_scaled_channel',channels(k).signal,'channels',channels);
end

function write_report(path,report)
fid = fopen(path,'wt');
assert(fid>=0,'Cannot save controller equivalence evidence.');
cleanup = onCleanup(@() fclose(fid));
fprintf(fid,'%s\n',jsonencode(report,'PrettyPrint',true));
end
