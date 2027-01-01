# Rick’s Lab · 自动化实验室

[源仓库](https://github.com/rickcheng600-droid/rickcheng600-droid) · [GitHub Pages 设置](https://github.com/rickcheng600-droid/rickcheng600-droid/settings/pages)

单文件双语入口，包含 TankLab 和 PulseBench。初次使用跟随浏览器语言，后续优先使用本地记录。存储受限时仍能切换语言。实验通过独立的 iframe 运行，离开前请导出 CSV。实验、动画和导出无需联网，访问 GitHub 上的文档和源码需要网络。

## 本地预览

在仓库根目录使用 Node.js 24 运行下列命令。构建不需要安装依赖。

```sh
node pages/build.mjs
```

直接在浏览器中打开生成的 `pages/dist/index.html`。也可以使用 Python 3 启动本地服务器。

```sh
python -m http.server 8080 --bind 127.0.0.1 --directory pages/dist
```

访问 [首页](http://127.0.0.1:8080/)、[TankLab](http://127.0.0.1:8080/#tanklab) 或 [PulseBench](http://127.0.0.1:8080/#pulsebench)。若直接打开了模板 `pages/index.html`，将无法运行实验。

## 验证

测试复用 TankLab 锁定的 playwright-core 和本机 Chrome。若 Chrome 不在 /usr/bin/google-chrome，请将环境变量 CHROME_BIN 设为实际可执行文件路径。

```sh
npm ci --prefix tanklab --ignore-scripts --no-fund --no-audit
node tanklab/scripts/check.mjs
node pulsebench/scripts/check.mjs
node pages/build.mjs
node pages/test.mjs
```

网站测试覆盖项目子路径、语言切换、返回导航、断网、两组模型示例、CSV 导出和下载内容逐字节比较。要复跑项目原有的浏览器检查，分别在前两个 check.mjs 命令后加 `--browser`。

## 手动部署

1. 确认待发布的源文件和工作流已进入默认分支 main。构建结果由工作流临时生成，不需要把 dist 加入 Git。
2. 打开仓库 Settings → Pages → Build and deployment，将 Source 设为 GitHub Actions。
3. 在 Actions → Automation Lab Pages 中选择 Run workflow，分支选 main，再启动运行。普通 push 不触发发布。
4. 等待 build 验证通过，再查看 deploy 的 github-pages 环境链接。默认项目地址为 https://rickcheng600-droid.github.io/rickcheng600-droid/ 。如设置自定义域名，以实际部署输出为准。
5. 在发布地址上刷新两个带哈希的实验链接，检查语言、动画、下载和 CSV。后续更新也须手动运行。需要回退时，将 main 恢复至已验证的网站版本，再手动运行。临时停用可在 Pages 设置中取消发布。

工作流仅上传 pages/dist 下的单个 index.html。构建任务只读取仓库，部署任务获得 Pages 与 OIDC 所需权限。发布的网站可公开访问。

## 复用与许可

- 构建时只读取两个项目的独立 HTML 和 coast.svg，编码后嵌入产物。原始文件和其中的版权声明不变。卡片图为示意图，分别采用积分饱和示例前 60 秒数据和默认 100 ms 采样示例。仿真数值由原工具计算。
- [TankLab MIT](../tanklab/LICENSE) 和 [PulseBench MIT](../pulsebench/LICENSE) 分别只适用于各自目录。主页、动画、网站代码和新增插图不纳入这两份许可。

## English quick start

From the repository root, run `node pages/build.mjs` with Node.js 24 and open `pages/dist/index.html`. The self-contained page supports English and Chinese. Open `#tanklab` or `#pulsebench` to launch a lab. Export CSV before returning to the list. Standalone downloads preserve the source bytes and original notices.

For local checks, install the locked driver in tanklab and run the verification commands above. Set CHROME_BIN to your Chrome executable if needed. For deployment, select GitHub Actions in Settings → Pages, then manually run Automation Lab Pages on main. Only the generated page is uploaded. Neither project’s MIT license extends to the profile, animations or website interface.

[GitHub Pages publishing sources](https://docs.github.com/en/pages/getting-started-with-github-pages/configuring-a-publishing-source-for-your-github-pages-site) · [Custom workflows](https://docs.github.com/en/pages/getting-started-with-github-pages/using-custom-workflows-with-github-pages)
