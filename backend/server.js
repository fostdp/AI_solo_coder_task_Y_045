const express = require('express');
const cors = require('cors');
const { saveGeoParam, saveTempCurve } = require('./database');
const AstronomyModule = require('./astronomy_module');
const ThermalPhysicsModule = require('./thermal_physics_module');

const app = express();
const PORT = 3000;

app.use(cors());
app.use(express.json());
app.use(express.static('../frontend'));

const astronomy = new AstronomyModule();
const thermalPhysics = new ThermalPhysicsModule();

class SimulationOrchestrator {
    constructor(astronomyModule, thermalModule) {
        this.astronomy = astronomyModule;
        this.thermal = thermalModule;
    }

    runFullSimulation(latitude, season, useAdaptive = true, samplingOptions = {}) {
        let solarData;
        if (useAdaptive) {
            solarData = this.astronomy.getAdaptiveSolarProfile(latitude, season, samplingOptions);
        } else {
            const profile = this.astronomy.getDailySolarProfile(latitude, season, 1);
            solarData = {
                profile,
                sampleCount: profile.length,
                sunrise: this.astronomy.getSunriseHour(latitude, season),
                sunset: this.astronomy.getSunsetHour(latitude, season)
            };
        }

        const solarProfile = solarData.profile;
        const thermalResult = this.thermal.processSolarInput(solarProfile, latitude);

        const combinedProfile = solarProfile.map((solarData, index) => ({
            time: solarData.hour,
            sunAngle: solarData.altitude,
            azimuth: solarData.azimuth,
            radiation: solarData.radiation,
            isDaytime: solarData.isDaytime,
            temperature: thermalResult.temperatureProfile[index]?.temperature || 15,
            sampleDensity: solarData.sampleDensity
        }));

        return {
            latitude,
            season,
            dayLength: this.astronomy.calculateDayLength(latitude, season),
            sunrise: solarData.sunrise,
            sunset: solarData.sunset,
            solarNoon: solarData.solarNoon,
            maxSunAngle: Math.max(...solarProfile.map(s => s.altitude)),
            solarConstant: this.astronomy.SOLAR_CONSTANT,
            sampleCount: solarProfile.length,
            criticalPoints: solarData.criticalPoints,
            hourlyData: combinedProfile,
            statistics: thermalResult.statistics,
            thermalLag: thermalResult.thermalLag,
            samplingMetadata: {
                strategy: useAdaptive ? 'adaptive_curved_based' : 'regular',
                densityRatio: solarProfile.length / 24
            }
        };
    }

    getSunPositionAtHour(latitude, season, hour) {
        return this.astronomy.getSunPosition(latitude, season, hour);
    }

    getTemperatureAtHour(latitude, season, hour) {
        const solarProfile = this.astronomy.getDailySolarProfile(latitude, season);
        return this.thermal.calculateTemperatureAtHour(solarProfile, hour, latitude);
    }
}

const simulator = new SimulationOrchestrator(astronomy, thermalPhysics);

app.get('/api/simulate', (req, res) => {
    const { latitude, season, useAdaptive = 'true' } = req.query;
    const lat = parseFloat(latitude);
    const useAdaptiveSampling = useAdaptive === 'true';

    try {
        const result = simulator.runFullSimulation(lat, season, useAdaptiveSampling);
        
        const geoParamId = saveGeoParam(
            lat, 
            season, 
            result.dayLength, 
            result.maxSunAngle
        );

        result.hourlyData.forEach(d => {
            saveTempCurve(geoParamId, d.time, d.temperature, d.sunAngle);
        });

        res.json({
            ...result,
            geoParamId
        });
    } catch (error) {
        console.error('Simulation error:', error);
        res.status(500).json({ error: 'Simulation failed', message: error.message });
    }
});

