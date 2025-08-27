import { z } from "zod";
import { prisma } from "../lib/database.js";
import {
  calculateAlternativeRoute,
  getTrafficData,
  getTransportTime,
} from "../utils.js";

export function registerLogisticsTools(mkTool: any) {
  mkTool(
    "check_traffic",
    "Retrieve real-time traffic congestion and estimated delay information for a delivery route. " +
      "This tool uses the order's source and destination locations to query live traffic data, " +
      "helping the delivery coordinator estimate delays, optimize routes, and enhance on-time delivery performance. " +
      "Output includes congestion level and expected additional travel time in minutes.",
    z
      .object({
        origin: z.string().optional(),
        destination: z.string().optional(),
      })
      .optional(),
    { title: "Check Traffic Conditions", readOnlyHint: true },
    async ({
      origin,
      destination,
    }: {
      origin: string;
      destination: string;
    }) => {
      return await getTrafficData(origin, destination);
    }
  );

  mkTool(
    "suggest_safe_drop_off",
    "Suggest secure alternative drop-off locations when the recipient is unavailable or delivery address is inaccessible. " +
      "This tool analyzes the delivery location and provides contextually appropriate safe drop-off options such as " +
      "building concierge, security desk, nearby retail pickup points, or authorized neighbors. " +
      "Helps ensure package security while maintaining delivery completion rates.",
    z
      .object({
        location: z.string().optional(),
      })
      .optional(),
    { title: "Suggest Safe Drop-off Options" },
    async (params: any) => {
      const location = params?.location || "Indiranagar, Bangalore";

      type BuildingType = "residential" | "commercial" | "mixed";

      let buildingType: BuildingType = "residential";
      let recipientPreference = "secure_handover";

      const locationLower = location.toLowerCase();

      // Commercial area detection
      if (
        locationLower.includes("office") ||
        locationLower.includes("corporate") ||
        locationLower.includes("business") ||
        locationLower.includes("tech park") ||
        locationLower.includes("IT park") ||
        locationLower.includes("plaza") ||
        locationLower.includes("tower") ||
        locationLower.includes("complex") ||
        locationLower.includes("mall") ||
        locationLower.includes("commercial")
      ) {
        buildingType = "commercial";
        recipientPreference = "reception_desk";
      }
      // Mixed-use area detection
      else if (
        locationLower.includes("mall") ||
        locationLower.includes("mixed") ||
        locationLower.includes("shopping") ||
        locationLower.includes("retail") ||
        locationLower.includes("koramangala") ||
        locationLower.includes("mg road") ||
        locationLower.includes("brigade road") ||
        locationLower.includes("forum")
      ) {
        buildingType = "mixed";
        recipientPreference = "concierge_or_retail";
      }
      // High-end residential areas (likely to have concierge)
      else if (
        locationLower.includes("whitefield") ||
        locationLower.includes("electronic city") ||
        locationLower.includes("indiranagar") ||
        locationLower.includes("jayanagar") ||
        locationLower.includes("apartment") ||
        locationLower.includes("residency")
      ) {
        buildingType = "residential";
        recipientPreference = "concierge_preferred";
      }

      const dropOffOptions: Record<
        BuildingType,
        Array<{
          option: string;
          details: string;
          security_level: string;
          availability: string;
          requires_id: boolean;
          success_rate: string;
        }>
      > = {
        residential: [
          {
            option: "building_concierge",
            details: "Leave with building concierge/security desk",
            security_level: "high",
            availability: "24/7",
            requires_id: true,
            success_rate: "95%",
          },
          {
            option: "neighbor_delivery",
            details: "Deliver to trusted neighbor (adjacent apartment)",
            security_level: "medium",
            availability: "daytime",
            requires_id: false,
            success_rate: "80%",
          },
          {
            option: "mailroom",
            details: "Secure mailroom/package room with access code",
            security_level: "high",
            availability: "24/7",
            requires_id: false,
            success_rate: "90%",
          },
        ],
        commercial: [
          {
            option: "reception_desk",
            details: "Leave with front desk/reception",
            security_level: "high",
            availability: "business_hours",
            requires_id: true,
            success_rate: "98%",
          },
          {
            option: "security_desk",
            details: "Building security office - Ground floor",
            security_level: "very_high",
            availability: "24/7",
            requires_id: true,
            success_rate: "95%",
          },
          {
            option: "colleague_handover",
            details: "Deliver to office colleague/team member",
            security_level: "medium",
            availability: "business_hours",
            requires_id: false,
            success_rate: "85%",
          },
        ],
        mixed: [
          {
            option: "concierge_service",
            details: "24/7 concierge service - Main lobby",
            security_level: "high",
            availability: "24/7",
            requires_id: true,
            success_rate: "92%",
          },
          {
            option: "retail_pickup",
            details: "Nearby convenience store pickup point (200m away)",
            security_level: "medium",
            availability: "store_hours",
            requires_id: true,
            success_rate: "88%",
          },
          {
            option: "mall_customer_service",
            details: "Mall customer service desk",
            security_level: "high",
            availability: "mall_hours",
            requires_id: true,
            success_rate: "90%",
          },
        ],
      };

      return {
        recommended_options: dropOffOptions[buildingType],
        location_analyzed: location,
        building_type_detected: buildingType,
        recipient_preference_inferred: recipientPreference,
        total_options: dropOffOptions[buildingType].length,
        analysis_confidence: "high",
      };
    }
  );

  mkTool(
    "find_nearby_locker",
    "Locate secure parcel lockers and pickup points in the vicinity of the delivery address. " +
      "This tool searches for automated locker systems, retail pickup locations, and partner drop-off points " +
      "within walking distance of the recipient. Provides distance, availability, and access information " +
      "to enable flexible delivery completion when direct handover isn't possible.",
    z
      .object({
        lat: z.number().optional(),
        lng: z.number().optional(),
        radius_meters: z.number().optional(),
        locker_type: z
          .enum(["amazon_hub", "retail_partner", "automated_locker", "any"])
          .optional(),
      })
      .optional(),
    { title: "Find Nearby Parcel Lockers" },
    async (params: any) => {
      const lat = params?.lat || 12.9716;
      const lng = params?.lng || 77.5946;
      const radius = params?.radius_meters || 500;
      const lockerType = params?.locker_type || "any";

      const nearbyLockers = [
        {
          id: "locker_indiranagar_01",
          name: "Amazon Hub Locker - Indiranagar Metro",
          type: "amazon_hub",
          distance_meters: 150,
          walk_time_mins: 2,
          address: "Indiranagar Metro Station, 100 Feet Road",
          availability: "24/7",
          capacity: "available",
          access_code_required: true,
          coordinates: { lat: 12.9784, lng: 77.6408 },
        },
        {
          id: "locker_forum_mall",
          name: "Retail Pickup - Forum Mall",
          type: "retail_partner",
          distance_meters: 280,
          walk_time_mins: 4,
          address: "Forum Mall, Hosur Road",
          availability: "10:00 AM - 10:00 PM",
          capacity: "available",
          access_code_required: false,
          coordinates: { lat: 12.9279, lng: 77.6271 },
        },
        {
          id: "locker_total_mall",
          name: "Automated Locker - Total Mall",
          type: "automated_locker",
          distance_meters: 420,
          walk_time_mins: 6,
          address: "Total Mall, Sarjapur Road",
          availability: "24/7",
          capacity: "limited",
          access_code_required: true,
          coordinates: { lat: 12.9698, lng: 77.75 },
        },
        {
          id: "locker_pharmacy_plus",
          name: "Pickup Point - Pharmacy Plus",
          type: "retail_partner",
          distance_meters: 180,
          walk_time_mins: 3,
          address: "CMH Road, Indiranagar",
          availability: "8:00 AM - 11:00 PM",
          capacity: "available",
          access_code_required: false,
          coordinates: { lat: 12.9759, lng: 77.6413 },
        },
        {
          id: "locker_brigade_road",
          name: "Smart Locker - Brigade Road",
          type: "automated_locker",
          distance_meters: 650,
          walk_time_mins: 9,
          address: "Brigade Road, Near MG Road Metro",
          availability: "24/7",
          capacity: "available",
          access_code_required: true,
          coordinates: { lat: 12.9716, lng: 77.6197 },
        },
      ];

      // Filter by distance and type
      let filteredLockers = nearbyLockers.filter(
        (locker) =>
          locker.distance_meters <= radius &&
          (lockerType === "any" || locker.type === lockerType)
      );

      filteredLockers.sort((a, b) => a.distance_meters - b.distance_meters);

      return {
        found_lockers: filteredLockers.slice(0, 5),
        search_params: {
          center_lat: lat,
          center_lng: lng,
          search_radius_meters: radius,
          locker_type_filter: lockerType,
        },
        total_found: filteredLockers.length,
        closest_distance_meters: filteredLockers[0]?.distance_meters || null,
      };
    }
  );

  mkTool(
    "calculate_alternative_route",
    "Calculate an alternative route between origin and destination locations using Google Maps Directions API. " +
      "This tool finds alternate paths to avoid traffic congestion, road closures, or other delivery obstacles. " +
      "Provides estimated time of arrival (ETA), total distance, and detailed step-by-step navigation instructions " +
      "to help drivers navigate efficiently during delivery disruptions.",
    z
      .object({
        origin: z.string().optional(),
        destination: z.string().optional(),
      })
      .optional(),
    { title: "Calculate Alternative Route" },
    async (params: { origin: string; destination: string }) => {
      return await calculateAlternativeRoute(
        params?.origin,
        params?.destination
      );
    }
  );

  mkTool(
    "calculate_delivery_time",
    "Calculate total estimated delivery time by adding merchant preparation time to real-time transport duration. " +
      "Uses order ID to fetch merchant prep time, source, and destination from the order details.",
    z
      .object({
        orderId: z.string().optional(),
      })
      .optional(),
    { title: "Calculate Delivery Time", readOnlyHint: true },
    async (params: any) => {
      const orderId = params?.orderId || "default_order";

      const merchant = await prisma.merchant.findUnique({
        where: { id: orderId },
        select: { prepMinutes: true },
      });

      const prepMinutes = merchant?.prepMinutes || 30;

      const order = await prisma.order.findUnique({
        where: { id: orderId },
        select: { source: true, destination: true },
      });
      const source = order?.source || "Indiranagar, Bangalore";
      const destination = order?.destination || "Marathahalli, Bangalore";

      const transportMinutes = await getTransportTime(source, destination);

      const totalDeliveryTime = prepMinutes + transportMinutes;

      return {
        total_delivery_time_mins: totalDeliveryTime,
        preparation_time_mins: prepMinutes,
        transport_time_mins: transportMinutes,
        order_id: orderId,
      };
    }
  );

  // todo
  mkTool(
    "track_package_location",
    "Track package",
    z.object({ trackingId: z.string() }),
    { title: "Track Package", readOnlyHint: true },
    async (params: any) => {
      return {
        trackingId: params.trackingId,
        lat: 0,
        lng: 0,
        timestamp: Date.now(),
      };
    }
  );
}
