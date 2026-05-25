class AstronomyModule {
    constructor() {
        this.EARTH_AXIAL_TILT = 23.44 * Math.PI / 180;
        this.SOLAR_CONSTANT = 1361;
    }

    getDeclination(season) {
        switch(season) {
            case 'summer': return this.EARTH_AXIAL_TILT;
            case 'winter': return -this.EARTH_AXIAL_TILT;
            case 'spring':
            case 'autumn':
            default: return 0;
        }
    }

    getDeclinationDegrees(season) {
        return this.getDeclination(season) * 180 / Math.PI;
    }

    calculateHourAngle(hour) {
        return ((hour - 12) / 12) * Math.PI;
    }

    calculateDayLength(latitude, season) {
        const latRad = latitude * Math.PI / 180;
        const declination = this.getDeclination(season);
        
        const tanLat = Math.tan(latRad);
        const tanDec = Math.tan(declination);
        const cosHourAngle = -tanLat * tanDec;
        
        if (cosHourAngle >= 1) return 0;
        if (cosHourAngle <= -1) return 24;
        
        const hourAngle = Math.acos(cosHourAngle);
        return (hourAngle * 24) / Math.PI;
    }

    getSunriseHour(latitude, season) {
        const dayLength = this.calculateDayLength(latitude, season);
        return 12 - dayLength / 2;
    }

    getSunsetHour(latitude, season) {
        const dayLength = this.calculateDayLength(latitude, season);
        return 12 + dayLength / 2;
    }

    calculateSunAltitude(latitude, season, hour) {
        const latRad = latitude * Math.PI / 180;
        const declination = this.getDeclination(season);
        const dayLength = this.calculateDayLength(latitude, season);
        
        if (dayLength === 0) return 0;
        
        const sunriseHour = this.getSunriseHour(latitude, season);
        const sunsetHour = this.getSunsetHour(latitude, season);
        
        if (hour < sunriseHour || hour > sunsetHour) {
            return 0;
        }
        
        const hourAngle = this.calculateHourAngle(hour);
        const sinAltitude = Math.sin(latRad) * Math.sin(declination) + 
                            Math.cos(latRad) * Math.cos(declination) * Math.cos(hourAngle);
        
        const altitude = Math.asin(Math.max(-1, Math.min(1, sinAltitude)));
        return Math.max(0, altitude * 180 / Math.PI);
    }

    calculateSunAzimuth(latitude, season, hour) {
        const latRad = latitude * Math.PI / 180;
        const declination = this.getDeclination(season);
        const hourAngle = this.calculateHourAngle(hour);
        
        const sinAltitude = Math.sin(latRad) * Math.sin(declination) + 
                            Math.cos(latRad) * Math.cos(declination) * Math.cos(hourAngle);
        
        if (sinAltitude <= 0) return 180;
        
        const altitude = Math.asin(sinAltitude);
        const cosAzimuth = (Math.sin(declination) - Math.sin(latRad) * sinAltitude) / 
                           (Math.cos(latRad) * Math.cos(altitude));
        
        const azimuth = Math.acos(Math.max(-1, Math.min(1, cosAzimuth))) * 180 / Math.PI;
        return hourAngle < 0 ? azimuth : 360 - azimuth;
    }

    calculateSolarRadiation(latitude, season, hour) {
        const altitude = this.calculateSunAltitude(latitude, season, hour);
        
        if (altitude <= 0) return 0;
        
        const altitudeRad = altitude * Math.PI / 180;
        const airMass = 1 / Math.sin(altitudeRad);
        
        const transmission = Math.exp(-0.1 * airMass);
        const directRadiation = this.SOLAR_CONSTANT * Math.sin(altitudeRad) * transmission;
        
        const diffuseRatio = 0.1;
        const diffuseRadiation = this.SOLAR_CONSTANT * diffuseRatio * Math.sin(altitudeRad);
        
        return directRadiation + diffuseRadiation;
    }

    getSunPosition(latitude, season, hour) {
        return {
            altitude: this.calculateSunAltitude(latitude, season, hour),
            azimuth: this.calculateSunAzimuth(latitude, season, hour),
            hourAngle: this.calculateHourAngle(hour),
            declination: this.getDeclinationDegrees(season)
        };
    }

    getSolarData(latitude, season, hour) {
        const position = this.getSunPosition(latitude, season, hour);
        const radiation = this.calculateSolarRadiation(latitude, season, hour);
        
        return {
            ...position,
            radiation: radiation,
            solarConstant: this.SOLAR_CONSTANT,
            isDaytime: position.altitude > 0
        };
    }

    getDailySolarProfile(latitude, season, timeStep = 1) {
        const profile = [];
        for (let hour = 0; hour < 24; hour += timeStep) {
            profile.push({
                hour,
                ...this.getSolarData(latitude, season, hour)
            });
        }
        return profile;
    }

    calculateCurvature(latitude, season, hour) {
        const h = 0.01;
        const f1 = this.calculateSunAltitude(latitude, season, hour - h);
        const f2 = this.calculateSunAltitude(latitude, season, hour);
        const f3 = this.calculateSunAltitude(latitude, season, hour + h);
        
        const firstDerivative = (f3 - f1) / (2 * h);
        const secondDerivative = (f3 - 2 * f2 + f1) / (h * h);
        
        const curvature = Math.abs(secondDerivative) / Math.pow(1 + firstDerivative * firstDerivative, 1.5);
        return curvature;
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

    identifyCriticalPoints(latitude, season) {
        const criticalPoints = [];
        const dayLength = this.calculateDayLength(latitude, season);

        if (dayLength === 0 || dayLength === 24) {
            for (let h = 0; h < 24; h += 2) {
                criticalPoints.push({ hour: h, type: 'regular', priority: 1 });
            }
            return criticalPoints;
        }

        const { sunrise, sunset, solarNoon } = this.findSunriseSunset(latitude, season);

        criticalPoints.push({ hour: sunrise, type: 'sunrise', priority: 3 });
        criticalPoints.push({ hour: sunset, type: 'sunset', priority: 3 });
        criticalPoints.push({ hour: solarNoon, type: 'solar_noon', priority: 2 });

        for (let offset = -0.3; offset <= 0.3; offset += 0.15) {
            criticalPoints.push({ hour: sunrise + offset, type: 'sunrise_transition', priority: 2 });
            criticalPoints.push({ hour: sunset + offset, type: 'sunset_transition', priority: 2 });
        }

        for (let h = 0; h < 24; h += 0.5) {
            const curvature = this.calculateCurvature(latitude, season, h);
            if (curvature > 0.001) {
                criticalPoints.push({ hour: h, type: 'high_curvature', priority: 1, curvature: curvature });
            }
        }

        for (let h = 0; h < 24; h += 1) {
            const exists = criticalPoints.some(p => Math.abs(p.hour - h) < 0.25);
            if (!exists) {
                criticalPoints.push({ hour: h, type: 'regular', priority: 0 });
            }
        }

        return criticalPoints.sort((a, b) => a.hour - b.hour);
    }

    generateAdaptiveSampling(latitude, season, options = {}) {
        const {
            minStep = 0.05,
            maxStep = 1,
            curvatureThreshold = 0.001,
            transitionWindow = 0.5
        } = options;

        const criticalPoints = this.identifyCriticalPoints(latitude, season);
        const sampleTimes = [];

        for (let i = 0; i < criticalPoints.length; i++) {
            const point = criticalPoints[i];
            const nextPoint = criticalPoints[i + 1] || { hour: 24 };

            sampleTimes.push(point.hour);

            const interval = nextPoint.hour - point.hour;
            if (interval <= 0) continue;

            let adaptiveStep = maxStep;
            if (point.priority >= 3) {
                adaptiveStep = minStep;
            } else if (point.priority >= 2) {
                adaptiveStep = minStep * 3;
            } else if (point.curvature > curvatureThreshold) {
                adaptiveStep = Math.max(minStep * 2, maxStep * 0.3);
            }

            const numSteps = Math.floor(interval / adaptiveStep);
            const actualStep = interval / (numSteps + 1);

            for (let s = 1; s <= numSteps; s++) {
                const t = point.hour + actualStep * s;
                if (t < nextPoint.hour - 0.001) {
                    sampleTimes.push(t);
                }
            }
        }

        const uniqueTimes = [];
        let lastTime = -1;
        for (const time of sampleTimes) {
            if (time >= 0 && time < 24 && time - lastTime >= minStep * 0.8) {
                uniqueTimes.push(time);
                lastTime = time;
            }
        }

        return uniqueTimes.sort((a, b) => a - b);
    }

    getAdaptiveSolarProfile(latitude, season, options = {}) {
        const sampleTimes = this.generateAdaptiveSampling(latitude, season, options);
        const criticalInfo = this.identifyCriticalPoints(latitude, season);

        const profile = sampleTimes.map(time => ({
            hour: time,
            ...this.getSolarData(latitude, season, time),
            sampleDensity: this.calculateLocalSampleDensity(time, sampleTimes)
        }));

        return {
            profile,
            sampleCount: profile.length,
            criticalPoints: criticalInfo.filter(p => p.priority >= 2),
            sunrise: criticalInfo.find(p => p.type === 'sunrise')?.hour,
            sunset: criticalInfo.find(p => p.type === 'sunset')?.hour,
            solarNoon: criticalInfo.find(p => p.type === 'solar_noon')?.hour
        };
    }

    calculateLocalSampleDensity(time, sampleTimes) {
        const windowSize = 1;
        const nearby = sampleTimes.filter(t => Math.abs(t - time) < windowSize);
        return nearby.length / (windowSize * 2);
    }

    getSamplingReport(latitude, season) {
        const adaptive = this.getAdaptiveSolarProfile(latitude, season);
        const regular = this.getDailySolarProfile(latitude, season, 1);

        return {
            latitude,
            season,
            adaptiveSampleCount: adaptive.sampleCount,
            regularSampleCount: regular.length,
            densityRatio: adaptive.sampleCount / regular.length,
            criticalPoints: adaptive.criticalPoints?.length || 0,
            sunrisePrecision: adaptive.sunrise ? Math.round(adaptive.sunrise * 3600) % 3600 / 60 : null,
            sunsetPrecision: adaptive.sunset ? Math.round(adaptive.sunset * 3600) % 3600 / 60 : null,
            recommendation: adaptive.sampleCount > 100 ? '高分辨率采样' : adaptive.sampleCount > 50 ? '标准采样' : '低分辨率采样'
        };
    }
}

module.exports = AstronomyModule;
