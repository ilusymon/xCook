# 星厨房

> 属于我们的小厨房

星厨房是一款情侣点餐微信小程序。一方把想吃的完整菜单加入「愿望单」，另一方在「厨师端」接下愿望并逐道制作。当前版本采用共享厨房：分类、菜品和厨师端愿望池共享，吃货端愿望与日常记录按登录用户展示。首页支持微信登录和双人配对。登录后可生成 6 位邀请码，对方输入并确认后，双方首页会显示配对状态。邀请码有效期为 24 小时，配对成功后失效。配对用于记录搭档关系，厨房仍使用上述共享规则。

当前版本已将原来的「微信云开发 + 云数据库 + GitCode 图床」方案，替换为：

- `Go` 后端服务
- `MySQL` 业务数据库
- 七牛云 Kodo 或 MinIO 图片存储
- 小程序侧 `HTTP API + 轮询` 替代 `wx.cloud + watch`

## 功能特性

### 点菜端
- 分类浏览，快速查看想吃的菜
- 口味/加料选项选择，支持单选、多选
- 购物车与完整愿望单提交
- 愿望单保留菜品数量、口味选项、备注和总热量
- 愿望单列表、详情、取消和制作状态跟踪

### 厨师端
- 分类管理：新增、编辑、排序、启停、删除
- 菜品管理：新增、编辑、上下架、软删除
- 食材、步骤、视频配置
- 愿望单管理：接下愿望、逐道制作、完成

## 技术栈

| 层级 | 技术 |
|------|------|
| 前端 | 微信小程序原生框架 |
| UI 组件 | 原生组件与公共导航、主题样式 |
| 后端 | Go + Gin |
| 数据库 | MySQL + GORM |
| 图片存储 | 七牛云 Kodo / MinIO |
| 鉴权 | 微信登录 + JWT |
| 实时更新 | 小程序轮询 |

## 项目结构

```text
xCook/
├── backend/                  # Go 后端
│   ├── cmd/api/              # 服务启动入口
│   ├── internal/             # 配置、鉴权、模型、业务、上传
│   ├── docker-compose.yml     # 后端服务容器编排
│   ├── deploy.sh              # 一键部署脚本
│   └── .env.example
├── miniprogram/              # 微信小程序
└── design.md                 # 技术设计文档
```

## 快速开始

### 1. 配置后端

```bash
cd backend
cp .env.example .env
```

按需修改 `.env`：

- `MYSQL_*` 指向你的 MySQL
- `IMAGE_STORAGE_PROVIDER` 默认使用 `minio`，由 `MINIO_*` 指定连接配置。使用七牛时设置为 `qiniu`，并填写 `QINIU_*`
- `WECHAT_APP_ID` / `WECHAT_APP_SECRET` 填小程序后台配置
- 本地联调时可先保留 `WECHAT_ALLOW_DEBUG_AUTH=true`

MySQL 和自建 MinIO 需独立部署。通过 Docker Compose
运行后端时，如果依赖服务运行在宿主机，请将 `MYSQL_HOST` 和
`MINIO_ENDPOINT` 中的主机名设置为 `host.docker.internal`；如果依赖服务运行
在其他机器上，则填写其实际可访问地址。

### 2. 启动后端

在 `backend` 目录运行：

```bash
cd backend
docker compose up -d --build
```

Compose 只会构建并启动后端，服务端口由 `.env` 中的 `APP_PORT` 控制，默认
监听 `http://127.0.0.1:8080`。启动时会先自动执行内嵌的
`golang-migrate` SQL 迁移。

也可以不使用 Docker，直接在本机启动：

```bash
cd backend
go run ./cmd/api
```

服务启动时会先自动执行内嵌的 `golang-migrate` SQL 迁移，再监听 `http://127.0.0.1:8080`。

### 3. 一键部署到服务器

部署前确保本机已安装 Docker、SSH 和 SCP，服务器已安装 Docker 及 Compose
插件，并已正确配置 `backend/.env`。服务器地址通过 `SERVER_HOST` 环境变量传入，
不会写入仓库；SSH 用户、端口及部署目录可按需修改 `deploy.sh` 顶部配置区。然后在
`backend` 目录执行：

```bash
cd backend
chmod +x deploy.sh
SERVER_HOST=<服务器地址> ./deploy.sh
```

脚本会构建 Linux 镜像、导出并上传镜像和运行配置，然后在服务器的
`/opt/xcook-backend` 目录加载镜像并启动服务。ARM64 服务器请将脚本配置区的
`TARGET_PLATFORM` 改为 `linux/arm64`。脚本会将 `.env` 上传到服务器并设置为
仅所有者可读写，请妥善保管其中的密钥。

### 4. 配置小程序

复制配置模板：

```bash
cd miniprogram/config
cp secret.config.example.js secret.config.js
```

编辑 `secret.config.js`：

- `API_BASE_URL`: 后端地址
- `IMAGE_BASE_URL` 为图片访问根地址。MinIO 示例为 `http://127.0.0.1:9000/xcook-images`，七牛使用绑定的 HTTPS 域名，例如 `https://img.example.com`
- `LEGACY_IMAGE_BASE_URL` 可选。迁移完成后填入旧的 MinIO 图片根地址，已有的完整 URL 也会映射到七牛
- `POLL_INTERVAL`: 愿望单轮询间隔，默认 `5000`
- `DEBUG_OPEN_ID`: 本地调试可填一个固定值；正式环境留空

