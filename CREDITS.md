# 素材与致谢

## 地球和足迹

- 夜间灯光使用 [NASA Earth Observatory，Black Marble 2016](https://science.nasa.gov/earth/earth-observatory/earth-at-night/maps/) 的 [3 km 彩色平面图](https://assets.science.nasa.gov/content/dam/science/esd/eo/images/imagerecords/144000/144898/BlackMarble_2016_3km.jpg)。网站将其缩放、转换为 WebP，结合着色器渲染夜景。未使用 NASA 徽标，也无任何官方背书。
- 日间地表及云层采用 [Solar System Scope 的 Earth Day Map 与 Earth Clouds](https://www.solarsystemscope.com/textures/)，遵循 [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/)。分辨率降至 4096 像素宽，格式转成 WebP。网站实时调整明暗及配色，并叠加自制大气层和星空。
- 上海是起点。中国省级地区的地图标记参考 [DataV 地理数据](https://geo.datav.aliyun.com/areas_v3/bound/100000_full.json) 的中心或重心，海外国家参考 [Google Public Data 的国家坐标](https://developers.google.com/public-data/docs/canonical/countries_csv)。列表来自本人提供的足迹，坐标仅为地区代表点。弧线及出现顺序属视觉示意。
- 本地地名检索基于 [GeoNames](https://www.geonames.org/) 的 [cities15000](https://download.geonames.org/export/dump/) 数据，遵循 [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/)。已筛选地区类型、挑选中英文名称、舍入坐标并按人口排序。

## OpenArm

- [OpenArm Description，Enactic, Inc.](https://github.com/enactic/openarm_description)，Copyright 2026 Enactic, Inc. [Apache License 2.0](assets/works/OpenArm-LICENSE.txt)。
- 模型版本为 OpenArm 1.0。源文件取自 [1717c4f](https://github.com/enactic/openarm_description/tree/1717c4fa8948cb8156fb1eea48307f5634a269e2/assets) 的 `robot/openarm_v1.0/urdf/example/v1.urdf` 及其引用的 DAE 可视网格。网站提取了可视部件、关节关系和行程，执行三角化、简化、索引化和量化。为网页重新设置材质、光照、姿态和相机，并由同一场景导出静态预览。
- 双臂使用上游 [parallel_link 平行夹爪](https://github.com/enactic/openarm_description/tree/1717c4fa8948cb8156fb1eea48307f5634a269e2/assets/end_effector/parallel_link) 的手腕、导轨和手指网格。每个夹指沿局部轴平移 0 至 44 毫米，控制面板显示两指总开口。闭合时两片夹指围成三角形。
- 网页将每片夹指的可视零位向外补偿约 0.86 毫米，以消除闭合时的网格穿插。URDF 未收录的曲柄、两根连杆和销轴用简单几何体补画，跨距参考 [OpenArm Hardware 1.0.0](https://github.com/enactic/openarm_hardware/releases/tag/1.0.0) 的机构尺寸。曲柄半径 40 毫米，连杆两端中心距 35 毫米。该补画用于说明运动关系，未打包硬件 CAD 文件。
- 模型由 Enactic 提供。本站的交互演示和手记图解只解释概念，没有接入真实硬件、物理仿真器或实验数据。
- [Three.js 0.160.1](https://github.com/mrdoob/three.js/tree/r160) 采用 [MIT 许可](assets/works/Three-LICENSE.txt)。
- [Newsreader](https://github.com/productiontype/Newsreader) 采用 [SIL Open Font License 1.1](assets/fonts/newsreader-OFL.txt)。

## Haerin

个人收藏，非官方页面。每张照片均保留来源处的图片文件，缩略图通过网页样式适配。点击大图下方的署名可查看出处。

本站收录的四张照片均按各文件页所示的 CC BY 3.0 许可署名。其余画报及官方图文只提供原帖链接。

- 01　[20230905 Haerin (NewJeans).jpg](<https://commons.wikimedia.org/wiki/File:20230905_Haerin_(NewJeans).jpg>) · K-POPIT 케이팝잇 · [CC BY 3.0](https://creativecommons.org/licenses/by/3.0/) · 蓝色背景，黑衣银袖，双手比心
- 02　[Haerin (NewJeans) 220813.jpg](<https://commons.wikimedia.org/wiki/File:Haerin_(NewJeans)_220813.jpg>) · SBS Radio · [CC BY 3.0](https://creativecommons.org/licenses/by/3.0/) · 蓝色上衣，戴着耳机坐在电台话筒前
- 03　[Kang Haerin for OLENS 2.jpg](<https://commons.wikimedia.org/wiki/File:Kang_Haerin_for_OLENS_2.jpg>) · OLensglobal · [CC BY 3.0](https://creativecommons.org/licenses/by/3.0/) · 浅棕色直发的近景肖像
- 04　[Haerin Seoul Fashion Week 1.jpg](<https://commons.wikimedia.org/wiki/File:Haerin_Seoul_Fashion_Week_1.jpg>) · 티비텐 · [CC BY 3.0](https://creativecommons.org/licenses/by/3.0/) · 首尔时装周，齐刘海和黑色西装外套
