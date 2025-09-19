import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import * as TWEEN from 'three/addons/libs/tween.module.js';

// ==============================================
// 1. 全局变量（整合两个文件核心变量，避免冲突）
// ==============================================
const interactiveElements = {
  galleryTitle: null, // 虚拟艺术馆标题栏
  controlPanel: null  // 画家切换按钮容器
};


// 启动页相关变量
let inkAnimationInterval; // 泼墨动画定时器
const splashElements = {
  startScreen: null,
  scrollContainer: null,
  scrollWrapper: null,
  progressBar: null,
  loadingContent: null,
  hint: null,
  inkEffect: null
};

// Three.js 3D艺术馆相关变量
const SCALE_RATIO = 5.0;
const FIXED_DISTANCE = 1 * SCALE_RATIO;
let scene, camera, renderer, controls, raycaster, mouse, textureLoader, murals;
const roomConfigs = {
  1: {
    center: new THREE.Vector3(0.2 * SCALE_RATIO, 1.6 * SCALE_RATIO, -1.2 * SCALE_RATIO),
    cameraPosition: new THREE.Vector3(0.2 * SCALE_RATIO + FIXED_DISTANCE, 1.6 * SCALE_RATIO, -1.2 * SCALE_RATIO),
    controlsTarget: new THREE.Vector3(0.2 * SCALE_RATIO, 1.6 * SCALE_RATIO, -1.2 * SCALE_RATIO),
    azimuthAngle: 0.45,
    polarAngle: Math.PI / 2.1,
    isPanorama: false
  },
  2: {
    center: new THREE.Vector3(-3.1 * SCALE_RATIO, 1.6 * SCALE_RATIO, 0.6 * SCALE_RATIO),
    cameraPosition: new THREE.Vector3(-3.1 * SCALE_RATIO - FIXED_DISTANCE, 1.6 * SCALE_RATIO, 0.6 * SCALE_RATIO),
    controlsTarget: new THREE.Vector3(-3.1 * SCALE_RATIO, 1.6 * SCALE_RATIO, 0.6 * SCALE_RATIO),
    azimuthAngle: -Math.PI / 2.2,
    polarAngle: Math.PI / 2,
    isPanorama: false
  },
  3: {
    center: new THREE.Vector3(-2.85 * SCALE_RATIO, 1.6 * SCALE_RATIO, 2.91 * SCALE_RATIO),
    cameraPosition: new THREE.Vector3(-2.85 * SCALE_RATIO, 1.6 * SCALE_RATIO, 2.91 * SCALE_RATIO + FIXED_DISTANCE),
    controlsTarget: new THREE.Vector3(-2.85 * SCALE_RATIO, 1.6 * SCALE_RATIO, 2.91 * SCALE_RATIO),
    azimuthAngle: 0,
    polarAngle: Math.PI / 1.9,
    isPanorama: false
  },
  4: {
    center: new THREE.Vector3(2.7 * SCALE_RATIO, 1.6 * SCALE_RATIO, 2.5 * SCALE_RATIO),
    cameraPosition: new THREE.Vector3(2.7 * SCALE_RATIO + FIXED_DISTANCE, 1.6 * SCALE_RATIO, 2.5 * SCALE_RATIO),
    controlsTarget: new THREE.Vector3(2.7 * SCALE_RATIO, 1.6 * SCALE_RATIO, 2.5 * SCALE_RATIO),
    azimuthAngle: Math.PI / 3,
    polarAngle: Math.PI / 2.3,
    isPanorama: false
  },
  5: {
    isPanorama: true,
    cameraPosition: new THREE.Vector3(0, 50, 20),
    controlsTarget: new THREE.Vector3(0, 0, 0),
    azimuthAngle: 0,
    polarAngle: Math.PI / 2.5
  }
};
const painterToRoom = {
  davinci: 1,
  picasso: 2,
  monet: 3,
  vangogh: 4,
  panorama: 5
};

