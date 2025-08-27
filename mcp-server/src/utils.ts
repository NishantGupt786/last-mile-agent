import axios from "axios";

const apiKey = process.env.GOOGLE_MAPS_API_KEY;

export async function getLatLngFromAddress(
  address: string
): Promise<{ lat: number; lng: number } | null> {
  if (!apiKey) throw new Error("Missing GOOGLE_MAPS_API_KEY env variable");

  const encodedAddress = encodeURIComponent(address);
  const url = `https://maps.googleapis.com/maps/api/geocode/json?address=${encodedAddress}&key=${apiKey}`;

  const res = await axios.get(url);
  if (res.status !== 200)
    throw new Error(`Geocoding API error: ${res.statusText}`);

  const data = res.data;
  if (data.status !== "OK" || !data.results || data.results.length === 0) {
    return null;
  }

  const location = data.results[0].geometry.location;
  return {
    lat: location.lat,
    lng: location.lng,
  };
}

export function haversineDistance(
  coord1: { latitude: number; longitude: number },
  coord2: { latitude: number; longitude: number }
) {
  const toRad = (x: number) => (x * Math.PI) / 180;

  const R = 6371000; // Earth radius in meters
  const dLat = toRad(coord2.latitude - coord1.latitude);
  const dLon = toRad(coord2.longitude - coord1.longitude);
  const lat1 = toRad(coord1.latitude);
  const lat2 = toRad(coord2.latitude);

  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.sin(dLon / 2) ** 2 * Math.cos(lat1) * Math.cos(lat2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));

  return R * c;
}

export async function getTravelTime(
  originLat: number,
  originLng: number,
  destLat: number,
  destLng: number
) {
  const url = `https://maps.googleapis.com/maps/api/distancematrix/json?origins=${originLat},${originLng}&destinations=${destLat},${destLng}&key=${apiKey}`;
  const { data } = await axios.get(url);
  if (data.status !== "OK") throw new Error("Failed to get travel time");
  return data.rows[0].elements[0];
}

export async function getTrafficData(origin: string, destination: string) {
  const defaultOrigin = "Indiranagar, Bangalore";
  const defaultDestination = "Marathahalli, Bangalore";

  // Use provided values or fall back to defaults
  const resolvedOrigin = origin?.trim() ? origin : defaultOrigin;
  const resolvedDestination = destination?.trim()
    ? destination
    : defaultDestination;
  try {
    const response = await axios.get(
      "https://maps.googleapis.com/maps/api/directions/json",
      {
        params: {
          origin: resolvedOrigin,
          destination: resolvedDestination,
          departure_time: "now",
          traffic_model: "best_guess",
          key: apiKey,
        },
      }
    );

    const data = response.data;
    if (data.status === "OK" && data.routes.length > 0) {
      const leg = data.routes[0].legs;

      const normalDuration = leg.duration.value; // seconds
      const trafficDuration = leg.duration_in_traffic
        ? leg.duration_in_traffic.value
        : normalDuration;
      const delaySeconds = trafficDuration - normalDuration;
      const delayMins = Math.max(0, Math.round(delaySeconds / 60));

      let congestion = "light";
      const delayPercentage = (delaySeconds / normalDuration) * 100;

      if (delayPercentage > 50) congestion = "heavy";
      else if (delayPercentage > 25) congestion = "moderate";
      else if (delayPercentage > 10) congestion = "light";
      else congestion = "none";

      return {
        congestion,
        delay_mins: delayMins,
        total_duration_mins: Math.round(trafficDuration / 60),
        normal_duration_mins: Math.round(normalDuration / 60),
        route_distance: leg.distance.text,
        traffic_conditions: data.routes[0].warnings || [],
      };
    } else {
      return {
        error: "Unable to fetch traffic data",
        congestion: "unknown",
        delay_mins: 0,
      };
    }
  } catch (error) {
    console.error("Traffic API error:", error);
    return {
      error: "Traffic service unavailable",
      congestion: "unknown",
      delay_mins: 0,
    };
  }
}

