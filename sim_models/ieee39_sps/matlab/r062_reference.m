function r062_reference(model,terminal,resistance,tag,pos)
% One explicit phase-to-ground high resistance per terminal. Full model
% stores these as numerical references and current-source cut-set bypasses.
branch = r062_entry('spsSeriesRLCBranchLib');
ground = r062_entry('spsGroundLib');
for phase = 1:3
    xy = pos+[0 65*phase 0 65*phase];
    rn = [model '/' tag '_R' num2str(phase)];
    gn = [model '/' tag '_G' num2str(phase)];
    add_block(branch,rn,'BranchType','R','Resistance',mat2str(resistance,17),'Position',xy);
    add_block(ground,gn,'Position',xy+[75 0 75 0]);
    r = get_param(rn,'PortHandles');
    g = get_param(gn,'PortHandles');
    r062_wire(model,terminal(phase),r.LConn);
    r062_wire(model,r.RConn,g.LConn);
end
end