// ==============================================
// 2. 启动页核心逻辑（第二个文件功能）
// ==============================================
/**
 * 初始化启动页DOM元素和事件
 */
function initSplash() {
  // 缓存启动页DOM元素
  splashElements.startScreen = document.getElementById('start-screen');
  splashElements.scrollContainer = document.querySelector('.scroll-container');
  splashElements.scrollWrapper = document.querySelector('.scroll-wrapper');
  splashElements.progressBar = document.querySelector('.progress-bar');
  splashElements.loadingContent = document.querySelector('.loading-content');
  splashElements.hint = document.querySelector('.hint');
  splashElements.inkEffect = document.getElementById('ink-effect');

  // 缓存交互组件（标题栏 + 画家按钮）并初始隐藏
  interactiveElements.galleryTitle = document.querySelector('.art-gallery-title');
  interactiveElements.controlPanel = document.querySelector('.control-panel');
  if (interactiveElements.galleryTitle) interactiveElements.galleryTitle.style.display = 'none';
  if (interactiveElements.controlPanel) interactiveElements.controlPanel.style.display = 'none';

  // 触发开始界面四角花纹生长动画
  setTimeout(() => {
    splashElements.startScreen.classList.add('start-ornaments-loaded');
  }, 500);

  // 绑定“立即体验”按钮点击事件，启动加载流程
  document.getElementById('start-btn').addEventListener('click', startSplashExperience);

  // 绑定画作信息面板关闭按钮（备用功能）
  const closeBtn = document.querySelector('.close-btn');
  if (closeBtn) {
    closeBtn.addEventListener('click', () => {
      document.querySelector('.painting-info').style.display = 'none';
    });
  }
}

/**
 * 创建泼墨动画效果（增强版）
 */
function createInkEffect() {
  const inkContainer = splashElements.inkEffect;
  inkContainer.innerHTML = '';

  // 清除之前的泼墨定时器，避免重复
  if (inkAnimationInterval) clearInterval(inkAnimationInterval);

  // 初始批量创建15个泼墨点
  for (let i = 0; i < 15; i++) {
    createSingleInkBlot();
  }

  // 持续随机添加新泼墨点，保持动态效果
  inkAnimationInterval = setInterval(() => {
    if (Math.random() > 0.7) { // 70%概率添加，避免过于密集
      createSingleInkBlot();
    }

    // 限制泼墨点总数，优化性能
    const blots = inkContainer.querySelectorAll('.ink-blot');
    if (blots.length > 30) {
      inkContainer.removeChild(blots[0]);
    }
  }, 800);
}

/**
 * 创建单个泼墨点元素
 * @param {number} x - 泼墨点X轴位置（百分比），默认随机
 * @param {number} y - 泼墨点Y轴位置（百分比），默认随机
 */
function createSingleInkBlot(x, y) {
  const inkContainer = splashElements.inkEffect;
  const inkBlot = document.createElement('div');

  // 随机生成泼墨点大小类型（小/中/大）
  const sizeType = Math.random();
  let size, className;
  if (sizeType < 0.6) {
    // 小型泼墨（占比60%）
    size = Math.random() * 100 + 50;
    className = 'ink-blot';
  } else if (sizeType < 0.9) {
    // 中型泼墨（占比30%）
    size = Math.random() * 180 + 120;
    className = 'ink-blot medium';
  } else {
    // 大型泼墨（占比10%）
    size = Math.random() * 250 + 200;
    className = 'ink-blot large';
  }

  inkBlot.className = className;

  // 随机位置（若未指定坐标）
  const left = x !== undefined ? x : Math.random() * 60 + 20; // 限制在20%-80%区间，避免超出视野
  const top = y !== undefined ? y : Math.random() * 60 + 20;

  // 随机古典色系（棕/金/红棕）
  const colors = [
    'rgba(179, 110, 121, 0.6)',
    'rgba(212, 175, 55, 0.6)',
    'rgba(230, 201, 200, 0.6)',
    'rgba(139, 69, 19, 0.6)'
  ];
  const color = colors[Math.floor(Math.random() * colors.length)];

  // 设置泼墨点样式
  Object.assign(inkBlot.style, {
    width: `${size}px`,
    height: `${size}px`,
    left: `${left}%`,
    top: `${top}%`,
    background: `radial-gradient(circle, ${color} 0%, transparent 70%)`,
    animationDelay: `${Math.random() * 1.5}s` // 随机延迟，避免动画同步
  });

  inkContainer.appendChild(inkBlot);

  // 8秒后自动移除，避免内存占用
  setTimeout(() => {
    if (inkBlot.parentNode === inkContainer) {
      inkContainer.removeChild(inkBlot);
    }
  }, 8000);
}