export async function calculateAlternativeRoute(
  origin: string,
  destination: string
) {
  const defaultOrigin = "Indiranagar, Bangalore";
  const defaultDestination = "Marathahalli, Bangalore";

  const resolvedOrigin = origin?.trim() ? origin : defaultOrigin;
  const resolvedDestination = destination?.trim()
    ? destination
    : defaultDestination;

  try {
    const response = await axios.get(
      "https://maps.googleapis.com/maps/api/directions/json",
      {
        params: {
          origin: resolvedOrigin,
          destination: resolvedDestination,
          alternatives: true,
          key: apiKey,
          departure_time: "now",
          traffic_model: "best_guess",
        },
      }
    );

    const data = response.data;
    if (data.status === "OK" && data.routes.length > 0) {
      // Pick the first alternative route (second route if available, otherwise primary)
      const routes = data.routes;
      const altRoute = routes.length > 1 ? routes[1] : routes;
      const isAlternative = routes.length > 1;

      const leg = altRoute.legs[0];
      const distance = leg.distance.text;
      const duration = leg.duration.value;
      const etaMinutes = Math.round(duration / 60);

      const routeSteps = leg.steps.map((step: any, index: number) => {
        return {
          step_number: index + 1,
          lat: step.start_location.lat,
          lng: step.start_location.lng,
          instruction: step.html_instructions.replace(/<[^>]*>?/gm, ""), // Remove HTML tags
          distance: step.distance.text,
          duration: step.duration.text,
        };
      });

      routeSteps.push({
        step_number: routeSteps.length + 1,
        lat: leg.end_location.lat,
        lng: leg.end_location.lng,
        instruction: `Arrive at ${resolvedDestination}`,
        distance: "0 m",
        duration: "0 mins",
      });

      return {
        eta_minutes: etaMinutes,
        distance: distance,
        route: routeSteps,
        is_alternative: isAlternative,
        total_routes_found: routes.length,
        origin_used: resolvedOrigin,
        destination_used: resolvedDestination,
        route_summary: altRoute.summary || "Alternative route",
      };
    } else {
      return {
        error: "Unable to fetch alternative routes",
        status: data.status,
        origin_used: resolvedOrigin,
        destination_used: resolvedDestination,
      };
    }
  } catch (error) {
    console.error("Alternative route API error:", error);
    return {
      error: "Routing service unavailable",
      origin_used: resolvedOrigin,
      destination_used: resolvedDestination,
    };
  }
}

export async function getTransportTime(origin: string, destination: string) {
  const defaultOrigin = "Indiranagar, Bangalore";
  const defaultDestination = "Marathahalli, Bangalore";

  const resolvedOrigin = origin?.trim() ? origin : defaultOrigin;
  const resolvedDestination = destination?.trim()
    ? destination
    : defaultDestination;

  try {
    const response = await axios.get(
      "https://maps.googleapis.com/maps/api/directions/json",
      {
        params: {
          origin: resolvedOrigin,
          destination: resolvedDestination,
          departure_time: "now",
          traffic_model: "best_guess",
          key: apiKey,
        },
      }
    );

    const data = response.data;
    if (data.status === "OK" && data.routes.length > 0) {
      const leg = data.routes[0].legs;
      const trafficDuration =
        leg.duration_in_traffic?.value || leg.duration.value;
      return Math.round(trafficDuration / 60);
    }
    return 240;
  } catch (error) {
    console.error("Transport time API error:", error);
    return 40;
  }
}

export async function reverseGeocode(lat: number, lng:number) {
  try {
    const response = await axios.get('https://maps.googleapis.com/maps/api/geocode/json', {
      params: { latlng: `${lat},${lng}`, key: apiKey }
    });
    const data = response.data;
    if (data.status === 'OK' && data.results.length > 0) {
      return data.results[0].formatted_address;
    }
    return 'Unknown location';
  } catch (error) {
    console.error('Reverse geocoding error:', error);
    return 'Unknown location';
  }
}

export function buildEmailTemplate(subject: string, body: string): string {
  return `
  <!DOCTYPE html>
  <html>
    <head>
      <meta charset="utf-8" />
      <title>${subject}</title>
    </head>
    <body style="margin:0; padding:0; font-family: Arial, sans-serif; background-color:#f4f9f4; color:#333;">
      <table width="100%" cellspacing="0" cellpadding="0" style="background-color:#f4f9f4; padding:40px 0;">
        <tr>
          <td align="center">
            <table width="600" cellspacing="0" cellpadding="0" style="background:#ffffff; border-radius:12px; overflow:hidden; box-shadow:0 2px 8px rgba(0,0,0,0.08);">
              <tr>
                <td style="background-color:#2f855a; padding:20px; text-align:center; color:#ffffff; font-size:20px; font-weight:bold;">
                  Delivery Service Notification
                </td>
              </tr>
              <tr>
                <td style="padding:30px;">
                  <h2 style="color:#2f855a; margin-bottom:16px;">${subject}</h2>
                  <div style="font-size:15px; line-height:1.6; color:#444;">
                    ${body}
                  </div>
                </td>
              </tr>
              <tr>
                <td style="background:#f0fdf4; padding:20px; text-align:center; font-size:12px; color:#666;">
                  © ${new Date().getFullYear()} Synapse Delivery Systems. All rights reserved.
                </td>
              </tr>
            </table>
          </td>
        </tr>
      </table>
    </body>
  </html>
  `;
}
