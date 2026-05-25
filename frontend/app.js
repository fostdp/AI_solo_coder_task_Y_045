const earthCanvas = document.getElementById('earthCanvas');
const earthCtx = earthCanvas.getContext('2d');
const tempCanvas = document.getElementById('tempCanvas');
const tempCtx = tempCanvas.getContext('2d');

let latitude = 30;
let season = 'summer';
let currentHour = 12;
let isPlaying = false;
let animationSpeed = 1;
let animationId = null;
let simulationData = null;

const latitudeSlider = document.getElementById('latitude');
const latValue = document.getElementById('latValue');
const seasonBtns = document.querySelectorAll('.season-btn');
const playBtn = document.getElementById('playBtn');
const resetBtn = document.getElementById('resetBtn');
const speedSlider = document.getElementById('speed');
const speedValue = document.getElementById('speedValue');
const timeDisplay = document.getElementById('timeDisplay');
const dayLengthEl = document.getElementById('dayLength');
const maxSunAngleEl = document.getElementById('maxSunAngle');
const currentTempEl = document.getElementById('currentTemp');
const currentSunAngleEl = document.getElementById('currentSunAngle');
const sunriseEl = document.getElementById('sunrise');
const sunsetEl = document.getElementById('sunset');
const thermalLagEl = document.getElementById('thermalLag');
const solarConstantEl = document.getElementById('solarConstant');
const sampleCountEl = document.getElementById('sampleCount');

class FrontendAstronomy {
    constructor() {
        this.EARTH_AXIAL_TILT = 23.44 * Math.PI / 180;
        this.EARTH_RADIUS_KM = 6371;
    }
    
    getDeclination(season) {
        switch(season) {
            case 'summer': return this.EARTH_AXIAL_TILT;
            case 'winter': return -this.EARTH_AXIAL_TILT;
            default: return 0;
        }
    }
    
    getDeclinationDegrees(season) {
        return this.getDeclination(season) * 180 / Math.PI;
    }
    
    calculateHourAngle(hour) {
        return ((hour - 12) / 12) * Math.PI;
    }
    
    sphericalToCartesian(altitude, azimuth, radius = 1) {
        const altRad = altitude * Math.PI / 180;
        const azRad = azimuth * Math.PI / 180;
        return {
            x: radius * Math.cos(altRad) * Math.sin(azRad),
            y: radius * Math.sin(altRad),
            z: radius * Math.cos(altRad) * Math.cos(azRad)
        };
    }
    
    cartesianToSpherical(x, y, z) {
        const radius = Math.sqrt(x * x + y * y + z * z);
        const altitude = Math.asin(y / radius) * 180 / Math.PI;
        const azimuth = Math.atan2(x, z) * 180 / Math.PI;
        return { altitude, azimuth, radius };
    }
    
    calculateSunPosition3D(latitude, season, hour) {
        const latRad = latitude * Math.PI / 180;
        const declination = this.getDeclination(season);
        const hourAngle = this.calculateHourAngle(hour);
        
        const sinAltitude = Math.sin(latRad) * Math.sin(declination) + 
                            Math.cos(latRad) * Math.cos(declination) * Math.cos(hourAngle);
        
        const altitude = Math.asin(Math.max(-1, Math.min(1, sinAltitude))) * 180 / Math.PI;
        
        let azimuth = 0;
        if (altitude > -90 && altitude < 90) {
            const cosAzimuth = (Math.sin(declination) - Math.sin(latRad) * Math.sin(altitude * Math.PI / 180)) /
                              (Math.cos(latRad) * Math.cos(altitude * Math.PI / 180));
            azimuth = Math.acos(Math.max(-1, Math.min(1, cosAzimuth))) * 180 / Math.PI;
            if (hourAngle > 0) azimuth = 360 - azimuth;
        }
        
        return {
            altitude: Math.max(0, altitude),
            azimuth: azimuth,
            hourAngle: hourAngle * 180 / Math.PI,
            declination: declination * 180 / Math.PI,
            isVisible: altitude > 0,
            ...this.sphericalToCartesian(altitude, azimuth)
        };
    }
    