/**
 * 启动页加载流程：隐藏启动页 → 显示过渡容器 → 泼墨动画 → 模拟进度 → 进入3D艺术馆
 */
function startSplashExperience() {
  // 1. 淡出隐藏启动页
  splashElements.startScreen.style.opacity = '0';
  splashElements.startScreen.style.transition = 'opacity 1s ease';
  setTimeout(() => {
    splashElements.startScreen.style.display = 'none';
  }, 1000);

  // 2. 显示过渡容器并触发展开动画
  splashElements.scrollContainer.style.display = 'block';
  setTimeout(() => {
    splashElements.scrollContainer.style.opacity = '1';
    // 延迟触发卷轴展开动画
    setTimeout(() => {
      splashElements.scrollWrapper.classList.add('scroll-open');
      createInkEffect(); // 启动泼墨动画

      // 3. 模拟加载进度（进度条动画）
      setTimeout(() => {
        let progress = 0;
        const progressInterval = setInterval(() => {
          // 进度速度策略：慢→快→慢，模拟真实加载体验
          const speedFactor = progress < 20 ? 1 : (progress < 70 ? 3 : 1);
          progress += Math.random() * speedFactor;

          // 进度条封顶100%
          if (progress >= 100) progress = 100;
          splashElements.progressBar.style.width = `${progress}%`;

          // 4. 进度完成后，过渡到3D艺术馆
          if (progress === 100) {
            clearInterval(progressInterval);
            // 淡出加载内容，显示“就绪”提示
            setTimeout(() => {
              splashElements.loadingContent.style.opacity = '0';
              splashElements.loadingContent.style.transition = 'opacity 0.8s ease';

              setTimeout(() => {
                splashElements.hint.style.display = 'block';
                splashElements.hint.style.opacity = '0';
                splashElements.hint.style.transition = 'opacity 0.8s ease';
                // 提示显示1.5秒后，初始化3D艺术馆
                setTimeout(() => {
                  splashElements.hint.style.opacity = '1';
                  setTimeout(() => {
                    // 清理启动页资源，进入3D场景
                    destroySplash();
                    initGallery(); // 初始化Three.js虚拟艺术馆
                  }, 1500);
                }, 100);
              }, 1000);
            }, 800);
          }
        }, 80); // 每80ms更新一次进度
      }, 1200); // 等待卷轴展开动画完成（1.2秒）
    }, 300);
  }, 500);
}

/**
 * 销毁启动页资源，避免内存泄漏
 */
function destroySplash() {
  // 清除泼墨动画定时器
  if (inkAnimationInterval) clearInterval(inkAnimationInterval);
  // 隐藏启动页相关DOM元素
  splashElements.scrollContainer.style.opacity = '0';
  splashElements.scrollContainer.style.transition = 'opacity 0.8s ease';
  setTimeout(() => {
    splashElements.scrollContainer.style.display = 'none';
    splashElements.hint.style.display = 'none';
  }, 800);
}

