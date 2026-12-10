function block = r062_entry(library)
% Resolve the single SPS block exposed by a component library.
load_system(library);
blocks = find_system(library,'SearchDepth',1,'Type','Block');
assert(numel(blocks)==1,'Unexpected structure for %s.',library);
block = blocks{1};
end