如果是真机调试，请把 `API_BASE_URL` 改成你电脑的局域网 IP，而不是 `127.0.0.1`。

小程序的 [project.config.json](/D:/projects/laixm/xCook/miniprogram/project.config.json) 已经使用占位 `appid`，不要把真实 `appid` 写回仓库。建议只在微信开发者工具本地维护真实配置，并使用 [project.private.config.json](/D:/projects/laixm/xCook/miniprogram/project.private.config.json) 保存个人配置；该文件已被 [.gitignore](/D:/projects/laixm/xCook/.gitignore) 忽略，不会进入 Git。

### 5. 检查小程序

```bash
cd miniprogram
npm test
```

前端没有第三方运行依赖，无需构建 npm。测试使用 Node.js 22 的内置测试工具，覆盖购物车、口味选择、提交、制作、轮询和页面入口检查。

打开项目时，请直接选择 [miniprogram](/D:/projects/laixm/xCook/miniprogram) 目录作为小程序项目根目录。

## 数据库迁移

项目已改为使用 `golang-migrate`，迁移文件位于：

```text
backend/internal/migrate/sql/
```

当前策略：

- 启动服务时自动执行 `Up()`
- 使用版本化 SQL，而不是 `GORM AutoMigrate`
- 默认分类也通过 migration seed 初始化
- 历史迁移已合并到 `000001_init_schema`；重新初始化时需同时重置业务表和 `schema_migrations` 迁移记录
- 新增表结构时，继续追加新的 `*.up.sql` / `*.down.sql`

## 主要接口

### 登录与上传
- `POST /api/auth/login`：微信登录换取 JWT
- `GET /api/pairing`：查看自己的搭档或有效邀请码
- `POST /api/pairing/invite`：获取或生成自己的邀请码
- `POST /api/pairing/join`：提交 `{"code":"012345"}` 完成配对
- `POST /api/uploads/images` 上传图片到配置的对象存储

### 业务接口

- `GET /api/users/me`
- `PATCH /api/users/me`：修改昵称，1～32 字
- `GET /api/menu`
- `GET /api/dishes/:id`
- `POST /api/dishes`
- `PUT /api/dishes/:id`
- `DELETE /api/dishes/:id`
- `GET /api/wishlists`
- `GET /api/wishlists/:id`
- `POST /api/wishlists`
- `PATCH /api/wishlists/:id/status`
- `PATCH /api/wishlists/:id/items/:itemIndex`
- `POST /api/categories`
- `PATCH /api/categories/:id`
- `DELETE /api/categories/:id`

分类排序使用 `PATCH /api/categories/:id`，请求体为 `{ "swapWith": 另一分类ID }`，在同一事务内交换排序。

## 页面与流程验证

全部 15 个注册页面采用暖奶油、巧克力描边和珊瑚橙的卡通绘本风。菜单、愿望单、厨房按选定高保真稿实现，四个主导航页使用公共底部导航。购物车实时保存，确认愿望展示数量、口味和备注；厨师接下后逐道推进制作，全部完成后自动进入饮食记录。加载失败可重试，提交失败保留已选菜品。

验证命令：小程序目录 `npm test`，后端目录 `go test ./...` 和 `go vet ./...`。离线编译与真机验收的边界见 [design-qa.md](design-qa.md)。卡通素材、旧素材归档和字体生成方式见 [卡通设计说明](design-assets/cartoon-kitchen/README.md)，设计源文件不进入小程序主包。

## 迁移说明

- `miniprogram/utils/cloud.js` 已改为 HTTP API 封装，页面调用方式基本不变
- `miniprogram/utils/upload.js` 先上传到后端，再由后端写入对象存储
- 原来的 `watch` 实时监听已替换为前端轮询
- 数据库继续使用历史 `orders` 表保存愿望单，旧 `/api/orders` 接口仅作兼容

### 从 MinIO 切换到七牛云

1. 在七牛控制台建图片专用空间，并绑定支持公开读取的自定义 HTTPS CDN 域名。大陆加速域名需完成 ICP 备案。[七牛域名配置](https://developer.qiniu.com/kodo/kb/5859/domain-name-to-access-the-storage-space)
2. 从空间概览取得 S3 空间名和区域 ID，填写 `QINIU_S3_BUCKET`、`QINIU_REGION`，并把图片域名填到 `QINIU_PUBLIC_BASE_URL`。在后端 `.env` 中配置此空间的上传密钥。[七牛 S3 空间与区域](https://developer.qiniu.com/kodo/4088/s3-access-domainname)
3. 迁移 MinIO 桶内的对象，保留 `images/` 和 `originals/` 下的原始对象键。切换前暂停旧端上传并补齐最后一次增量，核对迁移结果，再用新域名验证旧图。相对路径记录可以继续使用。[七牛迁移指南](https://developer.qiniu.com/kodo/12666/set-data-migration)
4. 将后端存储切换为 `qiniu`，小程序的 `IMAGE_BASE_URL` 同步改成新域名。若存在指向 MinIO 的历史完整 URL，填入 `LEGACY_IMAGE_BASE_URL`。用真机验证旧图显示、新图上传和新图显示。

## 注意事项

- 正式环境必须配置 `WECHAT_APP_ID` 和 `WECHAT_APP_SECRET`
- 本地开发若使用真机，请在小程序后台配置合法 request 域名
- 图片 URL 供小程序直接读取，写入权限由后端密钥控制
- 当前项目通过 `golang-migrate` 初始化和升级表结构

## License

MIT