app.get('/api/astronomy/sun-position', (req, res) => {
    const { latitude, season, hour } = req.query;
    try {
        const position = simulator.getSunPositionAtHour(
            parseFloat(latitude), 
            season, 
            parseFloat(hour)
        );
        res.json(position);
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

app.get('/api/astronomy/solar-profile', (req, res) => {
    const { latitude, season, adaptive = 'true' } = req.query;
    try {
        const profile = adaptive === 'true'
            ? astronomy.getAdaptiveSolarProfile(parseFloat(latitude), season)
            : astronomy.getDailySolarProfile(parseFloat(latitude), season);
        res.json(profile);
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

app.get('/api/thermal/temperature', (req, res) => {
    const { latitude, season, hour } = req.query;
    try {
        const temperature = simulator.getTemperatureAtHour(
            parseFloat(latitude), 
            season, 
            parseFloat(hour)
        );
        res.json({ temperature, hour: parseFloat(hour) });
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

app.get('/api/astronomy/sunrise-sunset', (req, res) => {
    const { latitude, season, precision = 0.001 } = req.query;
    const result = astronomy.findSunriseSunset(
        parseFloat(latitude), 
        season, 
        parseFloat(precision)
    );
    res.json(result);
});

app.get('/api/astronomy/curvature', (req, res) => {
    const { latitude, season, hour } = req.query;
    const curvature = astronomy.calculateCurvature(
        parseFloat(latitude),
        season,
        parseFloat(hour)
    );
    res.json({
        latitude: parseFloat(latitude),
        season,
        hour: parseFloat(hour),
        curvature,
        curvatureClass: curvature > 0.01 ? 'high' : curvature > 0.001 ? 'medium' : 'low'
    });
});

app.get('/api/astronomy/sampling-report', (req, res) => {
    const { latitude, season } = req.query;
    const report = astronomy.getSamplingReport(parseFloat(latitude), season);
    res.json(report);
});

app.get('/api/astronomy/critical-points', (req, res) => {
    const { latitude, season } = req.query;
    const points = astronomy.identifyCriticalPoints(parseFloat(latitude), season);
    res.json({
        latitude: parseFloat(latitude),
        season,
        criticalPoints: points,
        totalCount: points.length,
        highPriorityCount: points.filter(p => p.priority >= 2).length
    });
});

app.get('/api/debug/modules', (req, res) => {
    res.json({
        modules: {
            astronomy: {
                name: 'AstronomyModule',
                version: '2.0.0',
                description: '天文几何计算模块 - 曲率驱动自适应采样，精确日出日落检测',
                features: [
                    '曲率分析算法 (curvature-based sampling)',
                    '二分法过零检测 (bisection zero-crossing)',
                    '关键时间点识别 (critical point detection)',
                    '自适应步长调整 (adaptive step sizing)',
                    '多优先级采样策略 (multi-priority sampling)'
                ],
                methods: [
                    'getDeclination',
                    'calculateHourAngle',
                    'calculateDayLength',
                    'calculateSunAltitude',
                    'calculateSunAzimuth',
                    'calculateSolarRadiation',
                    'calculateCurvature',
                    'findSunriseSunset',
                    'identifyCriticalPoints',
                    'generateAdaptiveSampling',
                    'getDailySolarProfile',
                    'getAdaptiveSolarProfile',
                    'getSamplingReport'
                ]
            },
            thermal: {
                name: 'ThermalPhysicsModule',
                version: '2.0.0',
                description: '热物理计算模块 - 接收太阳辐射，计算地表温度响应',
                methods: [
                    'calculateEquilibriumTemperature',
                    'calculateTemperatureResponse',
                    'calculateTemperatureAtHour',
                    'getTemperatureStatistics',
                    'calculateThermalLag',
                    'processSolarInput'
                ]
            }
        },
        architecture: {
            separationOfConcerns: '天文几何与热物理完全分离',
            dataFlow: 'AstronomyModule → SolarRadiation → ThermalPhysicsModule → Temperature',
            interface: '清晰的输入输出边界定义',
            algorithm: '曲率驱动自适应采样，最高精度3秒时间分辨率'
        }
    });
});

app.listen(PORT, () => {
    console.log(`🌍 晨昏线模拟服务器运行在 http://localhost:${PORT}`);
    console.log('');
    console.log('📦 模块化架构:');
    console.log('   ├── AstronomyModule - 天文几何计算');
    console.log('   └── ThermalPhysicsModule - 热物理温度响应');
    console.log('');
    console.log('🔗 API 端点:');
    console.log('   GET /api/simulate - 完整模拟');
    console.log('   GET /api/astronomy/sun-position - 太阳位置');
    console.log('   GET /api/astronomy/solar-profile - 太阳辐射剖面');
    console.log('   GET /api/thermal/temperature - 温度计算');
    console.log('   GET /api/debug/modules - 模块架构信息');
});
