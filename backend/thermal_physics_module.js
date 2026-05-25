class ThermalPhysicsModule {
    constructor(options = {}) {
        this.BASE_TEMPERATURE = options.baseTemperature || 15;
        this.ATMOSPHERE_TIME_CONSTANT = options.atmosphereTimeConstant || 4;
        this.GROUND_TIME_CONSTANT = options.groundTimeConstant || 8;
        this.LATITUDE_TEMP_GRADIENT = options.latitudeGradient || 0.4;
        this.SOLAR_RADIATION_COEFFICIENT = options.solarCoefficient || 0.015;
        this.NIGHT_COOLING_RATE = options.nightCoolingRate || 0.002;
        this.HEAT_CAPACITY_CORRECTION = options.heatCapacityCorrection || 2.0;
    }

    calculateEquilibriumTemperature(solarRadiation, latitude = 0) {
        const latitudeCorrection = -Math.abs(latitude) * this.LATITUDE_TEMP_GRADIENT;
        const radiativeHeating = solarRadiation * this.SOLAR_RADIATION_COEFFICIENT;
        return this.BASE_TEMPERATURE + latitudeCorrection + radiativeHeating;
    }

    calculateTimeConstant(isDaytime) {
        return isDaytime ? this.ATMOSPHERE_TIME_CONSTANT : this.GROUND_TIME_CONSTANT;
    }

    calculateTemperatureResponse(solarProfile, latitude = 0) {
        if (!solarProfile || solarProfile.length === 0) {
            return [];
        }

        const results = [];
        let currentTemp = this.BASE_TEMPERATURE - 3;
        
        const sortedProfile = [...solarProfile].sort((a, b) => a.hour - b.hour);
        
        for (let i = 0; i < sortedProfile.length; i++) {
            const current = sortedProfile[i];
            const next = sortedProfile[i + 1] || { hour: 24, radiation: 0, isDaytime: false };
            
            const timeStep = next.hour - current.hour;
            const equilibriumTemp = this.calculateEquilibriumTemperature(current.radiation, latitude);
            const timeConstant = this.calculateTimeConstant(current.isDaytime);
            
            const alpha = 1 - Math.exp(-timeStep / timeConstant);
            currentTemp = currentTemp + alpha * (equilibriumTemp - currentTemp);
            
            if (!current.isDaytime) {
                const nightCooling = this.NIGHT_COOLING_RATE * timeStep * Math.sin((current.hour / 24) * Math.PI * 2);
                currentTemp += nightCooling;
            }
            
            results.push({
                hour: current.hour,
                temperature: currentTemp,
                equilibriumTemperature: equilibriumTemp,
                solarRadiation: current.radiation,
                isDaytime: current.isDaytime,
                timeConstant: timeConstant
            });
        }
        
        return results;
    }

    calculateTemperatureAtHour(solarProfile, targetHour, latitude = 0) {
        const fullProfile = this.calculateTemperatureResponse(solarProfile, latitude);
        
        if (fullProfile.length === 0) return this.BASE_TEMPERATURE;
        
        const exactMatch = fullProfile.find(p => Math.abs(p.hour - targetHour) < 0.01);
        if (exactMatch) return exactMatch.temperature;
        
        fullProfile.sort((a, b) => a.hour - b.hour);
        
        for (let i = 0; i < fullProfile.length - 1; i++) {
            if (targetHour >= fullProfile[i].hour && targetHour < fullProfile[i + 1].hour) {
                const fraction = (targetHour - fullProfile[i].hour) / (fullProfile[i + 1].hour - fullProfile[i].hour);
                return fullProfile[i].temperature * (1 - fraction) + fullProfile[i + 1].temperature * fraction;
            }
        }
        
        return fullProfile[fullProfile.length - 1].temperature;
    }

    getTemperatureStatistics(temperatureProfile) {
        const temps = temperatureProfile.map(p => p.temperature);
        const hours = temperatureProfile.map(p => p.hour);
        const maxTemp = Math.max(...temps);
        const minTemp = Math.min(...temps);
        const maxHour = hours[temps.indexOf(maxTemp)];
        const minHour = hours[temps.indexOf(minTemp)];
        
        const diurnalRange = maxTemp - minTemp;
        const avgTemp = temps.reduce((a, b) => a + b, 0) / temps.length;
        
        return {
            maximum: maxTemp,
            minimum: minTemp,
            average: avgTemp,
            diurnalRange: diurnalRange,
            maxTemperatureHour: maxHour,
            minTemperatureHour: minHour
        };
    }

    calculateThermalLag(temperatureProfile, solarProfile) {
        const maxRadiationHour = solarProfile.reduce((max, p) => 
            p.radiation > max.radiation ? p : max, solarProfile[0]).hour;
        const maxTempHour = temperatureProfile.reduce((max, p) => 
            p.temperature > max.temperature ? p : max, temperatureProfile[0]).hour;
        
        return {
            thermalLagHours: maxTempHour - maxRadiationHour,
            peakRadiationHour: maxRadiationHour,
            peakTemperatureHour: maxTempHour
        };
    }

    processSolarInput(solarDataArray, latitude = 0) {
        const solarProfile = solarDataArray.map(data => ({
            hour: data.hour,
            radiation: data.radiation || 0,
            isDaytime: data.isDaytime || data.radiation > 0
        }));
        
        const temperatureProfile = this.calculateTemperatureResponse(solarProfile, latitude);
        const statistics = this.getTemperatureStatistics(temperatureProfile);
        const thermalLag = this.calculateThermalLag(temperatureProfile, solarProfile);
        
        return {
            temperatureProfile,
            statistics,
            thermalLag
        };
    }
}

module.exports = ThermalPhysicsModule;
