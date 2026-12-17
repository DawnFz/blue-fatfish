# blue-fatfish · 蓝色大肥鱼 WebGL 角色展示

## 打开与操作

直接用支持 WebGL 2 的 Edge、Chrome 或其他现代浏览器打开 [单文件互动页](file:///D:/Blue-FatFish/release/蓝色大肥鱼.html)。角色、程序和参考图已内嵌，无需联网、安装插件或启动服务。

- **旋转**　按住鼠标左键拖动，或用单指划动；也可以切换正面、侧面、背面及自动旋转。
- **细看**　把鼠标移到想看的部位，滚轮缩放；右键拖动可平移。触屏使用双指捏合。找不到角色时按「重置视角」。
- **动作**　待机、挥手、摇摆、鞠躬、蹦跳转圈。可用动作标题旁的倍速菜单选择 0.75×、1×、1.25×、1.5×；自动眨眼和镜头旋转不跟随倍速。可以暂停在任意时刻，转动视角检查姿势。
- **表情**　自然、开心、眨眼、惊讶、困倦。可独立于动作切换。页面还提供自动眨眼，点击「参考图」可对照角色原始设计，按 Esc 关闭。
- **截图**　下载当前视角的透明背景 PNG，保留角色、展台和地面投影，不包含界面控件。

## 使用模型

「导出 GLB」可下载带蒙皮的独立三维角色。模型正面朝 +Z，向上为 +Y，不包含网页展台、相机和灯光。模型采用 65 个关节，包括独立颈骨、四肢、分束发尾、呆毛、挎包、六段鲸尾、两片尾鳍、后裙开口及 10 个裙摆分区。按三视图采用遮手长袖，袖口为内凹的针织内衬，手腕骨带动袖口末端，不显示独立手指。骨骼片段 `idle`、`wave`、`sway`、`bow`、`hop` 按上述动作顺序对应，导入后请单独播放一个片段。模型的深色外轮廓使用反向绕序网格；如果导入软件禁用了背面剔除，请为 `Ink` 材质开启背面剔除，或隐藏这一层轮廓。

5 种表情作为 `KHR_materials_variants` 材质变体写入 GLB，对应 `neutral`、`happy`、`wink`、`surprised`、`sleepy`。若查看器不支持这一扩展，会显示默认自然表情。表情并非面部骨骼或形态键，自动眨眼仅在网页中运行。

## 耳鳍、刘海与毛线帽

两侧耳鳍采用连续的圆厚截面，深色外层向后收尖，白色下缘呈扇贝形。刘海由帽檐下向前鼓起，发梢再向额头收回。帽身沿圆润帽顶向上收针，交替的双股与三股立体绞花沿曲面汇合；加厚罗纹折边包住帽口。小鲸鱼发夹沿帽边布置。袖身和袖口沿用毛线织目，袖侧有立体绞花。`Merino` 材质的织目颜色和法线贴图都嵌入了 GLB；外部查看器若不支持 `KHR_materials_sheen`，会缺少部分布料光泽。

## 眨眼与后发

自然表情的自动眨眼让眼睑和睫毛一同移动至闭合，闭眼时使用与困倦表情一致的睫毛。自然和惊讶睁眼时，上眼睑内侧两枚睫毛尖与眼线连成一条曲线，根部圆滑，内眼角略微抬高。自然眨眼时，内侧的尖端随眼睑收拢。贴脸发束在蝴蝶结一侧稍短，另一侧弧度较长；后发采用交错的曲线和错开的卷梢。

## 固定脸型

网页和 GLB 使用同一套固定的脸部网格。眼下到面颊的弧度在建模时确定，镜头的方向、高度、缩放都不会改变脸型。保留原本的脸宽和五官贴图位置，眼下两侧有少量厚度。沿下颌外侧局部加密截面，微调两处转折，保持鼻尖和下巴最低点不变。模型没有脸部补偿形态键，表情仍使用材质贴图切换。

## 动作与裙摆

默认速度沿用第五版，1× 等于第四版的 0.75×。默认速度下，待机为 6.4 秒，挥手约 2.93 秒，左右摇摆约 2.13 秒，鞠躬约 2.27 秒。蹦跳每次 1.6 秒；为了让尾巴连续地左右换侧，导出的 `hop` 片段包含两次跳跃，总长 3.2 秒。倍速菜单只改变网页播放速度，不会改变导出片段的基准时长。

摇摆通过膝盖微屈和骨盆左右移重心驱动，肩、颈、袖口和尾巴分别跟拍，双脚保持在地面。后发分为内层、七束长发、两侧外卷与细发，分别由发根段和发尾段控制；另有左右两条鬓发骨。发根在帽檐附近固定，发梢按各自的弹簧响应滞后、展开和回落，蹦跳时还会跟随转速和竖向速度。头发和裙摆的运动均写入 GLB 标准骨骼片段。

尾巴沿用原中心线和各截面的宽度、深度。斑点和浅色腹面印在同一张尾身贴图上，弯曲从尾根依次传到两片尾鳍。格裙保留不等距褶皱和倒圆的布边。后裙两侧沿尾根向内回折，形成随摆尾换侧的窄弧形开口。内侧的深蓝衬布从腰下接到腿部，遮住斜后方可见的空隙，裙摆底部仍然敞开。

裙腰固定在骨盆，格裙与蝴蝶结下缘按位置分配到相邻裙片。每个分区以带阻尼的弹簧响应转身、摆动、起跳和落地，再由相邻裙片牵引。动作按固定时间步求解后循环采样，并把结果烘焙为 GLB 骨骼动画，外部播放器不需要额外的物理插件。

## 本地目录与构建

`D:\Blue-FatFish\repo` 是唯一的现行源码和本地 Git 仓库；同级 `release/` 只保存当前发行文件。`previews/` 保存对照图和视频，`references/` 保存工作参考，`scratch/` 保存临时检查结果，`archive/` 保存历史版本。不要在历史版本或发行目录继续开发。Agent 规范见 [项目操作规范](file:///D:/Blue-FatFish/Agents.md)。

[目录版](file:///D:/Blue-FatFish/release/index.html) 与单文件版本使用相同模型。目录版的脚本、样式与参考图须一起保留。Windows 下也可在发行目录双击 [启动器](file:///D:/Blue-FatFish/release/start.bat)：有 Node.js 时打开 [本地展示端口](http://127.0.0.1:4178/)，按 Ctrl+C 退出；没有 Node.js 时直接打开目录版。使用单文件版不需要启动器。

在 PowerShell 中进入源码目录。第一次安装依赖需要 Node.js 和 npm；有已缓存的依赖时，可用 `npm ci --offline`。

```powershell
Set-Location 'D:\Blue-FatFish\repo'
npm ci
npm run build
npm test
```

[构建脚本](file:///D:/Blue-FatFish/repo/build.mjs) 把单文件和目录版直接写到同级 `release/`，从 [构建参考图](file:///D:/Blue-FatFish/repo/assets/reference.jpg) 读取三视图，不依赖临时目录或个人目录。`npm test` 使用本机 Edge 打开两种离线页面，验证交互、GLB 导出与回读、顶点、动作间距和固定脸型。测试生成的截图和 GLB 只写到 `scratch/validation/`，不会覆盖 [发行模型](file:///D:/Blue-FatFish/release/蓝色大肥鱼.glb)。更新模型时，核验新导出后再替换发行模型。

## 源码分工

- [atelier.js](file:///D:/Blue-FatFish/repo/src/atelier.js) 管理曲面生成、蒙皮和材质批处理；[character.js](file:///D:/Blue-FatFish/repo/src/character.js) 定义骨骼、换动作与动画烘焙。
- [head.js](file:///D:/Blue-FatFish/repo/src/head.js)、[knit.js](file:///D:/Blue-FatFish/repo/src/knit.js)、[wardrobe.js](file:///D:/Blue-FatFish/repo/src/wardrobe.js)、[arms.js](file:///D:/Blue-FatFish/repo/src/arms.js)、[outfit.js](file:///D:/Blue-FatFish/repo/src/outfit.js)、[skirt.js](file:///D:/Blue-FatFish/repo/src/skirt.js)、[tail.js](file:///D:/Blue-FatFish/repo/src/tail.js)、[trim.js](file:///D:/Blue-FatFish/repo/src/trim.js) 分别定义头发与脸型、帽子织纹与绞花、毛衣与挎包、长袖、下装与腿、格裙、鲸尾、针织及配饰细节。
- [paint.js](file:///D:/Blue-FatFish/repo/src/paint.js) 绘制图案和表情；[motion.js](file:///D:/Blue-FatFish/repo/src/motion.js) 管理动作节奏；[hair.js](file:///D:/Blue-FatFish/repo/src/hair.js) 与 [hem.js](file:///D:/Blue-FatFish/repo/src/hem.js) 处理分束头发和裙摆的响应与权重；[springs.js](file:///D:/Blue-FatFish/repo/src/springs.js) 提供固定步长的循环采样。
- [main.js](file:///D:/Blue-FatFish/repo/src/main.js) 管理浏览器交互，[export.js](file:///D:/Blue-FatFish/repo/src/export.js) 处理 GLB。

## 还原范围

模型根据三视图和视频关键姿势重新建模，并非原作工程。遮挡结构和景深按多视角推定，动作经过简化，头发使用骨骼联动，裙摆是简化的分区弹簧模拟而非全身布料解算。预设动作限制了关节幅度，未对任意自行修改的动作提供实时碰撞求解。不同渲染器的材质、光照和边线显示可能略有差异。

## 参考图来源

参考图来源：[邦多利素世（B站）](https://space.bilibili.com/3546863001143933)。
