const fetch = require('node-fetch');

const TOMTOM_API_KEY = process.env.TOMTOM_API_KEY;

exports.checkTrafficStatus = async (req, res) => {
    try {
        const { location } = req.query;

        if (!location) {
            return res.status(400).json({ error: "Location is required" });
        }

        if (!TOMTOM_API_KEY) {
            console.error("TOMTOM_API_KEY is missing in .env");
            return res.status(500).json({ error: "Server configuration error" });
        }

        // 1. Geocode the location (Fuzzy Search)
        const searchUrl = `https://api.tomtom.com/search/2/search/${encodeURIComponent(location)}.json?key=${TOMTOM_API_KEY}&limit=1`;
        const searchResponse = await fetch(searchUrl);

        if (!searchResponse.ok) {
            console.error("TomTom Search API Error:", searchResponse.status, searchResponse.statusText);
            return res.status(searchResponse.status).json({ error: "Traffic search failed" });
        }

        const searchData = await searchResponse.json();

        if (!searchData.results || searchData.results.length === 0) {
            return res.status(404).json({ error: "Location not found" });
        }

        const { lat, lon } = searchData.results[0].position;

        // 2. Get Traffic Flow Data
        const trafficUrl = `https://api.tomtom.com/traffic/services/4/flowSegmentData/absolute/10/json?key=${TOMTOM_API_KEY}&point=${lat},${lon}`;
        const trafficResponse = await fetch(trafficUrl);

        if (!trafficResponse.ok) {
            console.error("TomTom Traffic API Error:", trafficResponse.status, trafficResponse.statusText);
            // Return clear by default on error to avoid breaking UI, or error?
            // Let's return error for now to confirm fix
            return res.status(trafficResponse.status).json({ error: "Traffic flow data unavailable" });
        }

        const trafficData = await trafficResponse.json();

        if (!trafficData.flowSegmentData) {
            // No traffic data available for this segment, assume clear
            return res.json({
                status: "Clear",
                confidence: 1,
                currentSpeed: 0,
                freeFlowSpeed: 0,
                ratio: 1,
                message: "No specific traffic data, likely clear."
            });
        }

        const { currentSpeed, freeFlowSpeed, confidence } = trafficData.flowSegmentData;

        // 3. Determine Status
        // Ratio of current speed to free flow speed. 
        // 1.0 = Free flow. < 0.7 = Moderate Traffic. < 0.4 = Heavy Traffic/Crowded.
        let status = "Clear";
        let color = "green";
        const ratio = freeFlowSpeed > 0 ? currentSpeed / freeFlowSpeed : 1;

        if (ratio < 0.5) {
            status = "Crowded/Heavy Traffic";
            color = "red";
        } else if (ratio < 0.8) {
            status = "Moderate Activity";
            color = "orange";
        } else {
            status = "Clear/Quiet";
            color = "green";
        }

        res.json({
            status,
            color,
            confidence,
            currentSpeed,
            freeFlowSpeed,
            ratio,
            lat,
            lon
        });

    } catch (error) {
        console.error("Traffic API Error:", error);
        res.status(500).json({ error: "Failed to fetch traffic data" });
    }
};
