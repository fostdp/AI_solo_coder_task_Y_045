# 晨昏线移动与温度变化模拟

一个全栈地理科学模拟应用，实时展示地球自转过程中晨昏线移动和地表温度变化。

## 🎯 功能特性

- **Canvas地球渲染**：显示地球局部地表，包含昼夜区分和极地冰雪效果
- **晨昏线动画**：实时模拟地球自转，晨昏线平滑移动
- **太阳高度角计算**：根据纬度和季节计算太阳高度角变化
- **温度响应模拟**：地表颜色随温度实时变化
- **交互式控制**：
  - 纬度调节 (-90° 到 90°)
  - 季节选择 (春/夏/秋/冬)
  - 动画播放/暂停
  - 动画速度调节
- **数据可视化**：24小时温度曲线图
- **数据持久化**：SQLite存储地理参数和温度曲线

## 🏗️ 项目结构

```
Y_045/
├── backend/
│   ├── package.json      # 后端依赖配置
│   ├── server.js         # Express服务器和API接口
│   ├── database.js       # SQLite数据库操作
│   └── earth_sim.db      # SQLite数据库文件(运行后自动生成)
└── frontend/
    ├── index.html        # 前端页面
    └── app.js            # Canvas渲染和交互逻辑
```

## 🚀 快速开始

### 后端启动

1. 进入后端目录：
```bash
cd backend
```

2. 安装依赖：
```bash
npm install
```

3. 启动服务器：
```bash
node server.js
```

服务器将在 `http://localhost:3000` 启动

### 前端访问

在浏览器中打开：
```
http://localhost:3000
```

或直接打开 `frontend/index.html` 文件

## 📡 API 接口

### 计算地理参数
```
GET /api/calculate?latitude=30&season=summer
```

**参数：**
- `latitude`: 纬度 (-90 到 90)
- `season`: 季节 (spring/summer/autumn/winter)

**返回：**
```json
{
  "dayLength": 14.2,
  "maxSunAngle": 83.4,
  "hourlyData": [
    { "hour": 0, "sunAngle": 0, "temperature": 10 },
    ...
  ],
  "geoParamId": 1
}
```

### 获取历史记录
```
GET /api/recent
```

### 获取温度曲线
```
GET /api/temp-curve/:id
```

## 💾 数据库设计

### geo_params 表
- `id`: 主键
- `latitude`: 纬度
- `season`: 季节
- `day_length`: 日照时长
- `max_sun_angle`: 最大太阳高度角
- `created_at`: 创建时间

### temp_curves 表
- `id`: 主键
- `geo_param_id`: 关联地理参数ID
- `hour`: 小时 (0-23)
- `temperature`: 温度
- `sun_angle`: 太阳高度角

## 🎨 技术栈

**后端：**
- Node.js
- Express.js
- better-sqlite3 (SQLite数据库)
- CORS (跨域支持)

**前端：**
- HTML5 Canvas
- 原生 JavaScript
- CSS3 渐变和动画

## 📖 使用说明

1. **调节纬度**：拖动左侧滑块选择不同纬度，观察极地和赤道的差异
2. **选择季节**：点击季节按钮，观察不同季节日照时长的变化
3. **播放动画**：点击"播放"按钮开始地球自转模拟
4. **调节速度**：拖动速度滑块控制动画播放速度
5. **查看数据**：右侧信息面板实时显示日照时长、太阳高度角和当前温度

## 🔬 科学原理

- **太阳高度角**：根据纬度和赤纬角（由季节决定）计算
- **日照时长**：根据日出日落时角计算
- **温度模型**：基于太阳高度角的余弦函数，考虑大气延迟效应
- **晨昏线**：地球表面太阳高度角为0的点的连线

## 📝 注意事项

- 首次运行会自动创建SQLite数据库文件
- 所有计算参数都会保存到数据库供后续分析
- 建议使用现代浏览器（Chrome、Firefox、Edge）以获得最佳Canvas渲染效果
