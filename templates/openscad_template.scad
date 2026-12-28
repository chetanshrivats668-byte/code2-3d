// code23d Parametric OpenSCAD Template (units: millimeters)
// Run via: python scripts/generate.py --engine openscad --script templates/openscad_template.scad --output output/

$fn = 64;

length    = 100;
width     = 60;
height    = 35;
wall      = 2.4;
corner_r  = 5.0;

module rounded_rect_prism(l, w, h, r) {
    hull() {
        for (x = [-l/2 + r, l/2 - r])
            for (y = [-w/2 + r, w/2 - r])
                translate([x, y, 0])
                    cylinder(h = h, r = r);
    }
}

difference() {
    rounded_rect_prism(length, width, height, corner_r);
    translate([0, 0, wall])
        rounded_rect_prism(length - 2*wall, width - 2*wall, height, max(1.0, corner_r - wall));
}
