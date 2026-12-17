# 煤婆 · 鄂尔多斯煤炭供需 H5

采购方在地图上找煤、按煤质筛选、比较到货路线。销售方提交标准报价，审核通过后，采购方就能看到新货源。

**[打开手机体验站](https://meijian-ordos-lab-1216.youngbell128.chatgpt.site/)**　·　[采购入口](https://meijian-ordos-lab-1216.youngbell128.chatgpt.site/?entry=buyer)　·　[销售入口](https://meijian-ordos-lab-1216.youngbell128.chatgpt.site/?entry=seller)

<a href="https://meijian-ordos-lab-1216.youngbell128.chatgpt.site/"><img src="./mobile-login.png" width="150" alt="扫描打开煤婆手机登录页"></a>

手机站需要管理员单独签发的访问码。二维码只包含登录网址。**查看源码或本地试用无需访问码。**

## 两分钟本地试用

使用 Node.js 24 或以上版本。项目使用内置 SQLite，无需安装第三方运行依赖。

```sh
git clone https://github.com/suierchencolumbia/meipo-h5.git
cd meipo-h5
npm test
npm start
```

打开 [http://127.0.0.1:3000/](http://127.0.0.1:3000/)。请选择相应的本地体验按钮。直接打开 HTML 或只启动静态文件服务将无法使用审核接口。

| 角色 | 在本地试一试 |
| --- | --- |
| [销售方](http://127.0.0.1:3000/?entry=seller) | 点「本地体验销售方」，录入一笔敬老院煤矿的挂牌报价，填完必填项后提交审核。 |
| [审核后台](http://127.0.0.1:3000/?entry=admin) | 点「进入审核后台」，在待审核中查看详情，选择通过或填写原因退回。 |
| [采购方](http://127.0.0.1:3000/?entry=buyer) | 点「本地体验采购方」，筛选「仅销售方上传」，选择康巴什区作为收货地，查看里程和价格。 |

建议同时打开三个标签页。审核通过后，处于前台的采购页面每 15 秒同步一次，也可以点「刷新」。销售方改价会暂停展示并重新送审。试用完成后按 Ctrl+C 停止服务。

## 业务说明

- 报价包含挂牌、竞价、询价和邀约四类。邀约标记用于展示交易类型，所有通过审核的记录对获授权采购方可见。请勿录入保密条款。
- 销售方按访问码隔离。审核员可以通过、退回、下架，签发或撤销本地访问码。服务端校验角色、归属、报价有效期和记录版本。
- 可按热值、硫分、灰分、价格、数量及距离筛选，调整卡片标签，关注矿点报价，从 Excel 粘贴矿点坐标。
- 46 个矿点与 9 个旗区参考点预置 414 组普通驾车里程。选「敬老院煤矿 → 康巴什区」可核对约 73.8 km。矿点和交收地需另行核实。
- 自定义收货点查路会向 OSRM 发送坐标。高德跳转会携带起终点。普通驾车路线未考虑货车限行、限高和限重。专业货车接口默认关闭。
- 「测算与复盘」使用独立的历史公开样例。日签仅供娱乐。此项目用于演示，不向交易中心发起交易或结算。

## 给开发者和 AI 的阅读顺序

| 从这里开始 | 负责什么 |
| --- | --- |
| [portal.js](portal.js) | 三种身份、审核面板、访问码管理、同步和里程查询 |
| [app.js](app.js) · [map.js](map.js) · [app.css](app.css) | 报价表单、采购列表、标签筛选、地图交互和移动端布局 |
| [worker.js](worker.js) · [schema.sql](schema.sql) | 权限判断、存储与审核逻辑、路线接口 |
| [demo.mjs](demo.mjs) · [server.mjs](server.mjs) | 本地资源清单、内存数据库、仅限回环地址的 HTTP 服务 |
| [sample-market.json](sample-market.json) · [aliases.json](aliases.json) · [routes.json](routes.json) | 八条模拟供需、矿名匹配和预计算路线 |
| [lab-logic.js](lab-logic.js) · [lab-ui.js](lab-ui.js) | 历史交易演练、价格试算与复盘 |
| [test.mjs](test.mjs) | 权限隔离、重复审核、退回改价、重新审核、撤回、撤销访问码和里程测试 |

**本地运行边界**　仓库是独立演示快照。本地服务允许同机访问者直接体验审核员，运行时写入内存数据库，重启后清空。浏览器可保留收藏、偏好和补录坐标。请勿将本地服务通过端口转发公开。上线前应接入独立身份认证、持久数据库及服务端密钥管理。

本仓库不含线上访问码、管理员身份、生产数据库或完整的挂牌快照。请勿把任何真实凭据放进源码、Issue 或给 AI 的提示词。

## 资料与署名

- [内蒙古煤炭交易中心](https://nmgctc.com.cn/)公开栏目供业务参考。大厅价格、数量及煤质为虚构示例，与矿方实际报价无关。[历史演练数据](lab-market.js)另列公开来源与样本时间。
- 矿点参考 [Global Energy Monitor · Global Coal Mine Tracker](https://globalenergymonitor.org/projects/global-coal-mine-tracker/)，按区域筛选、匹配别名并转换格式，遵循 [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/)。地理示意使用 [Natural Earth](https://www.naturalearthdata.com/) 及 DataV 区域参考。
- 里程基于 © [OpenStreetMap 贡献者](https://www.openstreetmap.org/copyright) 与 [OSRM](https://project-osrm.org/) 的道路规划，样本日期为 2026 年 12 月 17 日。
- 黄历采用 [6tail/lunar-javascript](https://github.com/6tail/lunar-javascript)，保留 [MIT 许可](lunar.LICENSE)。
