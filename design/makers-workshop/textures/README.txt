Original procedural textures generated locally; no external assets.

Base color textures are sRGB. Roughness and normal maps are Non-Color data.
All material texture maps tile seamlessly. Wood grain and bark fissures run along image Y / UV V. Honey and walnut share grain details, which helps mixed timber feel cohesive.
Normal maps use tangent-space OpenGL (+Y); texture raster top is positive green slope, corresponding to increasing UV V.

wood_honey_basecolor.png / wood_walnut_basecolor.png: 1024 x 1024
wood_*_roughness.png / wood_*_normal.png: matching maps
cloth_maroon_knit_basecolor.png: 512 x 512; fine ribbed V-knit
cloth_maroon_knit_roughness.png / cloth_maroon_knit_normal.png: matching maps
pine_bark_basecolor.png: 512 x 512; longitudinal pine bark plates
pine_bark_roughness.png / pine_bark_normal.png: matching maps
monitor_forest_landscape.png: 1024 x 640; original 256 x 160 pixel artwork scaled 4x nearest-neighbor; image top is sky
monitor_graph_functions.png: 640 x 400; original graph interface; image top is header

For monitor UVs, UV (0,0) is the lower-left image corner; U moves right and V moves up. Set screen emissive strength modestly (0.5-1.0) to retain pixels and warm-paper background.

forest_ground_basecolor.png / forest_ground_roughness.png / forest_ground_normal.png: 1024 x 1024 tileable cool dark soil, desaturated moss patches, fine pine needles. Subtle PBR normal. Basecolor sRGB; roughness and normal Non-Color. Generator: generate_ground.py.
