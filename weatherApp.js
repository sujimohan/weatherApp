const search = document.getElementById("search");
const searchForm = document.getElementById("searchForm");
const cityNameField = document.getElementById("city-name");
const currentTimeField = document.getElementById("current-time");
const timeSymbolField = document.getElementById("time-symbol"); // For 🌙 / ☀️
const weatherIconField = document.getElementById("weather-icon"); // For the <img> element
const conditionTextField = document.getElementById("condition-text");

const temperatureField = document.querySelector(".temp");
const feelslike = document.querySelector(".feelslike");

const humidityField = document.querySelector(".humidity");
const windSpeedField = document.querySelector(".wind-speed");
const pressureField = document.querySelector(".pressure");

const activityDetailsField = document.querySelector(".activitydetails");
var timePeriod = "";
searchForm.addEventListener("submit", function (event) {
    // some step here
    event.preventDefault(); // prevent reloading the page

    const city = search.value.trim();
    if (city === "") {
        alert("Please enter a city name");
        return;
    }
    fetchWeatherData(city);
    search.value = "";
});
function formatTime(localtime) {
    const dateTimeString = localtime;
    const date = new Date(dateTimeString);

    const timeOptions = {
        hour: "2-digit",
        minute: "2-digit",
        hour12: true, // Use 12-hour clock (AM/PM)
    };

    const formattedTime = date.toLocaleTimeString("en-US", timeOptions);
    return formattedTime;
}
function getDayOrNight(localtime) {
    const date = new Date(localtime);

    // Determine day or night
    const hour = date.getHours(); // returns 0–23

    let period;
    if (hour >= 6 && hour < 18) {
        period = "day";
    } else {
        period = "night";
    }

    return period;
}

// ⭐ FIX 1: Make function async to await the AI result
async function updateWeatherDisplay(data) {
    const { location, current } = data; // object destructuring

    // 1. Update Current Status
    cityNameField.textContent = location.name + ", " + location.country;
    currentTimeField.textContent = formatTime(location.localtime);
    timePeriod = getDayOrNight(location.localtime);
    timeSymbolField.textContent = timePeriod === "day" ? "☀️" : "🌙";
    weatherIconField.src = current.condition.icon;
    conditionTextField.textContent = current.condition.text;

    // 2. Update Weather Details (Data is already available)
    temperatureField.textContent = Math.round(current.temp_c) + "°C"; // Round for cleanliness
    feelslike.textContent = Math.round(current.feelslike_c) + "°C";

    humidityField.textContent = current.humidity + "%";
    windSpeedField.textContent = current.wind_kph + " km/h";
    pressureField.textContent = current.pressure_mb + " mb"; // Use mb as it's the metric standard

    // Display loading state for activity panel immediately
    activityDetailsField.innerHTML = `
        <div class="activity-title">...Loading AI Suggestion</div>
        <p class="activity-message">Please wait, contacting Gemini...</p>
    `;

    try {
        const { activity, message, icon } = await fetchActivitySuggestion(
            location.name,
            current.condition.text,
            current.temp_c,
            timePeriod
        );

        // 3. Update Activity (AI integration)
        // Use the destructured variables (activity, message, icon)
        activityDetailsField.innerHTML = `
            <div class="activity-title">${icon} ${activity}</div>
            <p class="activity-message">${message}</p>
        `;
    } catch (error) {
        console.error("Failed to update activity display:", error);
        // Display a fallback message if the AI call fails
        activityDetailsField.innerHTML = `
            <div class="activity-title">⚠️ Error</div>
            <p class="activity-message">Failed to load AI activity. Check console for details.</p>
        `;
    }
}

async function fetchWeatherData(city) {
    // ... (rest of the try block)
    try {
        const url = `https://api.weatherapi.com/v1/current.json?key=bee79acd5eed4063b6215630251710&q=${city}&aqi=yes`;
        const response = await fetch(url);
        if (!response.ok) {
            throw new Error("City not found or invalid response");
        }
        const data = await response.json();
        console.log("Fetched data", data);

        await updateWeatherDisplay(data); // ⭐ Await the asynchronous function
    } catch (error) {
        console.error("Error fetching data", error.message);
        alert(
            "Unable to fetch weather data. Please try after some time or with a different name"
        );
    }
}

// WARNING: Replace 'YOUR_GEMINI_API_KEY_HERE' with your actual Gemini key.
// THIS KEY IS EXPOSED TO ANYONE VIEWING YOUR SOURCE CODE.
const GEMINI_API_KEY = "AIzaSyAXS5uV2Qx2RdJ3saRj7mhRhrLsQf9hWG8";

async function fetchActivitySuggestion(city, condition, tempC, isDay) {
    //model name is changable
    const dayNight = isDay ? "day" : "night";
    const MODEL_NAME = "gemini-2.5-flash";

    // url with apikey
    const API_URL = `https://generativelanguage.googleapis.com/v1/models/${MODEL_NAME}:generateContent?key=${GEMINI_API_KEY}`;

    //the Prompt
    const prompt = `Based on the following weather conditions in ${city}: 
        - Temperature: ${tempC}°C
        - Condition: ${condition}
        - Time: ${dayNight}
        
        Suggest one game activity title (3-5 words), a brief, encouraging message (1-2 sentences), and an appropriate emoji icon. Format your response STRICTLY as a single JSON object with the keys "activity", "message", and "icon".`;

    const requestBody = {
        contents: [
            {
                parts: [
                    { text: prompt }, // Your prompt to Gemini
                ],
            },
        ],
    };

    try {
        // 3. Make the API Call
        const response = await fetch(API_URL, {
            method: "POST",
            headers: {
                "Content-Type": "application/json",
                // No Authorization header needed when key is in the URL query string
            },
            body: JSON.stringify(requestBody),
        });

        if (!response.ok) {
            // Throw error if the API returns a status code outside 200-299 (e.g., 400, 403, 429)
            const errorData = await response.json();
            console.error("Gemini API Error Response:", errorData);
            throw new Error(
                `Gemini API request failed: ${response.status} ${response.statusText}`
            );
        }

        // 4. Process the Response
        const data = await response.json();
        console.log(data);
        // The API returns the content as a stringified JSON object inside the text property
        const rawText = data.candidates[0].content.parts[0].text.trim();
        const contentText = rawText
            .replace(/^```json\s*/i, "") // remove starting ```json (case-insensitive)
            .replace(/^```/, "") // or if it’s just ```
            .replace(/```$/, "") // remove ending ```
            .trim();

        // 5. Parse and Return
        const finalJson = JSON.parse(contentText);
        console.log(finalJson);
        // The object returned will be used to update your activityDetailsField
        return finalJson;
    } catch (error) {
        console.error("Error during Gemini fetch:", error);
        // Fallback for errors (like networking, key issue, or 429 rate limits)
        return {
            activity: "AI Learning Mode",
            message:
                "Suggestion failed. Check your console and API key/limits.",
            icon: "💻",
        };
    }
}
document.addEventListener("DOMContentLoaded", () => {
    fetchWeatherData("chennai");
});