// ==============================================
// 3. Three.js 虚拟艺术馆核心逻辑（第一个文件功能）
// ==============================================
/**
 * 初始化3D艺术馆场景（相机、渲染器、灯光等）
 */
function initGallery() {
// 显示之前隐藏的标题栏和画家按钮
  if (interactiveElements.galleryTitle) interactiveElements.galleryTitle.style.display = 'block';
  if (interactiveElements.controlPanel) interactiveElements.controlPanel.style.display = 'flex'; // 恢复flex布局（原样式）


  // 1. 初始化场景
  scene = new THREE.Scene();
  scene.background = new THREE.Color(0xf0f0f0); // 浅灰色背景，突出画作

  // 2. 初始化相机
  camera = new THREE.PerspectiveCamera(
    75,
    window.innerWidth / window.innerHeight,
    0.1,
    5000
  );
  camera.position.set(0, 50, 20); // 初始全景视角位置

  // 3. 初始化渲染器
  renderer = new THREE.WebGLRenderer({ antialias: true });
  renderer.setSize(window.innerWidth, window.innerHeight);
  renderer.physicallyCorrectLights = true;
  renderer.toneMapping = THREE.ACESFilmicToneMapping; // 电影级色调映射，提升画质
  renderer.toneMappingExposure = 1.2;
  renderer.shadowMap.enabled = true; // 启用阴影，增强真实感
  document.body.appendChild(renderer.domElement); // 将渲染画布添加到页面

  // 4. 添加灯光
  // 环境光（全局照明，柔和）
  const ambientLight = new THREE.AmbientLight(0xffffff, 0.6);
  scene.add(ambientLight);
  // 主方向光（模拟太阳光，带阴影）
  const directionalLight = new THREE.DirectionalLight(0xffffe0, 1.2);
  directionalLight.position.set(10 * SCALE_RATIO, 15 * SCALE_RATIO, 8 * SCALE_RATIO);
  directionalLight.castShadow = true;
  directionalLight.shadow.mapSize.set(2048, 2048); // 高分辨率阴影
  directionalLight.shadow.camera.near = 0.5 * SCALE_RATIO;
  directionalLight.shadow.camera.far = 200 * SCALE_RATIO;
  scene.add(directionalLight);
  // 补光（平衡阴影，增加层次）
  const fillLight = new THREE.DirectionalLight(0xe0f0ff, 0.5);
  fillLight.position.set(-10 * SCALE_RATIO, 10 * SCALE_RATIO, 5 * SCALE_RATIO);
  scene.add(fillLight);

  // 5. 初始化轨道控制器（相机交互）
  controls = new OrbitControls(camera, renderer.domElement);
  controls.enableDamping = true; // 阻尼效果，使相机移动更平滑
  controls.dampingFactor = 0.1;
  controls.target.set(0, 0, 0);

  // 6. 初始化射线投射（用于双击查看画作详情）
  raycaster = new THREE.Raycaster();
  mouse = new THREE.Vector2();
  textureLoader = new THREE.TextureLoader();
  murals = [];

  // 7. 加载房屋模型和画作
  loadGalleryAssets();

  // 8. 绑定窗口大小调整事件
  window.addEventListener('resize', onWindowResize);

  // 9. 启动渲染循环
  renderer.setAnimationLoop(animate);
}

/**
 * 加载艺术馆3D资源（房屋模型 + 画作）
 */