    calculateSunAltitude(lat, season, hour) {
        const position = this.calculateSunPosition3D(lat, season, hour);
        return position.altitude;
    }
    
    calculateSunAzimuth(lat, season, hour) {
        const position = this.calculateSunPosition3D(lat, season, hour);
        return position.azimuth;
    }
    
    calculateDayLength(lat, season) {
        const latRad = lat * Math.PI / 180;
        const declination = this.getDeclination(season);
        
        const tanLat = Math.tan(latRad);
        const tanDec = Math.tan(declination);
        const cosHourAngle = -tanLat * tanDec;
        
        if (cosHourAngle >= 1) return 0;
        if (cosHourAngle <= -1) return 24;
        
        const hourAngle = Math.acos(cosHourAngle);
        return (hourAngle * 24) / Math.PI;
    }
    
    findSunriseSunset(latitude, season, precision = 0.001) {
        const dayLength = this.calculateDayLength(latitude, season);
        if (dayLength === 0 || dayLength === 24) {
            return { sunrise: null, sunset: null, isPolar: dayLength === 24 ? 'day' : 'night' };
        }

        const findZeroCrossing = (startHour, endHour) => {
            let low = startHour;
            let high = endHour;
            let iterations = 0;
            const maxIterations = 50;

            while (high - low > precision && iterations < maxIterations) {
                const mid = (low + high) / 2;
                const alt = this.calculateSunAltitude(latitude, season, mid);
                if (alt <= 0) {
                    low = mid;
                } else {
                    high = mid;
                }
                iterations++;
            }
            return (low + high) / 2;
        };

        const sunrise = findZeroCrossing(4, 9);
        const sunset = findZeroCrossing(15, 20);

        return {
            sunrise: sunrise,
            sunset: sunset,
            solarNoon: (sunrise + sunset) / 2,
            dayLength: sunset - sunrise
        };
    }
    
    calculateTerminatorCurvature(latitude, season, longitude = 0) {
        const declination = this.getDeclination(season);
        const latRad = latitude * Math.PI / 180;
        const lonRad = longitude * Math.PI / 180;
        
        const numerator = Math.tan(declination) * Math.sin(latRad);
        const curvature = numerator / Math.sqrt(1 + Math.pow(Math.tan(declination) * Math.cos(latRad), 2));
        
        return {
            curvature: Math.abs(curvature),
            curvatureRadius: this.EARTH_RADIUS_KM / Math.max(Math.abs(curvature), 0.001),
            tiltAngle: declination * 180 / Math.PI,
            description: this.getCurvatureDescription(curvature)
        };
    }
    
    getCurvatureDescription(curvature) {
        const absCurvature = Math.abs(curvature);
        if (absCurvature < 0.01) return '近乎直线';
        if (absCurvature < 0.1) return '轻微弯曲';
        if (absCurvature < 0.3) return '中等弯曲';
        return '显著弯曲';
    }
    
    generateTerminatorPath(canvasWidth, canvasHeight, centerX, centerY, radius, season, hour) {
        const points = [];
        const declination = this.getDeclination(season);
        const decDegrees = declination * 180 / Math.PI;
        
        const terminatorOffset = (hour - 12) * 15;
        
        for (let angle = -Math.PI / 2; angle <= Math.PI / 2; angle += 0.05) {
            const lon = angle * 180 / Math.PI;
            const solarLongitude = lon + terminatorOffset;
            
            if (Math.abs(solarLongitude) > 90 && Math.abs(solarLongitude) < 270) {
                const lat = Math.atan(-Math.cos(solarLongitude * Math.PI / 180) / Math.tan(declination)) * 180 / Math.PI;
                const x = centerX + Math.cos(lat * Math.PI / 180) * Math.sin(angle) * radius;
                const y = centerY - Math.sin(lat * Math.PI / 180) * radius;
                points.push({ x, y, latitude: lat, longitude: lon });
            }
        }
        
        return points;
    }
    
