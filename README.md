# OneKVM Screen OCR

独立的 OneKVM 工具箱扩展，在浏览器本地识别被控机画面。PP-OCRv4 检测模型先定位文字区域，再用中英文混排模型识别，支持简繁中文与英文，无需选择语言。无需云服务或设备端 OCR 进程，断开外网仍可使用。

打开网页「工具箱 → 画面文字识别」即进入视频区域的框选层，画面暂时冻结，主工具栏保持可用。结果窗暂时收起；松手后自动识别并恢复结果窗，文字可编辑、复制。Escape 取消框选并保留上次结果；「识别整帧」支持键盘操作。点击「框选画面」获取新画面。文字检测及置信度过滤可减少图标乱码，不能保证完全排除与文字相似的图形；小字、模糊画面、特殊字体也可能漏识别。

需要支持工具箱 `host.beginFrameSelection()` 的 OneKVM UI。宿主管理选区目标、结果窗恢复和远端输入隔离；框选层只覆盖视频区域，不遮住主工具栏。读取当前浏览器的原始视频像素，支持 WebRTC、WebSocket 和 MJPEG，不包含网页浮层和 CSS 旋转。画面不上传，结果不持久保存。

纯前端扩展不声明设备端 `resource_limits` 或可执行健康检查；`service_enabled` 固定为只读 `false`，没有设备端常驻进程。模型加载、文字检测和识别均在原生 Worker 中运行；取消识别或关闭窗口会终止 Worker。每张图片推理后释放 OpenCV 矩阵与 ImageBitmap；窗口保持打开时复用已加载模型。

OCR 使用浏览器 Cache Storage 持久保存模型、Worker、WASM 与字典，
不依赖普通 HTTP 缓存是否命中。每次创建引擎先读取小型、经过认证的 `assets.json`，
按构建时生成的 SHA-256 区分资源，并在读取或保存时验证内容。关闭窗口后重新打开
或刷新网页可复用文件；新清单清理旧版本或旧哈希，损坏内容重新下载。缓存被禁用或
空间不足时回退网络加载，不保存截取画面、识别结果或凭据。

模型仍需在新的 Worker 中初始化，因此加载提示不一定代表重新下载。Core 的带版本
扩展静态资源接口另支持私有 HTTP 缓存及 ETag 校验；浏览器清理缓存后需重新下载。

## 开发与打包

```sh
npm ci
npm run build
npm test
./node_modules/.bin/vite --host 127.0.0.1 --port 4188
```

`http://127.0.0.1:4188/tests/browser-smoke.html` 使用实际 WASM 引擎识别中英文测试图；`tests/selection-smoke.html` 使用正式扩展包和测试宿主验证框选、松手自动识别、取消及深浅色布局。需要本机有中文字体。

框选回归应包含快速拖动、没有中间移动事件、拖出图片后松手、指针捕获丢失、反向框选与触摸；每次有效松手只启动一次识别。取消或窗口失焦后不得提交残留选区，并应允许立即重新框选。图片解码前后，选区尺寸应保持一致。

`web/dist/` 由 `npm run build` 生成，不提交，OE 配方从源码构建；Vue 和 Naive UI 由宿主提供。运行时依赖 ONNX Runtime Web 1.20.1 和 OpenCV.js 4.9.0，随包提供 PP-OCRv4 mobile 检测、识别模型及字典。检测使用像素阈值 0.3、文字框平均得分 0.6，识别结果保留平均置信度至少 0.75 的文字行；不按字符类型或长度删除中文单字、数字及代码标点。更换模型时需一起核对输入预处理、字典、CTC 输出及置信度，实测纯图标和中英文回归。

从 `onekvm-distro` 调试打包，不修改组件锁或配方固定版本：

```sh
ONEKVM_DEBUG_WORKTREES=onekvm-ui,onekvm-extension-ocr \
  make ONEKVM_MACHINE=onekvm-nanokvm build package onekvm-ui onekvm-extension-ocr
```

新组件暂通过 debug worktree 的自带 layer 构建；发布前需维护者登记组件及固定源码提交。

## License

GPL-3.0-only。运行时库及模型分别使用 MIT 和 Apache-2.0，见 `THIRD_PARTY_NOTICES.md` 及构建生成的 `web/dist/licenses/`。
