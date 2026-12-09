# PORTALIS // 《战舰世界》每日随机选船

面向重度《战舰世界》（World of Warships）港口玩家的冷陶瓷白单屏随机选船与 3D 粒子海洋交互网页。

## 核心特性
- **白色高级感 3D WebGL2 引擎**：65,536 颗 GPGPU 阻尼弹簧呼吸粒子海洋 + 3D 精密建筑海图罗盘与错峰双声呐脉冲 + 14,400 点五大舰种（BB / CA / DD / CV / SS）可形变漂浮战舰。
- **懂老玩家的联合筛选**：支持「统一等级」与「分属性定级（如 `银币 X·★ + 金币 VII–X + 特种 VII–X`，精准跳过没配舰长的低级银币船）」、13 国籍、5 舰种、0 场开荒 / 吃灰抢救、每日固定值班单、锁定原槽位重抽、出航打卡冷却池与黑名单。
- **官方 Wargaming OpenID 授权（亚 / 欧 / 美三服）**：并发合并 `private.port`（不漏 0 场船）与 `ships/stats` 战绩，24h 百科缓存，内置 700 艘演示港口开箱即用。

---

## 一、本地运行

```bash
npm install
npm run dev
```
打开 `http://localhost:5173/` 即可体验；本地运行时可直接在右上角「账号与数据管理」弹窗内粘贴并保存自己的 `application_id`（仅落盘至被 `.gitignore` 忽略的 `server/local-config.json`）。

---

## 二、免费发布上线指南（GitHub + Vercel，推荐）

本仓库已内置 `vercel.json` 与 `api/[...path].ts` Serverless 适配，前后端同域托管，**零 CORS 问题、零密钥泄露风险**。

### 第 1 步：免费获取 Wargaming `application_id`（约 1 分钟）
1. 打开 [Wargaming Developer Room](https://developers.wargaming.net/)，用你的亚服/欧服/美服游戏账号登录；
2. 进入 **My applications** → 点击 **Add application**；
3. 应用名称随意填写，**应用类型务必选择 `Mobile` / `Standalone`**（避免固定 IP 白名单限制）；
4. 创建完成后复制 32 位 **`Application ID`**。

### 第 2 步：推送代码到你的 GitHub 仓库
```bash
git add .
git commit -m "feat: initial Portalis WoWS daily sortie app"
git branch -M main
git remote add origin https://github.com/<你的用户名>/<你的仓库名>.git
git push -u origin main
```
*(`.env`、`server/local-config.json`、`server/cache/` 均已在 `.gitignore` 中排除，不会泄露任何本地凭证。)*

### 第 3 步：Vercel 一键免费导入部署
1. 用 GitHub 账号登录 [vercel.com](https://vercel.com/) → 点击 **Add New → Project** → 导入你的 GitHub 仓库；
2. 展开 **Environment Variables（环境变量）**，添加：
   - `WG_APPLICATION_ID` = 第 1 步复制的 32 位 Application ID（必填）
   - `SESSION_SECRET` = 任意一串 32 位以上随机字母数字（推荐，用于签名登录 Cookie）
   - *(无需手动填写 `PUBLIC_ORIGIN`，服务端会自动识别你的 Vercel HTTPS 域名或绑定的自定义域名)*
3. 点击 **Deploy**，约 30 秒即可获得免费 HTTPS 网址；以后每次 `git push` 都会自动重新构建发布！