    calculateEquatorialSunTrajectory() {
        const trajectory = [];
        for (let hour = 0; hour < 24; hour += 0.5) {
            const position = this.calculateSunPosition3D(0, 'spring', hour);
            trajectory.push({
                hour,
                ...position,
                expectedAzimuth: hour < 12 ? 90 : 270
            });
        }
        return trajectory;
    }
    
    validateEquatorialTrajectory() {
        const springPosition = this.calculateSunPosition3D(0, 'spring', 6);
        const summerPosition = this.calculateSunPosition3D(0, 'summer', 12);
        
        return {
            springEquinoxSunriseAzimuth: springPosition.azimuth,
            summerSolsticeNoonAltitude: summerPosition.altitude,
            azimuthAccuracyDegrees: Math.abs(springPosition.azimuth - 90),
            altitudeAccuracyDegrees: Math.abs(summerPosition.altitude - 90),
            isAzimuthCorrect: Math.abs(springPosition.azimuth - 90) < 5,
            isAltitudeCorrect: Math.abs(summerPosition.altitude - 66.56) < 1
        };
    }
}

class FrontendThermal {
    constructor() {
        this.BASE_TEMP = 15;
        this.ATMOSPHERE_TIME_CONSTANT = 4;
        this.GROUND_TIME_CONSTANT = 8;
        this.LATITUDE_GRADIENT = 0.4;
        this.SOLAR_COEFFICIENT = 0.015;
        this.SOLAR_CONSTANT = 1361;
    }
    
    calculateTemperature(lat, season, hour, astronomy) {
        const solarRadiation = this.calculateRadiation(lat, season, hour, astronomy);
        const latitudeCorrection = -Math.abs(lat) * this.LATITUDE_GRADIENT;
        const radiativeHeating = solarRadiation * this.SOLAR_COEFFICIENT;
        
        return this.BASE_TEMP + latitudeCorrection + radiativeHeating + 
               Math.sin((hour / 24) * Math.PI * 2) * 2;
    }
    
    calculateRadiation(lat, season, hour, astronomy) {
        const altitude = astronomy.calculateSunAltitude(lat, season, hour);
        if (altitude <= 0) return 0;
        
        const altitudeRad = altitude * Math.PI / 180;
        const airMass = 1 / Math.sin(altitudeRad);
        const transmission = Math.exp(-0.1 * airMass);
        const directRadiation = this.SOLAR_CONSTANT * Math.sin(altitudeRad) * transmission;
        const diffuseRadiation = this.SOLAR_CONSTANT * 0.1 * Math.sin(altitudeRad);
        
        return directRadiation + diffuseRadiation;
    }
}

const astronomyModule = new FrontendAstronomy();
const thermalModule = new FrontendThermal();

latitudeSlider.addEventListener('input', (e) => {
    latitude = parseInt(e.target.value);
    latValue.textContent = latitude;
    fetchSimulationData();
});

seasonBtns.forEach(btn => {
    btn.addEventListener('click', () => {
        seasonBtns.forEach(b => b.classList.remove('active'));
        btn.classList.add('active');
        season = btn.dataset.season;
        fetchSimulationData();
    });
});

playBtn.addEventListener('click', () => {
    isPlaying = !isPlaying;
    playBtn.textContent = isPlaying ? '⏸ 暂停' : '▶ 播放';
    if (isPlaying) {
        animate();
    }
});

resetBtn.addEventListener('click', () => {
    currentHour = 12;
    isPlaying = false;
    playBtn.textContent = '▶ 播放';
    if (animationId) cancelAnimationFrame(animationId);
    updateDisplay();
    render();
});

speedSlider.addEventListener('input', (e) => {
    animationSpeed = parseFloat(e.target.value);
    speedValue.textContent = animationSpeed.toFixed(1);
});

async function fetchSimulationData() {
    try {
        const response = await fetch(`http://localhost:3000/api/simulate?latitude=${latitude}&season=${season}&useAdaptive=true`);
        simulationData = await response.json();
        updateInfoPanel();
        render();
    } catch (error) {
        console.error('获取数据失败:', error);
    }
}

