function m = r062_ecf_machine(bus)
% TB 736 Table 2-8 omits the subtransient entries. These are independently
% sourced from the author's IEEE39_BaseCase.ecf, SHA256
% 70e3517939df92c7729b2d2aa7ab1c73db447d6ccc97eba3d0b5c55e86e3cf0d.
% Row per bus, B30 through B39: [X''d X''q T''d0 T''q0 H].
rows = [
    .20 .20 .02 .02 4.20
    .53 .53 .02 .02 3.03
    .40 .40 .02 .02 3.58
    .60 .60 .02 .02 2.86
    .40 .40 .02 .02 4.33
    .38 .38 .02 .02 3.48
    .68 .68 .02 .02 2.64
    .43 .43 .02 .02 2.43
    .43 .43 .02 .02 3.45
    .23 .23 .02 .02 5.00
];
m = rows(bus-29,:);
end