function loadGalleryAssets() {
  const loader = new GLTFLoader();
  // 加载房屋模型（艺术馆场景容器）
  loader.load(
    'models/house/scene.gltf',
    (gltf) => {
      console.log('房屋模型加载成功');
      const houseModel = gltf.scene;
      // 调整模型位置和缩放（适配SCALE_RATIO）
      houseModel.position.set(-0.5 * SCALE_RATIO, 0, -8.5 * SCALE_RATIO);
      houseModel.scale.set(1.2 * SCALE_RATIO, 1.2 * SCALE_RATIO, 1.2 * SCALE_RATIO);
      // 为模型子元素开启阴影
      houseModel.traverse((child) => {
        if (child.isMesh) {
          child.castShadow = true;
          child.receiveShadow = true;
        }
      });
      scene.add(houseModel);

      // 加载画作（按画家分区）
      createGalleryMurals();

      // 绑定画家切换按钮事件
      bindPainterButtons();

      // 初始进入全景视角
      switchToFirstPerson(roomConfigs[5]);
    },
    undefined,
    (error) => {
      console.error('房屋模型加载失败:', error);
    }
  );
}

/**
 * 创建艺术馆内所有画作（平面几何体 + 纹理）
 */
function createGalleryMurals() {
  // 辅助函数：创建单幅画作
  const createMural = (
    textureUrl,
    position,
    rotation,
    scale = [1.5, 2, 1],
    largeImageUrl,
    description
  ) => {
    const texture = textureLoader.load(textureUrl, (tex) => {
      tex.anisotropy = renderer.capabilities.getMaxAnisotropy(); // 各向异性过滤，提升纹理清晰度
      tex.encoding = THREE.sRGBEncoding; // 正确的色彩空间编码
    });

    // 缩放适配SCALE_RATIO
    const scaledScale = scale.map(val => val * SCALE_RATIO);
    const geometry = new THREE.PlaneGeometry(scaledScale[0], scaledScale[1]);
    const material = new THREE.MeshStandardMaterial({
      map: texture,
      side: THREE.FrontSide // 只渲染正面
    });

    const mural = new THREE.Mesh(geometry, material);
    // 位置适配SCALE_RATIO
    const scaledPosition = position.map(val => val * SCALE_RATIO);
    mural.position.set(...scaledPosition);
    mural.rotation.set(...rotation);
    mural.receiveShadow = true;
    // 存储画作详情（双击时使用）
    mural.userData = {
      largeImageUrl: largeImageUrl || textureUrl,
      description: description || "暂无简介"
    };

    return mural;
  };

  // 1. 达·芬奇画作区（房间1）
  murals.push(
    createMural(
      'paintings/first/达1.jpg',
      [2.4, 1.5, -2.1], [0, -Math.PI / 2, 0],
      [1.5, 2, 1],
      'paintings/first/达1.jpg',
      '<p><strong>《蒙娜丽莎》</strong></p>' +
      '<p>创作年代：16世纪初（1503-1519年）</p>' +
      '<p>作者：列奥纳多·达·芬奇（意大利文艺复兴三杰之一）</p>' +
      '<p>作品特点：以“神秘的微笑”闻名，采用“晕涂法”让光影过渡柔和自然，体现人文主义思想。</p>'
    ),
    createMural(
      'paintings/first/达2.jpg',
      [2.4, 1.5, -0.2], [0, -Math.PI / 2, 0],
      [1.5, 2, 1],
      'paintings/first/达2.jpg',
      '<p><strong>《岩间圣母》</strong></p>' +
      '<p>创作年代：1483-1486年（第一版）；1508-1510年（第二版）</p>' +
      '<p>作者：列奥纳多·达·芬奇</p>' +
      '<p>作品特点：三角形构图，“晕涂法”融合宗教与自然景观。</p>'
    ),
    createMural(
      'paintings/first/达3.jpg',
      [1.2, 1.5, 0.9], [0, Math.PI, 0],
      [2, 1, 1],
      'paintings/first/达3.jpg',
      '<p><strong>《最后的晚餐》</strong></p>' +
      '<p>创作年代：1495-1498年（壁画）</p>' +
      '<p>作者：列奥纳多·达·芬奇</p>' +
      '<p>作品特点：单点透视聚焦耶稣，刻画门徒多样神态，凸显人文内核。</p>'
    ),
    createMural(
      'paintings/first/达4.jpg',
      [-1.2, 1.5, -2.1], [0, Math.PI / 2, 0],
      [1.5, 2, 1],
      'paintings/first/达4.jpg',
      '<p><strong>《抱银鼠的女子》</strong></p>' +
      '<p>创作年代：1489-1490年（木板油画）</p>' +
      '<p>作者：列奥纳多·达·芬奇</p>' +
      '<p>作品特点：“晕涂法”呈现质感，凸显个体生命力。</p>'
    ),
    createMural(
      'paintings/first/达5.jpg',
      [-1.2, 1.5, -0.2], [0, Math.PI / 2, 0],
      [1.5, 2, 1],
      'paintings/first/达5.jpg',
      '<p><strong>《施洗者圣约翰》</strong></p>' +
      '<p>创作年代：1513-1516年（晚年作品）</p>' +
      '<p>作者：列奥纳多·达·芬奇</p>' +
      '<p>作品特点：弱化宗教肃穆，突出个体特质，探索人性美。</p>'
    )
  );

  // 2. 毕加索画作区（房间2）
  murals.push(
    createMural(
      'paintings/second/毕1.jpg',
      [-1.4, 1.5, -0.3], [0, -Math.PI / 2, 0],
      [2, 2, 1],
      'paintings/second/毕1.jpg',
      '<p><strong>《亚威农少女》</strong></p>' +
      '<p>创作年代：1907年（布面油画）</p>' +
      '<p>作者：巴勃罗·毕加索（立体主义创始人）</p>' +
      '<p>作品特点：几何构图拆解人物，现代艺术转向标志。</p>'
    ),
    createMural(
      'paintings/second/毕2.jpg',
      [-2.85, 1.5, 2], [0, Math.PI, 0],
      [1.5, 2, 1],
      'paintings/second/毕2.jpg',
      '<p><strong>《窗里的女人》</strong></p>' +
      '<p>创作年代：1932年（“变形时期”作品）</p>' +
      '<p>作者：巴勃罗·毕加索</p>' +
      '<p>作品特点：融立体几何与超现实张力，探索人境关系。</p>'
    ),
    createMural(
      'paintings/second/毕3.jpg',
      [-4.3, 1.5, -0.8], [0, Math.PI / 2, 0],
      [1.5, 2, 1],
      'paintings/second/毕3.jpg',
      '<p><strong>《哭泣的女人》</strong></p>' +
      '<p>创作年代：1937年（系列核心作品）</p>' +
      '<p>作者：巴勃罗·毕加索</p>' +
      '<p>作品特点：几何解构哭态，撞色衬绝望，反思战争。</p>'
    ),
    createMural(
      'paintings/second/毕4.jpg',
      [-4.3, 1.5, 1], [0, Math.PI / 2, 0],
      [1.5, 2, 1],
      'paintings/second/毕4.jpg',
      '<p><strong>《梦》</strong></p>' +
      '<p>创作年代：1932年（温情代表作）</p>' +
      '<p>作者：巴勃罗·毕加索</p>' +
      '<p>作品特点：流畅弧线构形，暖调衬静谧，显艺术多元性。</p>'
    )
  );

  // 3. 莫奈画作区（房间3）
  murals.push(
    createMural(
      'paintings/third/莫1.jpg',
      [-2.85, 1.5, 2.2], [0, 0, 0],
      [1.5, 2, 1],
      'paintings/third/莫1.jpg',
      '<p><strong>《撑阳伞的女人》</strong></p>' +
      '<p>创作年代：1875年（印象派成熟期）</p>' +
      '<p>作者：克劳德·莫奈（印象派创始人）</p>' +
      '<p>作品特点：外光手法抓光影，融瞬间追求与家庭温情。</p>'
    ),
    createMural(
      'paintings/third/莫2.jpg',
      [-2.85, 1.5, 3.88], [0, Math.PI, 0],
      [2.5, 1.75, 1],
      'paintings/third/莫2.jpg',
      '<p><strong>《日出·印象》</strong></p>' +
      '<p>创作年代：1872年（印象派名称由来）</p>' +
      '<p>作者：克劳德·莫奈</p>' +
      '<p>作品特点：松散笔触显光影流动，奠定印象派核心。</p>'
    )
  );

  // 4. 梵高画作区（房间4）
  murals.push(
    createMural(
      'paintings/forth/梵1.jpg',
      [1.8, 1.5, 1.1], [0, 0, 0],
      [2.5, 1.75, 1],
      'paintings/forth/梵1.jpg',
      '<p><strong>《星月夜》</strong></p>' +
      '<p>创作年代：1889年（精神困境时期）</p>' +
      '<p>作者：文森特·梵高（后印象派巨匠）</p>' +
      '<p>作品特点：漩涡笔触显躁动，破印象派客观光影。</p>'
    ),
    createMural(
      'paintings/forth/梵2.jpg',
      [4.6, 1.5, 2.55], [0, -Math.PI / 2, 0],
      [2.25, 1.5, 1],
      'paintings/forth/梵2.jpg',
      '<p><strong>《鸢尾花》</strong></p>' +
      '<p>创作年代：1889年（圣雷米时期）</p>' +
      '<p>作者：文森特·梵高</p>' +
      '<p>作品特点：厚重笔触显生命力，蓝紫主调藏忧郁。</p>'
    ),
    createMural(
      'paintings/forth/梵3.jpg',
      [1.6, 1.5, 3.88], [0, Math.PI, 0],
      [1.5, 2, 1],
      'paintings/forth/梵3.jpg',
      '<p><strong>《自画像》</strong></p>' +
      '<p>创作年代：1887 年（巴黎时期）</p>' +
      '<p>作者：文森特·梵高</p>' +
      '<p>作品特点：点状笔触，互补色对比，显风格转型。</p>'
    ),
    createMural(
      'paintings/forth/梵4.jpg',
      [3.5, 1.5, 3.88], [0, Math.PI, 0],
      [1.5, 2, 1],
      'paintings/forth/梵4.jpg',
      '<p><strong>《花瓶里的十五朵向日葵》</strong></p>' +
      '<p>创作年代：1888年（向日葵系列经典）</p>' +
      '<p>作者：文森特·梵高</p>' +
      '<p>作品特点：厚涂法显生命力，明黄主调注炽热情感。</p>'
    )
  );

  // 将所有画作添加到场景
  murals.forEach(mural => scene.add(mural));

  // 绑定双击查看画作详情事件
  window.addEventListener('dblclick', onMuralDblClick);
}