function updateInfoPanel() {
    if (!simulationData) return;
    dayLengthEl.textContent = simulationData.dayLength.toFixed(1) + ' 小时';
    maxSunAngleEl.textContent = simulationData.maxSunAngle.toFixed(1) + '°';
    
    if (sunriseEl) sunriseEl.textContent = formatTime(simulationData.sunrise);
    if (sunsetEl) sunsetEl.textContent = formatTime(simulationData.sunset);
    if (thermalLagEl) thermalLagEl.textContent = simulationData.thermalLag?.thermalLagHours?.toFixed(1) + ' 小时';
    if (solarConstantEl) solarConstantEl.textContent = simulationData.solarConstant?.toFixed(0) + ' W/m²';
    if (sampleCountEl) sampleCountEl.textContent = simulationData.sampleCount;
}

function formatTime(hours) {
    const h = Math.floor(hours);
    const m = Math.floor((hours % 1) * 60);
    return `${h.toString().padStart(2, '0')}:${m.toString().padStart(2, '0')}`;
}

function updateDisplay() {
    const hours = Math.floor(currentHour);
    const minutes = Math.floor((currentHour % 1) * 60);
    timeDisplay.textContent = `${hours.toString().padStart(2, '0')}:${minutes.toString().padStart(2, '0')}`;
    
    if (simulationData) {
        const hourIndex = Math.floor(currentHour) % 24;
        const currentData = simulationData.hourlyData[hourIndex];
        if (currentData) {
            currentTempEl.textContent = currentData.temperature.toFixed(1) + '°C';
            currentSunAngleEl.textContent = currentData.sunAngle.toFixed(1) + '°';
        }
    }
}

function animate() {
    if (!isPlaying) return;
    
    currentHour += 0.05 * animationSpeed;
    if (currentHour >= 24) currentHour = 0;
    
    updateDisplay();
    render();
    
    animationId = requestAnimationFrame(animate);
}

function render() {
    renderEarth();
    renderTempChart();
}

function renderEarth() {
    const width = earthCanvas.width;
    const height = earthCanvas.height;
    
    earthCtx.fillStyle = '#0a0a1a';
    earthCtx.fillRect(0, 0, width, height);
    
    drawStars();
    
    const centerX = width / 2;
    const centerY = height / 2;
    const earthRadius = 220;
    
    const terminatorX = centerX + (currentHour - 12) * 15;
    
    drawEarthSurface(centerX, centerY, earthRadius, terminatorX, currentHour);
    const { terminatorPath, curvatureInfo } = drawTerminator(centerX, centerY, earthRadius, currentHour);
    drawLatitudeLine(centerX, centerY, earthRadius, latitude);
    drawSunIndicator(centerX, centerY, earthRadius, terminatorX);
    drawInfoOverlay(centerX, centerY, earthRadius, curvatureInfo);
    
    if (Math.abs(latitude) < 1) {
        drawEquatorialSunPath(centerX, centerY, earthRadius);
    }
}

function drawEquatorialSunPath(centerX, centerY, radius) {
    const trajectory = astronomyModule.calculateEquatorialSunTrajectory();
    
    earthCtx.strokeStyle = 'rgba(255, 215, 0, 0.6)';
    earthCtx.lineWidth = 2;
    earthCtx.setLineDash([5, 3]);
    earthCtx.beginPath();
    
    let firstPoint = true;
    trajectory.forEach(point => {
        if (point.isVisible) {
            const x = centerX + (point.x * radius);
            const y = centerY - (point.y * radius);
            
            if (firstPoint) {
                earthCtx.moveTo(x, y);
                firstPoint = false;
            } else {
                earthCtx.lineTo(x, y);
            }
        }
    });
    earthCtx.stroke();
    earthCtx.setLineDash([]);
    
    const validation = astronomyModule.validateEquatorialTrajectory();
    earthCtx.fillStyle = validation.isAzimuthCorrect ? 'rgba(0, 255, 0, 0.8)' : 'rgba(255, 0, 0, 0.8)';
    earthCtx.font = 'bold 12px Arial';
    earthCtx.textAlign = 'left';
    earthCtx.fillText(`赤道太阳轨迹验证: ${validation.isAzimuthCorrect ? '正确' : '错误'}`, 20, 30);
    earthCtx.fillText(`日出方位角: ${validation.springEquinoxSunriseAzimuth.toFixed(1)}° (预期 90°)`, 20, 50);
}

