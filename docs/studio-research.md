# Studio: reference projects and what was taken from each

Checked December 2026 against the GitHub API and each project's README. "Technique" means an idea re-implemented in
this repository's own code; nothing was copied from the projects. "Dependency" means a package is installed.

| Project | Licence | What it is | Decision |
|---|---|---|---|
| [elvarofficial/teardown](https://github.com/elvarofficial/teardown) | MIT | Skill: a machine you take apart, in 3D | Technique: one persistent machine, camera moves to each part (`teardown-llm`) |
| [annnguyentt/anatomy-reveal-skill](https://github.com/annnguyentt/anatomy-reveal-skill) | MIT | Skill: exploded ink-on-paper anatomy films | Technique: exploded isometric parts (planned `anatomy` style) |
| [PavelDoGreat/WebGL-Fluid-Simulation](https://github.com/PavelDoGreat/WebGL-Fluid-Simulation) | MIT | Interactive GPU fluid | Technique: `fluid-smoke` runs its own small WebGL2 solver, stepped frame by frame on one worker so it is reproducible. No code copied |
| [sparkjsdev/spark](https://github.com/sparkjsdev/spark) | MIT | Gaussian-splat renderer for three.js | Not integrated: needs captured splat data, which these lessons do not have |
| [img2threejs/img2threejs](https://github.com/img2threejs/img2threejs) | Apache-2.0 | Skill: photo to procedural three.js model | Technique: models built from code, no mesh downloads |
| [motion-canvas/motion-canvas](https://github.com/motion-canvas/motion-canvas) | MIT | TypeScript animation engine | Not integrated: a second render engine beside Remotion for no new visual ability |
| [ManimCommunity/manim](https://github.com/ManimCommunity/manim) | MIT | Maths animation in Python | Not integrated: the gradient descent film draws its plot in SVG |
| [Leonxlnx/cinetic](https://github.com/Leonxlnx/cinetic) | MIT | Skill: launch films from code | Technique: scenes cut on spoken words |
| [alchaincyf/huashu-art-motion](https://github.com/alchaincyf/huashu-art-motion) | MIT | Skill: art styles in motion | Technique only |
| [alchaincyf/huashu-motion](https://github.com/alchaincyf/huashu-motion) | MIT | Skill: product launch films | Technique only |
| [JuneYaooo/rea-video](https://github.com/JuneYaooo/rea-video) | Apache-2.0 | Shot-by-shot reverse engineering of videos | Not integrated: analysis tool |
| [DanielSWolf/rhubarb-lip-sync](https://github.com/DanielSWolf/rhubarb-lip-sync) | See its licence file | 2D mouth shapes from audio | Not integrated: no style here has a talking character |
| [xinntao/Real-ESRGAN](https://github.com/xinntao/Real-ESRGAN) | BSD-3-Clause | Image upscaler | Not integrated: every film is drawn as vectors or 3D at full resolution |
| [Alchemist0823/three.quarks](https://github.com/Alchemist0823/three.quarks) | MIT | three.js particle engine | Not integrated: it steps in time; particles here are pure functions of the frame |
| [LottieFiles/motion-design-skill](https://github.com/LottieFiles/motion-design-skill) | MIT | Skill: motion design principles | Technique: easing and choreography rules |
| [greensock/gsap-skills](https://github.com/greensock/gsap-skills) | MIT | Skill for GSAP | **Dependency** `gsap`: paused timelines seeked per frame (`kinetic-agents`). GSAP has its own no-charge licence |
| [Tejashmakwana/motionmaxxing](https://github.com/Tejashmakwana/motionmaxxing) | Apache-2.0 | Skill: motion quality gates | Technique: no corner-label slide layouts, no default fades |
| [Vincentwei1021/mg-styles-15](https://github.com/Vincentwei1021/mg-styles-15) | MIT | 15 code-made motion styles | Technique: one art direction per film |
| [alexgreensh/anidoodle](https://github.com/alexgreensh/anidoodle) | Apache-2.0 | Art and animation as code | Technique: stroke-by-stroke drawing (planned hand-drawn style) |
| [openfilm/openfilm](https://github.com/openfilm/openfilm) | MIT | AI video editing agent | Not integrated: edits existing footage |
| [lemomo-ai/lemo-opuscar](https://github.com/lemomo-ai/lemo-opuscar) | Code MIT, style prompts CC BY-NC | 99 film styles | Not integrated: non-commercial prompts |
| [Vincentwei1021/video-shotcraft](https://github.com/Vincentwei1021/video-shotcraft) | Apache-2.0 | Skill: product promos in Remotion | Technique only |
| [patch-gg/pixelfx](https://github.com/patch-gg/pixelfx) | MIT | Pixel-art effects | Not integrated yet |
| [pmndrs/react-three-rapier](https://github.com/pmndrs/react-three-rapier) | MIT | Physics for React Three Fiber | Not integrated: physics steps in time, which breaks parallel frame rendering |
| [ahujasid/mcp-for-blender](https://github.com/ahujasid/mcp-for-blender) | GPL-3.0 | Lets an agent drive Blender | Not integrated: `cinema-fiber` and `recon-3d` run Blender from scripts directly, and its socket has no authentication |

Three links in the original list had moved: `elvarofficial/tear` is `elvarofficial/teardown`,
`annnguyentt/anatomy-reveal` is `annnguyentt/anatomy-reveal-skill`, and `LottieFiles/motion` is
`LottieFiles/motion-design-skill`.