/**
 * 双击画作查看详情（创建模态框）
 * @param {Event} event - 鼠标双击事件
 */
function onMuralDblClick(event) {
  // 计算鼠标在标准化设备坐标中的位置（-1到1）
  mouse.x = (event.clientX / window.innerWidth) * 2 - 1;
  mouse.y = -(event.clientY / window.innerHeight) * 2 + 1;

  // 更新射线投射器（从相机指向鼠标位置）
  raycaster.setFromCamera(mouse, camera);
  // 检测与画作的交点
  const intersects = raycaster.intersectObjects(murals);

  if (intersects.length > 0) {
    const clickedMural = intersects[0].object;
    // 移除已存在的模态框
    const existingModal = document.getElementById('muralModal');
    if (existingModal) document.body.removeChild(existingModal);

    // 创建新模态框
    const modal = document.createElement('div');
    modal.id = 'muralModal';

    // 关闭按钮
    const closeBtn = document.createElement('button');
    closeBtn.textContent = '关闭';
    closeBtn.addEventListener('click', () => document.body.removeChild(modal));
    modal.appendChild(closeBtn);

    // 画作大图
    const img = document.createElement('img');
    img.src = clickedMural.userData.largeImageUrl;
    modal.appendChild(img);

    // 画作详情文本
    const descElement = document.createElement('div');
    descElement.id = 'muralDesc';
    descElement.innerHTML = clickedMural.userData.description;
    modal.appendChild(descElement);

    // 添加模态框到页面
    document.body.appendChild(modal);
  }
}