function drawStars() {
    for (let i = 0; i < 100; i++) {
        const x = Math.random() * earthCanvas.width;
        const y = Math.random() * earthCanvas.height;
        const size = Math.random() * 2;
        earthCtx.fillStyle = `rgba(255, 255, 255, ${Math.random() * 0.8})`;
        earthCtx.beginPath();
        earthCtx.arc(x, y, size, 0, Math.PI * 2);
        earthCtx.fill();
    }
}

function drawEarthSurface(centerX, centerY, radius, terminatorX, hour) {
    for (let angle = -Math.PI / 2; angle <= Math.PI / 2; angle += 0.02) {
        for (let latAngle = -Math.PI / 2; latAngle <= Math.PI / 2; latAngle += 0.02) {
            const x = centerX + Math.cos(latAngle) * Math.sin(angle) * radius;
            const y = centerY - Math.sin(latAngle) * radius;
            
            const lat = latAngle * 180 / Math.PI;
            const isDay = x < terminatorX;
            
            let color;
            const temp = thermalModule.calculateTemperature(lat, season, hour, astronomyModule);
            color = getTerrainColor(lat, temp, isDay);
            
            earthCtx.fillStyle = color;
            earthCtx.beginPath();
            earthCtx.arc(x, y, 3, 0, Math.PI * 2);
            earthCtx.fill();
        }
    }
}

function getTerrainColor(lat, temp, isDay) {
    if (Math.abs(lat) > 66) {
        return isDay ? '#e8f4f8' : '#8fa8b8';
    }
    
    if (!isDay) {
        if (temp > 15) return '#1a472a';
        if (temp > 5) return '#2d5a3d';
        return '#1e3d5f';
    }
    
    if (temp > 25) return '#7cb342';
    if (temp > 20) return '#558b2f';
    if (temp > 15) return '#33691e';
    if (temp > 10) return '#4a6741';
    return '#5d6d7e';
}

function drawTerminator(centerX, centerY, radius, currentHour) {
    const terminatorPath = astronomyModule.generateTerminatorPath(
        earthCanvas.width, earthCanvas.height,
        centerX, centerY, radius,
        season, currentHour
    );
    
    const curvatureInfo = astronomyModule.calculateTerminatorCurvature(latitude, season);
    
    if (terminatorPath.length > 1) {
        const gradient = earthCtx.createLinearGradient(
            centerX - radius, 0, 
            centerX + radius, 0
        );
        gradient.addColorStop(0, 'rgba(255, 220, 150, 0.2)');
        gradient.addColorStop(0.4, 'rgba(255, 180, 80, 0.5)');
        gradient.addColorStop(0.5, 'rgba(255, 150, 50, 0.6)');
        gradient.addColorStop(0.6, 'rgba(255, 180, 80, 0.5)');
        gradient.addColorStop(1, 'rgba(50, 100, 150, 0.2)');
        
        earthCtx.strokeStyle = gradient;
        earthCtx.lineWidth = 35;
        earthCtx.lineCap = 'round';
        earthCtx.lineJoin = 'round';
        earthCtx.beginPath();
        earthCtx.moveTo(terminatorPath[0].x, terminatorPath[0].y);
        
        for (let i = 1; i < terminatorPath.length; i++) {
            earthCtx.lineTo(terminatorPath[i].x, terminatorPath[i].y);
        }
        earthCtx.stroke();
        
        earthCtx.strokeStyle = 'rgba(255, 200, 100, 0.8)';
        earthCtx.lineWidth = 3;
        earthCtx.stroke();
    }
    
    return { terminatorPath, curvatureInfo };
}

