function r062_hold_zero_witness(model,spec)
% Diagnostic only. Use the original command source and suppress one opening.
hold = spec.zero_replay;
name = ['CB_' hold.block_tag];
original = [model '/' name];
workspace = get_param(original,'MaskWSVariables');
times = workspace(strcmp({workspace.Name},'Switch_Times')).Value;
status = workspace(strcmp({workspace.Name},'SwitchStatus')).Value;
drop = find(abs(times-hold.command_s) < spec.dt/10);
assert(isscalar(drop) && numel(times)==numel(status) && drop>1, ...
    'Could not identify the individual opening command.');
% This replay ends immediately after the disputed sample, before the next
% scheduled command. Drop command suffix while preserving all past orders.
library = 'R062_Zero_Witness_Library';
new_system(library,'Library');
block = [library '/Three-Phase Breaker'];
add_block(get_param(original,'ReferenceBlock'),block,'CopyOption','nolink');
source = [block '/' sprintf('Stair\nGenerator')];
stair = [block '/Held pole command'];
add_block(source,stair,'t',mat2str(times(1:drop-1),17),'e',mat2str(status(1:drop-1),17));
pole = [block '/Breaker ' hold.phase];
ports = get_param(pole,'PortHandles');
delete_line(get_param(ports.Inport(1),'Line'));
gate = get_param(stair,'PortHandles');
add_line(block,gate.Outport(1),ports.Inport(1));
save_system(library,fullfile(pwd,[library '.slx']));
params = {'InitialState','SwitchA','SwitchB','SwitchC','SwitchTimes','External', ...
          'BreakerResistance','SnubberResistance','SnubberCapacitance'};
values = cellfun(@(p) get_param(original,p),params,'UniformOutput',false);
replaced = replace_block(model,'SearchDepth',1,'Name',name,block,'noprompt');
assert(isscalar(replaced),'The witness requires exactly one replacement block.');
pairs = reshape([params; values],1,[]);
set_param(replaced{1},pairs{:});
end