/**
 * 切换到指定房间的第一人称视角（平滑过渡）
 * @param {Object} roomConfig - 房间视角配置
 */
function switchToFirstPerson(roomConfig) {
  const { isPanorama, cameraPosition, controlsTarget, azimuthAngle, polarAngle } = roomConfig;
  
  // 清除所有未完成的TWEEN动画
  TWEEN.removeAll();

  // 相机位置平滑过渡
  new TWEEN.Tween(camera.position)
    .to({ x: cameraPosition.x, y: cameraPosition.y, z: cameraPosition.z }, 1500)
    .easing(TWEEN.Easing.Quadratic.Out) // 缓动函数，使过渡更自然
    .start();

  // 控制器目标点平滑过渡
  new TWEEN.Tween(controls.target)
    .to({ x: controlsTarget.x, y: controlsTarget.y, z: controlsTarget.z }, 1500)
    .easing(TWEEN.Easing.Quadratic.Out)
    .onUpdate(() => controls.update()) // 实时更新控制器
    .onComplete(() => {
      // 根据视角类型调整控制器限制
      if (isPanorama) {
        // 全景视角：允许自由缩放和旋转
        controls.minDistance = 5 * SCALE_RATIO;
        controls.maxDistance = 50 * SCALE_RATIO;
        controls.minPolarAngle = 0.1;
        controls.maxPolarAngle = Math.PI / 1.2;
        controls.minAzimuthAngle = -Infinity;
        controls.maxAzimuthAngle = Infinity;
      } else {
        // 单个画家房间视角：固定距离，限制旋转范围
        controls.minDistance = FIXED_DISTANCE;
        controls.maxDistance = FIXED_DISTANCE;
        controls.minPolarAngle = 0.2;
        controls.maxPolarAngle = Math.PI / 1.8;
        controls.minAzimuthAngle = -Math.PI;
        controls.maxAzimuthAngle = Math.PI;
      }

      // 设置最终视角角度
      controls.azimuthAngle = azimuthAngle;
      controls.polarAngle = polarAngle;
      controls.update();
    })
    .start();
}