function drawLatitudeLine(centerX, centerY, radius, lat) {
    const latRad = lat * Math.PI / 180;
    const y = centerY - Math.sin(latRad) * radius;
    const xRadius = Math.cos(latRad) * radius;
    
    earthCtx.strokeStyle = 'rgba(255, 100, 100, 0.8)';
    earthCtx.lineWidth = 3;
    earthCtx.setLineDash([10, 5]);
    earthCtx.beginPath();
    earthCtx.moveTo(centerX - xRadius, y);
    earthCtx.lineTo(centerX + xRadius, y);
    earthCtx.stroke();
    earthCtx.setLineDash([]);
    
    earthCtx.fillStyle = '#ff6b6b';
    earthCtx.beginPath();
    earthCtx.arc(centerX, y, 8, 0, Math.PI * 2);
    earthCtx.fill();
    earthCtx.fillStyle = '#fff';
    earthCtx.font = 'bold 12px Arial';
    earthCtx.textAlign = 'center';
    earthCtx.fillText(`${lat}°`, centerX, y + 25);
}

function drawSunIndicator(centerX, centerY, radius, terminatorX) {
    const sunX = terminatorX - radius - 80;
    const sunY = centerY - 100;
    
    const sunGradient = earthCtx.createRadialGradient(sunX, sunY, 0, sunX, sunY, 60);
    sunGradient.addColorStop(0, '#fff7e6');
    sunGradient.addColorStop(0.3, '#ffd700');
    sunGradient.addColorStop(0.6, '#ffaa00');
    sunGradient.addColorStop(1, 'rgba(255, 170, 0, 0)');
    
    earthCtx.fillStyle = sunGradient;
    earthCtx.beginPath();
    earthCtx.arc(sunX, sunY, 60, 0, Math.PI * 2);
    earthCtx.fill();
    
    earthCtx.strokeStyle = 'rgba(255, 215, 0, 0.5)';
    earthCtx.lineWidth = 2;
    for (let i = 0; i < 12; i++) {
        const angle = (i / 12) * Math.PI * 2;
        const startX = sunX + Math.cos(angle) * 70;
        const startY = sunY + Math.sin(angle) * 70;
        const endX = sunX + Math.cos(angle) * 90;
        const endY = sunY + Math.sin(angle) * 90;
        earthCtx.beginPath();
        earthCtx.moveTo(startX, startY);
        earthCtx.lineTo(endX, endY);
        earthCtx.stroke();
    }
}

function drawInfoOverlay(centerX, centerY, radius, curvatureInfo = null) {
    const left = centerX - radius;
    const right = centerX + radius;
    
    earthCtx.fillStyle = '#ffd700';
    earthCtx.font = 'bold 16px Arial';
    earthCtx.textAlign = 'center';
    earthCtx.fillText('☀ 白昼', left + 60, centerY - radius + 30);
    
    earthCtx.fillStyle = '#4a6fa5';
    earthCtx.fillText('🌙 黑夜', right - 60, centerY - radius + 30);
    
    const seasonNames = { spring: '春季', summer: '夏季', autumn: '秋季', winter: '冬季' };
    earthCtx.fillStyle = '#fff';
    earthCtx.font = '14px Arial';
    earthCtx.fillText(`${seasonNames[season]} - 纬度 ${latitude}°`, centerX, centerY + radius + 30);
    
    if (curvatureInfo) {
        earthCtx.font = '11px Arial';
        earthCtx.fillStyle = 'rgba(255, 255, 255, 0.7)';
        earthCtx.fillText(`晨昏线曲率: ${curvatureInfo.description}`, centerX, centerY + radius + 50);
        earthCtx.fillText(`曲率半径: ${(curvatureInfo.curvatureRadius / 1000).toFixed(1)}k km`, centerX, centerY + radius + 65);
    }
}

