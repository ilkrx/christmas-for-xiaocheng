# 验证与部署记录

本地验证日期：2026-12-17。GitHub CLI 授权后已完成 GitHub Pages 部署，并使用公网地址执行浏览器验证。

| 验证内容 | 执行结果 |
| --- | --- |
| `npm test` | 72 项通过，0 失败 |
| `npm run build` | 生产构建通过 |
| `npm run test:browser` | 3 项浏览器场景通过；最终横屏样式微调后重新检查横屏场景 |
| 桌面场景 | 固定称呼和全文正确；无编辑、手势、音乐设置、作者及底部说明；手动照片烟花完整结束 |
| 配乐 | 请求固定 MP3；约 18.68 秒；首次交互后播放；到末尾后循环回开头 |
| 手机场景 | iPhone 13 模拟竖屏与 CSS 横屏通过；360×640 小屏和减少动态效果模式通过 |
| 自动播放流程 | 小屏场景自然完成祝福 → 粒子文字 → 16 张照片烟花 → 星云照片墙 |
| 固定资源 | 16 张 WebP 全部加载成功，无网络请求错误；旧的浏览器祝福缓存、标题缓存和旧分享参数不改变内容 |
| 隐私接口 | 浏览器未请求摄像头；未请求手势模型、Supabase 或外部字体服务 |
| 生产资源 | 16 张 WebP、1 首 MP3、字体和前端文件，共约 4.7 MB；不包含 MediaPipe 模型 |
| 开发资源 | 本地开发服务的照片、MP3 分别返回 HTTP 200 / image/webp、HTTP 200 / audio/mpeg |
| 部署脚本 | PowerShell 语法解析通过；已创建仓库、推送 main 并启用 GitHub Pages |
| GitHub Actions | 首次部署运行 `50076305217` 的安装、72 项单元测试、构建与部署全部成功 |
| 公网首页 | `https://ilkrx.github.io/christmas-for-xiaocheng/` 返回 HTTP 200，HTTPS 已启用 |
| 公网浏览器 | 电脑、iPhone 13 模拟竖屏和横屏、360×640 小屏三项场景全部通过；覆盖照片、祝福、音乐循环、完整烟花流程及无摄像头调用 |

## 公网验证的运行方式

首次公网测试等待窗口 `load` 事件时超时，页面已显示场景，但媒体资源的加载使该事件迟迟未结束。
测试改为等待 `domcontentloaded` 后分别验证场景和每项资源，并显式使用本机代理。三项场景随后全部通过，没有更改网站功能。

```powershell
$env:TREE_TEST_URL = 'https://ilkrx.github.io/christmas-for-xiaocheng/'
$env:TREE_TEST_PROXY = 'http://127.0.0.1:7890'
npm run test:browser
```

公网验证使用本机代理，不能代表所有地区和网络条件的访问速度。站点资源均在同一个 GitHub Pages 域名下。

截图保存在本地 `artifacts` 目录，未加入源码提交。
真实 Safari 和微信内置浏览器尚待对应设备验收。
