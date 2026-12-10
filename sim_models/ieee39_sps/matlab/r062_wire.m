function r062_wire(model,a,b)
assert(numel(a)==numel(b));
for k = 1:numel(a)
    add_line(model,a(k),b(k),'autorouting','off');
end
end