function renderTempChart() {
    const width = tempCanvas.width;
    const height = tempCanvas.height;
    
    tempCtx.fillStyle = 'rgba(0, 0, 0, 0.3)';
    tempCtx.fillRect(0, 0, width, height);
    
    if (!simulationData) return;
    
    const data = simulationData.hourlyData;
    const padding = 30;
    const chartWidth = width - padding * 2;
    const chartHeight = height - padding * 2;
    
    tempCtx.strokeStyle = 'rgba(255, 255, 255, 0.1)';
    tempCtx.lineWidth = 1;
    for (let i = 0; i <= 4; i++) {
        const y = padding + (chartHeight / 4) * i;
        tempCtx.beginPath();
        tempCtx.moveTo(padding, y);
        tempCtx.lineTo(width - padding, y);
        tempCtx.stroke();
    }
    
    if (simulationData.sunrise !== undefined) {
        const sunriseX = padding + (simulationData.sunrise / 24) * chartWidth;
        const sunsetX = padding + (simulationData.sunset / 24) * chartWidth;
        
        tempCtx.strokeStyle = 'rgba(255, 215, 0, 0.4)';
        tempCtx.setLineDash([5, 5]);
        tempCtx.beginPath();
        tempCtx.moveTo(sunriseX, padding);
        tempCtx.lineTo(sunriseX, height - padding);
        tempCtx.stroke();
        
        tempCtx.beginPath();
        tempCtx.moveTo(sunsetX, padding);
        tempCtx.lineTo(sunsetX, height - padding);
        tempCtx.stroke();
        tempCtx.setLineDash([]);
        
        tempCtx.fillStyle = 'rgba(255, 215, 0, 0.7)';
        tempCtx.font = '9px Arial';
        tempCtx.textAlign = 'center';
        tempCtx.fillText('日出', sunriseX, padding - 5);
        tempCtx.fillText('日落', sunsetX, padding - 5);
    }
    
    const temps = data.map(d => d.temperature);
    const minTemp = Math.min(...temps) - 2;
    const maxTemp = Math.max(...temps) + 2;
    
    tempCtx.strokeStyle = '#ff6b6b';
    tempCtx.lineWidth = 2.5;
    tempCtx.beginPath();
    
    data.forEach((d, i) => {
        const x = padding + (d.time / 24) * chartWidth;
        const y = padding + chartHeight - ((d.temperature - minTemp) / (maxTemp - minTemp)) * chartHeight;
        if (i === 0) {
            tempCtx.moveTo(x, y);
        } else {
            tempCtx.lineTo(x, y);
        }
    });
    tempCtx.stroke();
    
    data.forEach((d) => {
        const x = padding + (d.time / 24) * chartWidth;
        const y = padding + chartHeight - ((d.temperature - minTemp) / (maxTemp - minTemp)) * chartHeight;
        const isTransition = Math.abs(d.sunAngle - (data[data.indexOf(d) > 0 ? data.indexOf(d) - 1 : 0]?.sunAngle || 0)) > 5;
        
        tempCtx.fillStyle = isTransition ? '#00ff00' : '#ff6b6b';
        tempCtx.beginPath();
        tempCtx.arc(x, y, isTransition ? 4 : 2, 0, Math.PI * 2);
        tempCtx.fill();
    });
    
    const currentX = padding + (currentHour / 24) * chartWidth;
    const hourIndex = Math.floor(currentHour);
    const currentData = data.find(d => Math.abs(d.time - hourIndex) < 0.1);
    const currentTemp = currentData?.temperature || minTemp;
    const currentY = padding + chartHeight - ((currentTemp - minTemp) / (maxTemp - minTemp)) * chartHeight;
    
    tempCtx.fillStyle = '#ffd700';
    tempCtx.beginPath();
    tempCtx.arc(currentX, currentY, 6, 0, Math.PI * 2);
    tempCtx.fill();
    
    tempCtx.fillStyle = 'rgba(255, 255, 255, 0.7)';
    tempCtx.font = '10px Arial';
    tempCtx.textAlign = 'center';
    for (let i = 0; i <= 24; i += 6) {
        const x = padding + (i / 24) * chartWidth;
        tempCtx.fillText(`${i}:00`, x, height - 10);
    }
}

fetchSimulationData();
updateDisplay();