/**
 * 绑定画家切换按钮事件
 */
function bindPainterButtons() {
  const buttons = document.querySelectorAll('.painter-btn');
  buttons.forEach(btn => {
    btn.addEventListener('click', () => {
      const painterKey = btn.dataset.painter;
      const roomId = painterToRoom[painterKey];
      if (roomId && roomConfigs[roomId]) {
        switchToFirstPerson(roomConfigs[roomId]);
      }
    });
  });
}

/**
 * 窗口大小调整时更新相机和渲染器
 */
function onWindowResize() {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix(); // 更新相机投影矩阵
  renderer.setSize(window.innerWidth, window.innerHeight); // 调整渲染器大小
}

/**
 * Three.js 渲染循环（动画帧）
 * @param {number} time - 时间戳
 */
function animate(time) {
  TWEEN.update(time); // 更新TWEEN动画
  controls.update(); // 更新轨道控制器
  renderer.render(scene, camera); // 渲染场景
}

// ==============================================
// 4. 入口：页面加载完成后初始化启动页
// ==============================================
window.addEventListener('load', () => {
  initSplash(); // 先启动古典风格启动页
});

// ==============================================
// 5. 页面卸载前清理资源
// ==============================================
window.addEventListener('beforeunload', () => {
  // 清除启动页定时器
  if (inkAnimationInterval) clearInterval(inkAnimationInterval);
  // 停止Three.js渲染循环
  if (renderer) renderer.setAnimationLoop(null);
});