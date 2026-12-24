# OTP Vault ／ 验证码保险库

一个**零依赖、免构建**的两步验证（2FA）验证码生成 Chrome 插件。赛博朋克发光风界面，中英文双语。

A dependency-free, build-free 2FA code generator Chrome extension with a cyberpunk glow UI, in Chinese & English.

---

## 📸 预览 / Preview

| 验证码列表 | 恢复代码 | 添加验证码 |
|-----------|---------|-----------|
| ![验证码列表](docs/preview-list.png) | ![恢复代码](docs/preview-codes.png) | ![添加](docs/preview-add.png) |

---

## ✨ 特性 / Features

- 🔐 **离线生成验证码**：纯本地计算，密钥不上传，不联网
- 🧮 **完整算法支持**：SHA-1 / SHA-256 / SHA-512，6 / 8 位，任意周期（不只是 30 秒）
- 🔗 **otpauth:// 一键导入**：直接粘贴链接自动解析全部参数，不丢失算法/位数/周期
- 🔑 **恢复代码保存**：独立 Tab 存储各服务的 recovery codes，点击一键复制
- 🌐 **中英文双语**：一键切换，界面即时翻译
- ⏱️ **环形倒计时**：每个验证码带彩色进度环，剩 10 秒变黄、5 秒变红
- 📋 **点击即复制**：点验证码自动复制到剪贴板
- ✏️ **编辑功能**：悬停条目点 ✎，可随时修改名称/密钥/算法/位数/周期；恢复代码同样支持编辑
- 💾 **导入/导出**：换设备轻松迁移
- 🎨 **赛博朋克风**：发光渐变 + 呼吸动画，好看不单调

---

## 📦 安装（免构建，直接加载）

1. 下载 `otp-vault.zip` 并解压到一个文件夹
2. 打开 Chrome，地址栏输入 `chrome://extensions` 回车
3. 右上角打开 **「开发者模式」** 开关
4. 点左上角 **「加载已解压的扩展程序」**
5. 选择解压出来的那个文件夹
6. 完成！工具栏出现 🔐 图标，点击即可用

> 无需 npm、无需编译、无需任何依赖。解压即用。

---

## 🧩 使用 / Usage

### 添加验证码

1. 点界面右下角 **「＋」**
2. **名称**：随便起，比如 `GitHub`
3. **密钥**：二选一
   - 粘贴 `otpauth://totp/...` 完整链接（自动识别算法/位数/周期）
   - 或粘贴纯 base32 密钥，再手动选算法/位数/周期
4. 点 **保存**

### 日常使用

- 打开插件，验证码实时显示，带倒计时环
- **点一下验证码**就复制到剪贴板
- 顶部搜索框可快速过滤

---

## 🔒 安全说明 / Security

- 所有密钥只存在浏览器本地 `chrome.storage.local`，**绝不上传**
- 代码零第三方依赖，可完全审计
- 导出格式为纯文本，请妥善保管，勿分享

---

## 🛠️ 技术 / Tech

- TOTP 算法用浏览器原生 **Web Crypto API**（HMAC）实现，无外部库
- Base32 解码、RFC 4226 动态截断均为手写
- Manifest V3

---

## 📄 License

MIT

## 🙏 第三方库

- [jsQR](https://github.com/cozmo/jsQR) — 二维码识别（MIT + NO CLAUDE License (MITNC-1.0)）
- [qrcodejs](https://github.com/davidshimjs/qrcodejs) — 二维码生成（MIT）

> 两个库均为原样引入，未修改。TOTP 算法为自研（Web Crypto + RFC 6238）。

---

## 💐 致谢 / Acknowledgments

- 感谢 [youbl/2fa-otp-extension](https://github.com/youbl/2fa-otp-extension) 提供的灵感与参考
- 感谢 **DeepSeek Harness**（deepseek-v4-pro）全程协助设计、开发、测试与打包
- 感谢 jsQR 与 qrcodejs 的开源作者


