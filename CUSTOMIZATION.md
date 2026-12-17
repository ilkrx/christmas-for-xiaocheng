# 小程同学的粉金星河

本地目录：`D:\Study\Merry`。

已发布网址：<https://ilkrx.github.io/christmas-for-xiaocheng/>。
部署仓库：<https://github.com/ilkrx/christmas-for-xiaocheng>。
公网首页及三个电脑、手机浏览器场景已验证通过，详情见 `VALIDATION.md`。

此版本保留原项目的圣诞树、星云照片墙、照片烟花、拖动旋转和手机横屏效果。
仅使用粉金星河，固定 16 张照片和下列祝福；浏览器里无法上传、删除或编辑内容。
两张祝福附件 SHA-256 相同，内容只采用一次。

> TO: 小程同学
>
> 冬天总是很适合慢慢期待，不用许多么宏大的愿望，愿你往后的日子少一点疲惫，多一点惊喜，一直被善意和温柔包围。

页面中移除手势、音乐设置、祝福编辑、作者信息、品牌和底部操作说明。
页面不请求摄像头权限，不连接原项目分享后端。原仓库的来源说明保留在源码 README 中。

## 固定照片和配乐

- 照片位于 `public/photos/photo-01.webp` 至 `photo-16.webp`，顺序对应附件 1 至 16。适度压缩，总计约 2.7 MB。第 11 张仅裁掉原图上下黑边，保留狗狗照片本身。
- 祝福和照片清单位于 `src/config/dedication.js`。
- 配乐来自用户指定的抖音视频 `https://v.douyin.com/9m5tBv74jpk/`，实际视频 ID 为 `7717676680203167333`。
- 已提取该视频约 18.68 秒的音轨至 `public/audio/christmas-loop.mp3`，文件约 424 KB，循环播放。没有换成原仓库的合成音乐。
- 有声自动播放受浏览器限制：允许自动播放时直接播放，否则在访客首次点击或触摸页面时启动。没有音乐按钮，离开页面暂停、返回后尝试继续。
- 字体、照片、音乐均随站点托管，不依赖外部字体 CDN。构建时只复制固定照片与配乐，不发布摄像头模型或原有可选音效。

## 本地运行与验证

在 PyCharm 的 Terminal 中运行：

```powershell
cd D:\Study\Merry
npm ci
npm run dev
```

打开终端输出的本地地址。测试和打包：

```powershell
npm test
npm run build
npx playwright install chromium
npm run test:browser
```

浏览器测试覆盖桌面、小屏手机、手机横屏、固定祝福与旧缓存隔离、16 张照片资源、完整照片烟花播放、音乐循环，以及页面不调用摄像头和外部服务。
手机使用 Chromium 设备模拟；真实 iOS Safari、微信内置浏览器仍需在对应设备验收。

## GitHub Pages 部署

沿用 `.github/workflows/deploy.yml`：推送 main → 安装依赖 → 单元测试 → 构建 → GitHub Pages。
这棵树使用固定静态资源，无需部署 Supabase。仓库中的旧 Supabase 示例不参与此网站运行。

GitHub 网页登录和 GitHub CLI 登录独立。首先在本机授权 CLI：

```powershell
$env:HTTPS_PROXY = 'http://127.0.0.1:7890' # 仅在本机代理开启时使用
gh auth login --hostname github.com --git-protocol https --web
gh auth status
```

本地改动提交后，运行已准备的部署脚本：

```powershell
.\scripts\deploy.ps1 -ProxyUrl 'http://127.0.0.1:7890'
```

脚本使用当前登录账号，创建 `christmas-for-xiaocheng` 仓库，配置 GitHub Pages 并将当前提交推到 main。
它使用 `gift` 远程地址，保留原项目 `origin`。不会强推。
成功发布后的网址格式为 `https://<GitHub账号>.github.io/christmas-for-xiaocheng/`。
具体是否已发布，需要以实际 GitHub Actions 结果和公网访问验证为准。
